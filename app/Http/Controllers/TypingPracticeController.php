<?php

namespace App\Http\Controllers;

use App\Models\LearningSection;
use App\Models\Sentence;
use App\Models\StudySession;
use App\Models\User;
use App\Models\UserSentenceProgress;
use App\Models\WordBreakdown;
use App\Services\ModuleProgressService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class TypingPracticeController extends Controller
{
    /**
     * Display the Type the Answer / Fill-in-the-blank practice page.
     */
    public function show(Request $request, ?LearningSection $learningSection = null): Response|RedirectResponse
    {
        $user = $request->user() ?? User::query()->first();

        if (! $learningSection && $request->has('section_id')) {
            $learningSection = LearningSection::find($request->query('section_id'));
        }

        if ($learningSection) {
            if (ModuleProgressService::isSectionLocked($learningSection, $user)) {
                return redirect()->route('modules')->with(
                    'error',
                    'Latihan untuk modul ini masih terkunci. Selesaikan modul sebelumnya terlebih dahulu.',
                );
            }

            $learningSection->load('module');
            $sentences = $learningSection->sentences()->with('words')->get();
            $sectionContext = [
                'id' => $learningSection->id,
                'title' => $learningSection->title,
                'moduleTitle' => $learningSection->module?->title ?? 'Learning Module',
            ];
            $title = 'Ketik Jawaban: '.$learningSection->title;
        } else {
            $sentences = Sentence::with(['words', 'section.module'])
                ->inRandomOrder()
                ->take(10)
                ->get();
            $sectionContext = null;
            $title = 'Mode Latihan: Ketik Jawaban';
        }

        $questions = $this->buildTypingQuestions($sentences);

        $progress = $user
            ? UserSentenceProgress::where('user_id', $user->id)->get()
            : collect();

        return Inertia::render('typing-practice', [
            'title' => $title,
            'section' => $sectionContext,
            'questions' => $questions,
            'currentStreak' => $this->calculateStreak($progress),
        ]);
    }

    /**
     * Store user progress after finishing a typing practice session.
     */
    public function finish(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'results' => 'required|array',
            'results.*.sentence_id' => 'required|integer|exists:sentences,id',
            'results.*.is_correct' => 'required|boolean',
            'results.*.rating' => 'nullable|string',
            'score' => 'nullable|integer|min:0',
            'accuracy' => 'nullable|integer|min:0|max:100',
            'time_spent' => 'nullable|integer|min:0',
            'learning_section_id' => 'nullable|integer|exists:learning_sections,id',
            'mode' => 'nullable|string|in:typing,dictation',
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
            mode: $validated['mode'] ?? 'typing',
            results: $validated['results'],
            score: (int) ($validated['score'] ?? 0),
            learningSectionId: $validated['learning_section_id'] ?? null,
            accuracy: isset($validated['accuracy']) ? (int) $validated['accuracy'] : null,
            timeSpentSeconds: isset($validated['time_spent']) ? (int) $validated['time_spent'] : null,
        );

        return redirect()->back();
    }

    /**
     * Build structured typing & fill-in-the-blank items from sentences.
     *
     * @param  Collection<int, Sentence>  $sentences
     * @return array<int, array{
     *     id: int,
     *     sentence_id: int,
     *     spanish_text: string,
     *     translation: string,
     *     cloze_sentence: string,
     *     cloze_answer: string,
     *     cloze_hint: string|null,
     *     word_breakdown_hint: string|null,
     *     grammar_notes: string|null,
     *     category: string|null,
     *     difficulty: string
     * }>
     */
    public function buildTypingQuestions(Collection $sentences): array
    {
        $questions = [];
        $index = 1;

        foreach ($sentences as $sentence) {
            /** @var Collection<int, WordBreakdown> $words */
            $words = $sentence->words;

            // Choose a meaningful word from breakdowns (prefer verbs, nouns, adjectives, or longer words)
            /** @var WordBreakdown|null $targetWord */
            $targetWord = $words
                ->sortByDesc(fn (WordBreakdown $w) => mb_strlen($this->cleanSpanishToken($w->word)))
                ->first();

            if ($targetWord) {
                $cleanWord = $this->cleanSpanishToken($targetWord->word);
                $clozeAnswer = $cleanWord !== '' ? $cleanWord : $targetWord->word;
                $clozeSentence = $this->replaceFirstOccurrence(
                    $sentence->spanish_text,
                    $clozeAnswer,
                    '____',
                );
                $clozeHint = "{$targetWord->literal_translation} ({$targetWord->part_of_speech})";
                $grammarNotes = $targetWord->grammar_notes;
            } else {
                // Fallback: blank out the last word of the Spanish sentence
                $tokens = preg_split('/\s+/u', trim($sentence->spanish_text)) ?: [];
                $lastToken = end($tokens) ?: $sentence->spanish_text;
                $clozeAnswer = $this->cleanSpanishToken($lastToken);
                $clozeSentence = $this->replaceFirstOccurrence(
                    $sentence->spanish_text,
                    $clozeAnswer,
                    '____',
                );
                $clozeHint = null;
                $grammarNotes = null;
            }

            $hintParts = $words->map(function (WordBreakdown $w): string {
                return "{$w->word}: {$w->literal_translation}";
            })->take(4)->implode(' • ');

            $questions[] = [
                'id' => $index,
                'sentence_id' => $sentence->id,
                'spanish_text' => $sentence->spanish_text,
                'translation' => $sentence->translation,
                'cloze_sentence' => $clozeSentence,
                'cloze_answer' => $clozeAnswer,
                'cloze_hint' => $clozeHint,
                'word_breakdown_hint' => $hintParts !== '' ? $hintParts : null,
                'grammar_notes' => $grammarNotes,
                'category' => $sentence->category,
                'difficulty' => $sentence->difficulty_level,
            ];

            $index++;
        }

        return $questions;
    }

    /**
     * Unicode-safe strip of surrounding Spanish punctuation and whitespace.
     */
    private function cleanSpanishToken(string $value): string
    {
        return preg_replace('/^[\s.,¡!¿?"\']+|[\s.,¡!¿?"\']+$/u', '', $value) ?? trim($value);
    }

    /**
     * Replace the first case-insensitive occurrence of a word in a sentence with a placeholder.
     */
    private function replaceFirstOccurrence(string $haystack, string $needle, string $replacement): string
    {
        if ($needle === '') {
            return $haystack;
        }

        $escaped = preg_quote($needle, '/');
        $result = preg_replace('/'.$escaped.'/iu', $replacement, $haystack, 1, $count);

        if ($count === 0 || $result === null) {
            return $replacement;
        }

        return $result;
    }

    /**
     * Calculate consecutive daily study streak for a user.
     *
     * @param  Collection<int, UserSentenceProgress>  $progress
     */
    private function calculateStreak(Collection $progress): int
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
