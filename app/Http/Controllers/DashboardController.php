<?php

namespace App\Http\Controllers;

use App\Models\LearningModule;
use App\Models\StudySession;
use App\Models\User;
use App\Models\UserSentenceProgress;
use App\Models\WordBreakdown;
use App\Services\DailyLearning;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function show(Request $request, DailyLearning $dailyLearning): Response
    {
        // No auth yet: fall back to the first user so the dashboard has data.
        $user = $request->user() ?? User::query()->first();

        $progress = $user
            ? UserSentenceProgress::where('user_id', $user->id)->get()->keyBy('sentence_id')
            : collect();

        $modules = LearningModule::with(['sections.sentences:id,learning_section_id'])
            ->orderBy('order_index')
            ->get();

        $current = null;
        $totalSentences = 0;
        $totalMastered = 0;
        $isUnlocked = true;

        $moduleData = $modules->map(function (LearningModule $module) use ($progress, &$current, &$totalSentences, &$totalMastered, &$isUnlocked) {
            $sentenceCount = 0;
            $mastered = 0;

            foreach ($module->sections as $section) {
                $ids = $section->sentences->pluck('id');
                $sectionMastered = $ids->filter(fn ($id) => ($progress[$id]->status ?? 'new') === 'mastered')->count();
                $sentenceCount += $ids->count();
                $mastered += $sectionMastered;

                // The current section is the first one that isn't fully mastered in an unlocked module.
                if ($isUnlocked && $current === null && $ids->count() > 0 && $sectionMastered < $ids->count()) {
                    $current = [
                        'moduleTitle' => $module->title,
                        'sectionTitle' => $section->title,
                        'completed' => $sectionMastered,
                        'total' => $ids->count(),
                        'progress' => (int) round($sectionMastered / $ids->count() * 100),
                        'started' => $ids->contains(fn ($id) => isset($progress[$id])),
                    ];
                }
            }

            $totalSentences += $sentenceCount;
            $totalMastered += $mastered;

            $pct = $sentenceCount ? (int) round($mastered / $sentenceCount * 100) : 0;
            $isCompleted = $pct === 100 && $sentenceCount > 0;
            $started = $module->sections->flatMap->sentences->contains(fn ($s) => isset($progress[$s->id]));

            $isLocked = ! $isUnlocked;
            if (! $isCompleted) {
                $isUnlocked = false;
            }

            $status = $isLocked ? 'locked' : ($isCompleted ? 'completed' : ($started ? 'in_progress' : 'not_started'));

            return [
                'id' => $module->id,
                'title' => $module->title,
                'description' => $module->description,
                'difficulty' => $module->difficulty_level,
                'sectionCount' => $module->sections->count(),
                'sentenceCount' => $sentenceCount,
                'progress' => $pct,
                'status' => $status,
                'isLocked' => $isLocked,
            ];
        })->values();

        $masteredIds = $progress->where('status', 'mastered')->keys();

        // Daily goal progress (based on user's saved preferences + today's activity)
        $preferences = $user ? $user->learningPreferences() : User::defaultPreferences();
        $todayStart = now()->startOfDay();
        $todaySentenceIds = $progress
            ->filter(fn (UserSentenceProgress $item): bool => $item->last_reviewed_at !== null && $item->last_reviewed_at->greaterThanOrEqualTo($todayStart))
            ->keys();

        $wordsToday = $todaySentenceIds->isNotEmpty()
            ? WordBreakdown::whereIn('sentence_id', $todaySentenceIds)->count()
            : 0;
        $wordsGoal = max(1, (int) $preferences['dailyWordsGoal']);
        $dailyProgressPercent = min(100, (int) round(($wordsToday / $wordsGoal) * 100));

        // Study sessions: total XP, today's sessions, and recent history
        $totalXp = $user
            ? (int) StudySession::where('user_id', $user->id)->sum('score')
            : 0;

        $sessionsToday = $user
            ? StudySession::where('user_id', $user->id)->where('created_at', '>=', $todayStart)->count()
            : 0;

        $srsDueCount = $user
            ? UserSentenceProgress::dueForReview($user->id)->count()
            : 0;

        $bookmarkedCount = $progress->where('is_bookmarked', true)->count();
        $currentStreak = $this->streak($progress);

        $leaderboard = $this->buildLeaderboard($user, $totalXp, $currentStreak);

        $recentSessions = $user
            ? StudySession::with('section:id,title')
                ->where('user_id', $user->id)
                ->latest()
                ->take(5)
                ->get()
                ->map(fn (StudySession $session): array => [
                    'id' => $session->id,
                    'mode' => $session->mode,
                    'score' => $session->score,
                    'accuracy' => $session->accuracy,
                    'questionsCount' => $session->questions_count,
                    'correctCount' => $session->correct_count,
                    'timeSpentSeconds' => $session->time_spent_seconds,
                    'sectionTitle' => $session->section?->title,
                    'createdAt' => $session->created_at?->diffForHumans() ?? '',
                ])
                ->all()
            : [];

        $dailyLearner = $dailyLearning->learner($request->user());
        $dailyLearningCompleted = $dailyLearner
            ? $dailyLearning->completed($dailyLearner) !== null
            : $request->session()->get('daily_learning.guest.completed.date') === $todayStart->toDateString();

        return Inertia::render('dashboard', [
            'userName' => $user?->name ?? 'Learner',
            'dailyLearning' => [
                'href' => route('daily-learning', absolute: false),
                'completed' => $dailyLearningCompleted,
            ],
            'stats' => [
                'streak' => $this->streak($progress),
                'masteredWords' => WordBreakdown::whereIn('sentence_id', $masteredIds)->count(),
                'overallProgress' => $totalSentences ? (int) round($totalMastered / $totalSentences * 100) : 0,
                'totalXp' => $totalXp,
            ],
            'dailyGoal' => [
                'wordsToday' => $wordsToday,
                'wordsGoal' => $wordsGoal,
                'minutesGoal' => (int) $preferences['dailyGoalMinutes'],
                'sessionsToday' => $sessionsToday,
                'progressPercent' => $dailyProgressPercent,
                'isMet' => $wordsToday >= $wordsGoal,
            ],
            'srs' => [
                'dueCount' => $srsDueCount,
                'totalTracked' => $progress->count(),
                'learningCount' => $progress->where('status', 'learning')->count(),
                'masteredCount' => $progress->where('status', 'mastered')->count(),
                'bookmarkedCount' => $bookmarkedCount,
            ],
            'leaderboard' => $leaderboard,
            'recentSessions' => $recentSessions,
            'current' => $current,
            'modules' => $moduleData,
        ]);
    }

    /** Consecutive days with a review, ending today or yesterday. */
    private function streak($progress): int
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

    /**
     * Build a weekly learner leaderboard combining real DB users and benchmark Spanish peers.
     *
     * @return array<int, array{rank: int, name: string, xp: int, streak: int, badge: string, isCurrentUser: bool}>
     */
    private function buildLeaderboard(?User $currentUser, int $currentUserXp, int $currentUserStreak): array
    {
        $entries = [
            [
                'name' => $currentUser?->name ?? 'Learner',
                'xp' => $currentUserXp,
                'streak' => $currentUserStreak,
                'badge' => $currentUserXp >= 1000 ? 'Maestro' : ($currentUserXp >= 400 ? 'Conversador' : 'Explorador'),
                'isCurrentUser' => true,
            ],
            [
                'name' => 'Sofía Morales',
                'xp' => 840,
                'streak' => 7,
                'badge' => 'Conversador',
                'isCurrentUser' => false,
            ],
            [
                'name' => 'Mateo Hernández',
                'xp' => 520,
                'streak' => 5,
                'badge' => 'Conversador',
                'isCurrentUser' => false,
            ],
            [
                'name' => 'Lucía Navarro',
                'xp' => 280,
                'streak' => 3,
                'badge' => 'Explorador',
                'isCurrentUser' => false,
            ],
            [
                'name' => 'Diego Serrano',
                'xp' => 120,
                'streak' => 2,
                'badge' => 'Novato',
                'isCurrentUser' => false,
            ],
        ];

        return collect($entries)
            ->sortByDesc('xp')
            ->values()
            ->map(fn (array $entry, int $idx): array => ['rank' => $idx + 1] + $entry)
            ->all();
    }
}
