<?php

namespace App\Http\Controllers;

use App\Models\LearningSection;
use App\Models\Sentence;
use App\Models\User;
use App\Models\UserSentenceProgress;
use App\Models\WordBreakdown;
use App\Services\ModuleProgressService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class MatchingGameController extends Controller
{
    /**
     * Display the matching pair game page for a specific learning section or general practice.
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
            $sentenceIds = $learningSection->sentences()->pluck('id');
            $words = WordBreakdown::with('sentence')
                ->whereIn('sentence_id', $sentenceIds)
                ->get();

            $sectionContext = [
                'id' => $learningSection->id,
                'title' => $learningSection->title,
                'moduleTitle' => $learningSection->module?->title ?? 'Learning Module',
            ];
            $title = 'Cocokkan Pasangan: '.$learningSection->title;
        } else {
            $words = WordBreakdown::with('sentence')
                ->inRandomOrder()
                ->take(40)
                ->get();

            $sectionContext = null;
            $title = 'Mode Latihan: Cocokkan Pasangan';
        }

        $pairs = $this->buildUniqueWordPairs($words);

        // Fallback to sentences if word breakdowns are empty
        if (count($pairs) === 0) {
            $sentences = $learningSection
                ? $learningSection->sentences()->get()
                : Sentence::query()->inRandomOrder()->take(12)->get();

            foreach ($sentences as $sentence) {
                $pairs[] = [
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

        $progress = $user
            ? UserSentenceProgress::where('user_id', $user->id)->get()
            : collect();

        return Inertia::render('matching-game', [
            'title' => $title,
            'section' => $sectionContext,
            'pairs' => $pairs,
            'currentStreak' => $this->calculateStreak($progress),
        ]);
    }

    /**
     * Record user progress upon completing a matching game round.
     */
    public function finish(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'results' => 'required|array',
            'results.*.sentence_id' => 'required|integer|exists:sentences,id',
            'results.*.is_correct' => 'required|boolean',
            'results.*.rating' => 'nullable|string',
            'score' => 'nullable|integer',
            'accuracy' => 'nullable|integer',
            'time_spent' => 'nullable|integer',
        ]);

        $user = $request->user() ?? User::query()->first();
        if (! $user) {
            return redirect()->back();
        }

        foreach ($validated['results'] as $item) {
            $progress = UserSentenceProgress::firstOrNew([
                'user_id' => $user->id,
                'sentence_id' => $item['sentence_id'],
            ]);

            $isCorrect = (bool) $item['is_correct'];
            $rating = $item['rating'] ?? null;

            if ($isCorrect || in_array($rating, ['good', 'easy'], true)) {
                if ($progress->status === 'learning' || $rating === 'easy') {
                    $progress->status = 'mastered';
                } else {
                    $progress->status = 'learning';
                }
            } else {
                $progress->status = 'learning';
            }

            $progress->review_count = ($progress->review_count ?? 0) + 1;
            $progress->last_reviewed_at = now();
            $progress->save();
        }

        return redirect()->back();
    }

    /**
     * Build a deduplicated array of word pairs from WordBreakdown models.
     *
     * @param  Collection<int, WordBreakdown>  $words
     * @return array<int, array{
     *     id: int,
     *     sentence_id: int,
     *     spanish: string,
     *     indonesian: string,
     *     part_of_speech: string,
     *     grammar_notes: string|null,
     *     example_sentence: string|null
     * }>
     */
    public function buildUniqueWordPairs(Collection $words): array
    {
        $seenSpanish = [];
        $seenMeaning = [];
        $pairs = [];

        foreach ($words as $word) {
            $cleanSpanish = mb_strtolower(trim($word->word, " \t\n\r\0\x0B.,¡!¿?\"'"));
            $cleanMeaning = mb_strtolower(trim($word->literal_translation));

            if ($cleanSpanish === '' || $cleanMeaning === '') {
                continue;
            }

            if (isset($seenSpanish[$cleanSpanish]) || isset($seenMeaning[$cleanMeaning])) {
                continue;
            }

            $seenSpanish[$cleanSpanish] = true;
            $seenMeaning[$cleanMeaning] = true;

            $pairs[] = [
                'id' => $word->id,
                'sentence_id' => $word->sentence_id,
                'spanish' => trim($word->word, " \t\n\r\0\x0B.,¡!¿?\"'"),
                'indonesian' => $word->literal_translation,
                'part_of_speech' => $word->part_of_speech,
                'grammar_notes' => $word->grammar_notes,
                'example_sentence' => $word->sentence?->spanish_text,
            ];

            if (count($pairs) >= 16) {
                break;
            }
        }

        return $pairs;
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

