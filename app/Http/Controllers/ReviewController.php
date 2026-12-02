<?php

namespace App\Http\Controllers;

use App\Models\Sentence;
use App\Models\StudySession;
use App\Models\User;
use App\Models\UserSentenceProgress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class ReviewController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user() ?? User::query()->first();

        $allProgress = $user
            ? UserSentenceProgress::with('sentence.words')
                ->where('user_id', $user->id)
                ->get()
            : collect();

        $dueProgress = $user
            ? UserSentenceProgress::dueForReview($user->id)
                ->with('sentence.words')
                ->orderBy('next_review_at')
                ->take(20)
                ->get()
            : collect();

        $dueCards = $this->formatProgressCards($dueProgress);

        // Provide an early-review fallback deck when no cards are currently due
        $earlyReviewCards = [];
        if (count($dueCards) === 0) {
            if ($allProgress->isNotEmpty()) {
                $sortedProgress = $allProgress
                    ->sortBy(fn (UserSentenceProgress $p) => $p->next_review_at?->getTimestamp() ?? 0)
                    ->take(10)
                    ->values();
                $earlyReviewCards = $this->formatProgressCards($sortedProgress);
            } else {
                $starterSentences = Sentence::with('words')->orderBy('id')->take(10)->get();
                $earlyReviewCards = $starterSentences->values()->map(fn (Sentence $s, int $idx): array => [
                    'id' => $idx + 1,
                    'sentence_id' => $s->id,
                    'spanish_text' => $s->spanish_text,
                    'translation' => $s->translation,
                    'word_breakdown_hint' => $this->buildWordHint($s),
                    'category' => $s->category,
                    'difficulty' => $s->difficulty_level,
                    'status' => 'new',
                    'ease_factor' => 2.5,
                    'interval_days' => 0,
                    'repetitions' => 0,
                    'review_count' => 0,
                    'next_review_human' => 'Baru',
                ])->all();
            }
        }

        $avgEase = $allProgress->isNotEmpty()
            ? round((float) $allProgress->avg(fn (UserSentenceProgress $p): float => (float) ($p->ease_factor ?: 2.5)), 2)
            : 2.5;

        return Inertia::render('review', [
            'dueCards' => $dueCards,
            'earlyReviewCards' => $earlyReviewCards,
            'stats' => [
                'dueCount' => count($dueCards),
                'totalTracked' => $allProgress->count(),
                'learningCount' => $allProgress->where('status', 'learning')->count(),
                'masteredCount' => $allProgress->where('status', 'mastered')->count(),
                'averageEase' => $avgEase,
            ],
        ]);
    }

    public function finish(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'results' => 'required|array',
            'results.*.sentence_id' => 'required|integer|exists:sentences,id',
            'results.*.is_correct' => 'required|boolean',
            'results.*.rating' => 'nullable|string|in:hard,good,easy',
            'score' => 'nullable|integer|min:0',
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
            mode: 'srs',
            results: $validated['results'],
            score: (int) ($validated['score'] ?? 0),
            accuracy: isset($validated['accuracy']) ? (int) $validated['accuracy'] : null,
            timeSpentSeconds: isset($validated['time_spent']) ? (int) $validated['time_spent'] : null,
        );

        return redirect()->back()->with('success', 'Sesi Spaced Repetition selesai! Jadwal review SM-2 telah diperbarui.');
    }

    /**
     * @param  Collection<int, UserSentenceProgress>  $items
     * @return array<int, array<string, mixed>>
     */
    private function formatProgressCards(Collection $items): array
    {
        return $items
            ->filter(fn (UserSentenceProgress $p): bool => $p->sentence !== null)
            ->values()
            ->map(function (UserSentenceProgress $p, int $idx): array {
                /** @var Sentence $sentence */
                $sentence = $p->sentence;

                return [
                    'id' => $idx + 1,
                    'sentence_id' => $sentence->id,
                    'spanish_text' => $sentence->spanish_text,
                    'translation' => $sentence->translation,
                    'word_breakdown_hint' => $this->buildWordHint($sentence),
                    'category' => $sentence->category,
                    'difficulty' => $sentence->difficulty_level,
                    'status' => $p->status,
                    'ease_factor' => round((float) ($p->ease_factor ?: 2.5), 2),
                    'interval_days' => (int) ($p->interval_days ?? 0),
                    'repetitions' => (int) ($p->repetitions ?? 0),
                    'review_count' => (int) ($p->review_count ?? 0),
                    'next_review_human' => $p->next_review_at ? $p->next_review_at->diffForHumans() : 'Jatuh tempo sekarang',
                ];
            })
            ->all();
    }

    private function buildWordHint(Sentence $sentence): ?string
    {
        $hint = $sentence->words->map(function ($w): string {
            $note = $w->grammar_notes ? ' ('.$w->grammar_notes.')' : '';

            return "{$w->word}: {$w->literal_translation}{$note}";
        })->take(4)->implode(' • ');

        return $hint !== '' ? $hint : null;
    }
}
