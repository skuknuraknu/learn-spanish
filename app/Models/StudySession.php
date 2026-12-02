<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StudySession extends Model
{
    protected $guarded = [];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'score' => 'integer',
            'accuracy' => 'integer',
            'questions_count' => 'integer',
            'correct_count' => 'integer',
            'time_spent_seconds' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(LearningSection::class, 'learning_section_id');
    }

    /**
     * Record a completed practice session from validated results.
     *
     * @param  array<int, array{sentence_id: int, is_correct: bool, rating?: string|null}>  $results
     */
    public static function recordFromResults(
        User $user,
        string $mode,
        array $results,
        int $score = 0,
        ?int $learningSectionId = null,
        ?int $accuracy = null,
        ?int $timeSpentSeconds = null,
    ): self {
        $questionsCount = count($results);
        $correctCount = collect($results)->filter(fn (array $item): bool => (bool) ($item['is_correct'] ?? false))->count();

        $computedAccuracy = $accuracy ?? ($questionsCount > 0 ? (int) round(($correctCount / $questionsCount) * 100) : 0);

        return self::create([
            'user_id' => $user->id,
            'learning_section_id' => $learningSectionId,
            'mode' => $mode,
            'score' => max(0, $score),
            'accuracy' => max(0, min(100, $computedAccuracy)),
            'questions_count' => $questionsCount,
            'correct_count' => $correctCount,
            'time_spent_seconds' => $timeSpentSeconds !== null ? max(0, $timeSpentSeconds) : null,
        ]);
    }
}
