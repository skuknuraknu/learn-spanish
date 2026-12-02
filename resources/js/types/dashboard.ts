export type ModuleStatus = 'not_started' | 'in_progress' | 'completed' | 'locked';

export interface DashboardStats {
    streak: number;
    masteredWords: number;
    overallProgress: number;
    totalXp: number;
}

export interface DailyGoalProgress {
    wordsToday: number;
    wordsGoal: number;
    minutesGoal: number;
    sessionsToday: number;
    progressPercent: number;
    isMet: boolean;
}

export interface SrsOverview {
    dueCount: number;
    totalTracked: number;
    learningCount: number;
    masteredCount: number;
    bookmarkedCount?: number;
}

export interface LeaderboardEntry {
    rank: number;
    name: string;
    xp: number;
    streak: number;
    badge: string;
    isCurrentUser: boolean;
}

export interface StudySessionItem {
    id: number;
    mode:
        | 'quiz'
        | 'grammar'
        | 'flashcard'
        | 'mixed'
        | 'matching'
        | 'typing'
        | 'dictation'
        | 'sentence_builder'
        | 'srs'
        | 'conjugation'
        | string;
    score: number;
    accuracy: number;
    questionsCount: number;
    correctCount: number;
    timeSpentSeconds: number | null;
    sectionTitle: string | null;
    createdAt: string;
}

export interface CurrentSection {
    moduleTitle: string;
    sectionTitle: string;
    completed: number;
    total: number;
    progress: number;
    started: boolean;
}

export interface ModuleOverview {
    id: number;
    title: string;
    description: string | null;
    difficulty: 'beginner' | 'upper beginner' | 'intermediate' | 'upper intermediate' | 'advanced';
    sectionCount: number;
    sentenceCount: number;
    progress: number;
    status: ModuleStatus;
    isLocked?: boolean;
}

export interface DashboardPageProps {
    userName: string;
    stats: DashboardStats;
    dailyGoal: DailyGoalProgress;
    dailyLearning: { href: string; completed: boolean };
    srs: SrsOverview;
    leaderboard?: LeaderboardEntry[];
    recentSessions: StudySessionItem[];
    current: CurrentSection | null;
    modules: ModuleOverview[];
}
