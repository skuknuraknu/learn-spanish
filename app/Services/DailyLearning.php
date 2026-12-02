<?php

namespace App\Services;

use App\Models\LearningSection;
use App\Models\Sentence;
use App\Models\StudySession;
use App\Models\User;
use App\Models\UserSentenceProgress;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class DailyLearning
{
    public const MODE = 'daily_learning';

    public const REVIEW_LIMIT = 3;

    public function learner(?User $user): ?User
    {
        return $user ?? (app()->isLocal() ? User::where('email', 'test@example.com')->first() : null);
    }

    public function completed(?User $user): ?StudySession
    {
        if (! $user) {
            return null;
        }

        $today = now()->startOfDay();

        return $user->studySessions()
            ->where('mode', self::MODE)
            ->where('created_at', '>=', $today)
            ->where('created_at', '<', $today->copy()->addDay())
            ->latest('id')
            ->first();
    }

    /**
     * @param  list<int>  $guestMastered
     * @return array{sectionId: int|null, sectionTitle: string|null, cards: list<array{sentenceId: int, kind: string, spanish: string, translation: string, choices: list<string>}>}
     */
    public function plan(?User $user, array $guestMastered): array
    {
        $retry = null;
        $reviews = collect();
        $mastered = $guestMastered;

        if ($user) {
            $due = UserSentenceProgress::dueForReview($user->id);
            $retry = (clone $due)->where('status', 'learning')
                ->where('repetitions', 0)
                ->where('review_count', '>', 0)
                ->orderBy('last_reviewed_at')
                ->orderBy('id')
                ->with('sentence:id,spanish_text,translation')
                ->first();
            $reviews = $due->when($retry, fn (Builder $query) => $query->whereKeyNot($retry->id))
                ->orderBy('next_review_at')
                ->orderBy('id')
                ->limit(self::REVIEW_LIMIT)
                ->with('sentence:id,spanish_text,translation')
                ->get();
            $mastered = UserSentenceProgress::where('user_id', $user->id)
                ->where('status', 'mastered')
                ->pluck('sentence_id')->all();
        }

        $section = LearningSection::query()
            ->select('learning_sections.*')
            ->join('learning_modules', 'learning_modules.id', '=', 'learning_sections.learning_module_id')
            ->whereHas('sentences', fn (Builder $query) => $query->whereNotIn('sentences.id', $mastered))
            ->orderBy('learning_modules.order_index')
            ->orderBy('learning_modules.id')
            ->orderBy('learning_sections.order_index')
            ->orderBy('learning_sections.id')
            ->first();

        $cards = $reviews->map(fn (UserSentenceProgress $review): array => $this->card($review->sentence, 'review'))->all();
        $reviewIds = $reviews->pluck('sentence_id')->all();
        if ($retry) {
            $reviewIds[] = $retry->sentence_id;
        }

        $practice = $section?->sentences()
            ->whereNotIn('id', $reviewIds)
            ->whereNotIn('id', $mastered)
            ->orderBy('id')
            ->first();

        if ($practice) {
            $choices = $section->sentences()->where('translation', '!=', $practice->translation)
                ->reorder()->select('translation')->distinct()->orderBy('translation')->limit(3)->pluck('translation');
            $cards[] = $this->card($practice, 'practice', $choices->isEmpty() ? [] : $choices->push($practice->translation)->shuffle()->all());
        }

        if ($retry) {
            $cards[] = $this->card($retry->sentence, 'retry');
        }

        return [
            'sectionId' => $practice?->learning_section_id,
            'sectionTitle' => $practice ? $section->title : null,
            'cards' => $cards,
        ];
    }

    /**
     * @param  list<array{sentence_id: int, is_correct: bool, kind: string}>  $results
     */
    public function record(User $user, array $results, ?int $sectionId, int $seconds): void
    {
        DB::transaction(function () use ($user, $results, $sectionId, $seconds): void {
            User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if ($this->completed($user)) {
                return;
            }

            $dueIds = UserSentenceProgress::dueForReview($user->id)
                ->whereIn('sentence_id', array_column($results, 'sentence_id'))
                ->pluck('sentence_id')->flip();

            foreach ($results as $result) {
                if ($result['kind'] === 'practice' || $dueIds->has($result['sentence_id'])) {
                    UserSentenceProgress::recordReview($user, $result['sentence_id'], $result['is_correct']);
                }
            }

            StudySession::recordFromResults(
                user: $user,
                mode: self::MODE,
                results: $results,
                score: count(array_filter($results, fn (array $result): bool => $result['is_correct'])) * 10,
                learningSectionId: $sectionId,
                timeSpentSeconds: $seconds,
            );
        }, attempts: 3);
    }

    /**
     * @param  list<string>  $choices
     * @return array{sentenceId: int, kind: string, spanish: string, translation: string, choices: list<string>}
     */
    private function card(Sentence $sentence, string $kind, array $choices = []): array
    {
        return [
            'sentenceId' => $sentence->id,
            'kind' => $kind,
            'spanish' => $sentence->spanish_text,
            'translation' => $sentence->translation,
            'choices' => $choices,
        ];
    }
}
