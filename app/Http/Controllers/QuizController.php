<?php

namespace App\Http\Controllers;

use App\Models\LearningSection;
use App\Models\QuizQuestion;
use App\Models\Sentence;
use App\Models\StudySession;
use App\Models\User;
use App\Models\UserSentenceProgress;
use App\Services\ModuleProgressService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class QuizController extends Controller
{
    public function show(Request $request, ?LearningSection $learningSection = null): Response|RedirectResponse
    {
        $user = $request->user() ?? User::query()->first();

        // If section is passed via query param ?section_id=
        if (! $learningSection && $request->has('section_id')) {
            $learningSection = LearningSection::find($request->query('section_id'));
        }

        $bookmarkedSentenceIds = $user
            ? UserSentenceProgress::where('user_id', $user->id)
                ->where('is_bookmarked', true)
                ->pluck('sentence_id')
            : collect();

        $isBookmarkedDeck = $request->boolean('bookmarked');

        if ($isBookmarkedDeck && $bookmarkedSentenceIds->isNotEmpty()) {
            $sentences = Sentence::with(['words', 'section.module'])
                ->whereIn('id', $bookmarkedSentenceIds)
                ->get();
            $curatedGrammar = QuizQuestion::with(['sentence.words', 'section.module'])
                ->whereIn('sentence_id', $bookmarkedSentenceIds)
                ->get();
            $sectionContext = null;
            $title = 'Custom Deck: Kata & Kalimat Sulit (Bookmark)';
        } elseif ($learningSection) {
            if (ModuleProgressService::isSectionLocked($learningSection, $user)) {
                return redirect()->route('modules')->with('error', 'Kuis untuk modul ini masih terkunci. Selesaikan modul sebelumnya terlebih dahulu.');
            }

            $learningSection->load('module');
            $sentences = $learningSection->sentences()->with('words')->get();
            $curatedGrammar = $learningSection->quizQuestions()->with('sentence.words')->get();
            $sectionContext = [
                'id' => $learningSection->id,
                'title' => $learningSection->title,
                'moduleTitle' => $learningSection->module?->title ?? 'Learning Module',
            ];
            $title = 'Quiz: '.$learningSection->title;
        } else {
            $sentences = Sentence::with(['words', 'section.module'])->inRandomOrder()->take(10)->get();
            $curatedGrammar = QuizQuestion::with(['sentence.words', 'section.module'])
                ->inRandomOrder()
                ->take(10)
                ->get();
            $sectionContext = null;
            $title = 'General Spanish Practice Quiz';
        }

        // Global pool of translations for realistic distractors
        $allTranslations = Sentence::pluck('translation')->unique()->values()->all();

        $questions = [];
        $index = 1;

        foreach ($sentences as $sentence) {
            // Build distractor options (3 distractors + 1 correct)
            $distractors = collect($allTranslations)
                ->filter(fn ($t) => $t !== $sentence->translation)
                ->shuffle()
                ->take(3)
                ->all();

            // If not enough unique sentence translations, fill with simple alternatives
            while (count($distractors) < 3) {
                $distractors[] = 'Alternative translation '.count($distractors);
            }

            $options = collect([...$distractors, $sentence->translation])->shuffle()->values()->all();

            // Format breakdown hint
            $hintParts = $sentence->words->map(function ($w) {
                $note = $w->grammar_notes ? ' ('.$w->grammar_notes.')' : '';

                return "{$w->word}: {$w->literal_translation}{$note}";
            })->take(4)->implode(' • ');

            // Mix question types (alternating between multiple-choice and flashcard by default)
            $questionType = ($index % 2 === 1) ? 'multiple-choice' : 'flashcard';

            $questions[] = [
                'id' => $index,
                'sentence_id' => $sentence->id,
                'question_type' => $questionType,
                'is_grammar_drill' => false,
                'prompt' => 'What is the correct translation for this sentence?',
                'spanish_text' => $sentence->spanish_text,
                'options' => $options,
                'correct_answer' => $sentence->translation,
                'explanation' => "Sentence: \"{$sentence->spanish_text}\" translates to \"{$sentence->translation}\".",
                'word_breakdown_hint' => $hintParts ?: null,
                'category' => $sentence->category,
                'difficulty' => $sentence->difficulty_level,
            ];

            $index++;
        }

        $grammarQuestions = $this->buildGrammarQuestions($curatedGrammar);
        $sentenceBuilderQuestions = $this->buildSentenceBuilderQuestions($sentences);

        // Calculate streak
        $progress = $user
            ? UserSentenceProgress::where('user_id', $user->id)->get()
            : collect();

        $streak = $this->calculateStreak($progress);

        $allWords = $sentences->flatMap(fn (Sentence $s) => $s->words);
        $matchingPairs = app(MatchingGameController::class)->buildUniqueWordPairs($allWords);

        if (count($matchingPairs) === 0) {
            foreach ($sentences as $sentence) {
                $matchingPairs[] = [
                    'id' => $sentence->id,
                    'sentence_id' => $sentence->id,
                    'spanish' => $sentence->spanish_text,
                    'indonesian' => $sentence->translation,
                    'part_of_speech' => $sentence->category ?? 'kalimat',
                    'grammar_notes' => null,
                    'example_sentence' => $sentence->spanish_text,
                ];
            }
        }

        $typingQuestions = app(TypingPracticeController::class)->buildTypingQuestions($sentences);

        return Inertia::render('quiz', [
            'title' => $title,
            'section' => $sectionContext,
            'questions' => $questions,
            'grammarQuestions' => $grammarQuestions,
            'sentenceBuilderQuestions' => $sentenceBuilderQuestions,
            'matchingPairs' => $matchingPairs,
            'typingQuestions' => $typingQuestions,
            'currentStreak' => $streak,
            'isBookmarkedDeck' => $isBookmarkedDeck,
            'bookmarkedCount' => $bookmarkedSentenceIds->count(),
        ]);
    }

    public function finish(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'results' => 'required|array',
            'results.*.sentence_id' => 'required|integer|exists:sentences,id',
            'results.*.is_correct' => 'required|boolean',
            'results.*.rating' => 'nullable|string',
            'score' => 'nullable|integer|min:0',
            'mode' => 'nullable|string|in:quiz,grammar,flashcard,mixed,matching,typing,dictation,sentence_builder,srs,conjugation',
            'learning_section_id' => 'nullable|integer|exists:learning_sections,id',
            'accuracy' => 'nullable|integer|min:0|max:100',
            'time_spent' => 'nullable|integer|min:0',
        ]);

        $user = $request->user() ?? User::query()->first();
        if (! $user) {
            return redirect()->back();
        }

        foreach ($validated['results'] as $item) {
            UserSentenceProgress::recordReview(
                user: $user,
                sentenceId: (int) $item['sentence_id'],
                isCorrect: (bool) $item['is_correct'],
                rating: $item['rating'] ?? null,
            );
        }

        StudySession::recordFromResults(
            user: $user,
            mode: $validated['mode'] ?? 'quiz',
            results: $validated['results'],
            score: (int) ($validated['score'] ?? 0),
            learningSectionId: $validated['learning_section_id'] ?? null,
            accuracy: isset($validated['accuracy']) ? (int) $validated['accuracy'] : null,
            timeSpentSeconds: isset($validated['time_spent']) ? (int) $validated['time_spent'] : null,
        );

        return redirect()->back();
    }

    /**
     * Build Interactive Sentence Builder (word-bank scramble) items from sentences.
     *
     * @param  Collection<int, Sentence>  $sentences
     * @return array<int, array{
     *     id: int,
     *     sentence_id: int,
     *     spanish_text: string,
     *     translation: string,
     *     tokens: array<int, string>,
     *     word_bank: array<int, string>,
     *     word_breakdown_hint: string|null,
     *     category: string|null,
     *     difficulty: string
     * }>
     */
    public function buildSentenceBuilderQuestions(Collection $sentences): array
    {
        $fallbackDistractors = ['pero', 'también', 'siempre', 'nunca', 'ahora', 'aquí', 'mucho', 'todos'];
        $poolTokens = $sentences
            ->flatMap(fn (Sentence $s): array => $this->tokenizeSpanishSentence($s->spanish_text))
            ->unique()
            ->values()
            ->all();

        $distractorPool = array_values(array_unique(array_merge($poolTokens, $fallbackDistractors)));

        return $sentences->values()->map(function (Sentence $sentence, int $idx) use ($distractorPool): array {
            $tokens = $this->tokenizeSpanishSentence($sentence->spanish_text);
            $lowerTokens = array_map(fn (string $t): string => mb_strtolower($t), $tokens);

            $distractors = collect($distractorPool)
                ->filter(fn (string $word): bool => ! in_array(mb_strtolower($word), $lowerTokens, true))
                ->shuffle()
                ->take(2)
                ->all();

            $wordBank = collect([...$tokens, ...$distractors])->shuffle()->values()->all();

            $hintParts = $sentence->words->map(function ($w): string {
                return "{$w->word}: {$w->literal_translation}";
            })->take(4)->implode(' • ');

            return [
                'id' => $idx + 1,
                'sentence_id' => $sentence->id,
                'spanish_text' => $sentence->spanish_text,
                'translation' => $sentence->translation,
                'tokens' => $tokens,
                'word_bank' => $wordBank,
                'word_breakdown_hint' => $hintParts !== '' ? $hintParts : null,
                'category' => $sentence->category,
                'difficulty' => $sentence->difficulty_level,
            ];
        })->all();
    }

    /**
     * Tokenize a Spanish sentence into clean word blocks (stripping outer punctuation).
     *
     * @return array<int, string>
     */
    private function tokenizeSpanishSentence(string $text): array
    {
        $tokens = preg_split('/[\s,.;:!?¿¡"\']+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY);

        return is_array($tokens) && count($tokens) > 0 ? array_values($tokens) : [trim($text)];
    }

    /**
     * Format curated QuizQuestion records into Grammar Drill questions.
     *
     * @param  Collection<int, QuizQuestion>  $curatedQuestions
     * @return array<int, array<string, mixed>>
     */
    private function buildGrammarQuestions(Collection $curatedQuestions): array
    {
        return $curatedQuestions->values()->map(function (QuizQuestion $question, int $idx): array {
            $sentence = $question->sentence;
            $choices = is_array($question->choices) ? $question->choices : [];

            $hintParts = $sentence?->words?->map(function ($w): string {
                return "{$w->word}: {$w->literal_translation}";
            })->take(4)->implode(' • ');

            return [
                'id' => 10000 + $question->id,
                'sentence_id' => $question->sentence_id,
                'question_type' => 'multiple-choice',
                'is_grammar_drill' => true,
                'prompt' => $question->prompt,
                'spanish_text' => $question->question_text,
                'options' => collect($choices)->shuffle()->values()->all(),
                'correct_answer' => $question->correct_answer,
                'explanation' => $question->explanation,
                'word_breakdown_hint' => $hintParts ?: null,
                'category' => $sentence?->category ?? 'Grammar Drill',
                'difficulty' => $sentence?->difficulty_level,
                'full_sentence' => $sentence?->spanish_text,
                'order' => $idx + 1,
            ];
        })->all();
    }

    private function calculateStreak($progress): int
    {
        $days = $progress->pluck('last_reviewed_at')->filter()
            ->map(fn ($d) => $d->toDateString())->unique()->flip();

        $day = now()->startOfDay();
        if (! $days->has($day->toDateString())) {
            $day = $day->subDay();
        }

        $streak = 0;
        while ($days->has($day->toDateString())) {
            $streak++;
            $day = $day->subDay();
        }

        return $streak;
    }
}
