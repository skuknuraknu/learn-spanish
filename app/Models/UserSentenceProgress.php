<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserSentenceProgress extends Model
{
    protected $table = 'user_sentence_progress';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'last_reviewed_at' => 'datetime',
            'next_review_at' => 'datetime',
            'ease_factor' => 'float',
            'interval_days' => 'integer',
            'repetitions' => 'integer',
            'review_count' => 'integer',
            'is_bookmarked' => 'boolean',
        ];
    }

    public function sentence(): BelongsTo
    {
        return $this->belongsTo(Sentence::class);
    }

    /**
     * Scope records that are currently due for Spaced Repetition review.
     */
    public function scopeDueForReview(Builder $query, int $userId): Builder
    {
        return $query
            ->where('user_id', $userId)
            ->where(function (Builder $q): void {
                $q->where('next_review_at', '<=', now())
                    ->orWhere(function (Builder $sub): void {
                        $sub->whereNull('next_review_at')
                            ->where('status', 'learning');
                    });
            });
    }

    /**
     * Apply an SM-2 Spaced Repetition review update for a user and sentence.
     */
    public static function recordReview(
        User $user,
        int $sentenceId,
        bool $isCorrect,
        ?string $rating = null,
    ): self {
        $progress = self::firstOrNew([
            'user_id' => $user->id,
            'sentence_id' => $sentenceId,
        ]);

        $previousStatus = $progress->status ?? 'new';
        $easeFactor = (float) ($progress->ease_factor ?: 2.5);
        $repetitions = (int) ($progress->repetitions ?? 0);
        $intervalDays = (int) ($progress->interval_days ?? 0);

        $isPositive = $isCorrect || in_array($rating, ['good', 'easy'], true);

        if ($isPositive) {
            $quality = match ($rating) {
                'easy' => 5,
                'hard' => 3,
                default => 4,
            };

            if ($repetitions === 0) {
                $intervalDays = $quality === 5 ? 3 : 1;
            } elseif ($repetitions === 1) {
                $intervalDays = 6;
            } else {
                $intervalDays = max(1, (int) round($intervalDays * $easeFactor));
            }

            $repetitions++;
            $delta = 0.1 - (5 - $quality) * (0.08 + (5 - $quality) * 0.02);
            $easeFactor = max(1.3, round($easeFactor + $delta, 2));

            if ($previousStatus === 'learning' || $rating === 'easy' || $repetitions >= 2) {
                $progress->status = 'mastered';
            } else {
                $progress->status = 'learning';
            }
        } else {
            $repetitions = 0;
            $intervalDays = 1;
            $easeFactor = max(1.3, round($easeFactor - 0.2, 2));
            $progress->status = 'learning';
        }

        $progress->ease_factor = $easeFactor;
        $progress->interval_days = $intervalDays;
        $progress->repetitions = $repetitions;
        $progress->review_count = ($progress->review_count ?? 0) + 1;
        $progress->last_reviewed_at = now();
        $progress->next_review_at = now()->addDays($intervalDays);
        $progress->save();

        return $progress;
    }
}
