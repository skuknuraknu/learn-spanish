import { Link } from '@inertiajs/react';
import {
    BookmarkIcon,
    BookTextIcon,
    BrainCircuitIcon,
    CalendarCheckIcon,
    CheckCircle2Icon,
    CircleDashedIcon,
    ClockIcon,
    CrownIcon,
    FlameIcon,
    Gamepad2Icon,
    HandshakeIcon,
    HeadphonesIcon,
    HotelIcon,
    KeyboardIcon,
    LockIcon,
    MessageSquareTextIcon,
    PlayIcon,
    PuzzleIcon,
    SettingsIcon,
    SparklesIcon,
    SproutIcon,
    TablePropertiesIcon,
    TargetIcon,
    TrophyIcon,
    UtensilsIcon,
    ZapIcon,
    type LucideIcon,
} from 'lucide-react';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type {
    CurrentSection,
    DailyGoalProgress,
    DashboardStats,
    LeaderboardEntry,
    ModuleOverview,
    ModuleStatus,
    SrsOverview,
    StudySessionItem,
} from '@/types/dashboard';

const MODULE_ICONS: LucideIcon[] = [HandshakeIcon, UtensilsIcon, HotelIcon];

const STATUS: Record<ModuleStatus, { label: string; icon: LucideIcon; className: string }> = {
    completed: { label: 'Completed', icon: CheckCircle2Icon, className: 'text-emerald-600 dark:text-emerald-400' },
    in_progress: { label: 'In progress', icon: SproutIcon, className: 'text-amber-600 dark:text-amber-400' },
    not_started: { label: 'Not started', icon: CircleDashedIcon, className: 'text-muted-foreground' },
    locked: { label: 'Locked', icon: LockIcon, className: 'text-muted-foreground' },
};

const SESSION_MODE_META: Record<string, { label: string; icon: LucideIcon }> = {
    grammar: { label: 'Grammar Drill', icon: SparklesIcon },
    quiz: { label: 'Multiple Choice', icon: SparklesIcon },
    flashcard: { label: 'Flashcards', icon: SparklesIcon },
    mixed: { label: 'Mixed Quiz', icon: SparklesIcon },
    matching: { label: 'Matching Game', icon: Gamepad2Icon },
    typing: { label: 'Typing Practice', icon: KeyboardIcon },
    dictation: { label: 'Listening & Dikte', icon: HeadphonesIcon },
    sentence_builder: { label: 'Sentence Builder', icon: PuzzleIcon },
    srs: { label: 'Smart Review (SRS)', icon: BrainCircuitIcon },
    conjugation: { label: 'Verb Conjugation', icon: TablePropertiesIcon },
    daily_learning: { label: 'Belajar Hari Ini', icon: CalendarCheckIcon },
    roleplay: { label: 'Situational Roleplay', icon: MessageSquareTextIcon },
    stories: { label: 'Interactive Story', icon: BookTextIcon },
};

function initials(name: string) {
    return name
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
}

export function WelcomeHeader({ userName, stats }: { userName: string; stats: DashboardStats }) {
    const items = [
        { label: 'Daily streak', value: `${stats.streak} ${stats.streak === 1 ? 'day' : 'days'}`, icon: FlameIcon, tone: 'text-orange-500' },
        { label: 'Total XP', value: `${stats.totalXp.toLocaleString()} XP`, icon: ZapIcon, tone: 'text-violet-500' },
        { label: 'Mastered words', value: String(stats.masteredWords), icon: TrophyIcon, tone: 'text-amber-500' },
        { label: 'Overall progress', value: `${stats.overallProgress}%`, icon: TargetIcon, tone: 'text-sky-500' },
    ];

    return (
        <section aria-labelledby="welcome-title" className="flex flex-col gap-4">
            <div data-motion="greeting" className="flex items-center gap-3">
                <Avatar size="lg">
                    <AvatarFallback>{initials(userName)}</AvatarFallback>
                </Avatar>
                <div>
                    <h2 id="welcome-title" className="font-heading text-2xl font-semibold">
                        <span lang="es">¡Hola</span>, {userName}!
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {stats.streak > 0 ? 'Keep your streak alive today.' : 'Start a lesson to begin your streak.'}
                    </p>
                </div>
            </div>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {items.map(({ label, value, icon: Icon, tone }) => (
                    <li key={label} data-motion="stat">
                        <Card size="sm">
                            <CardContent className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                                    <Icon className={cn('size-5', tone)} aria-hidden="true" />
                                </span>
                                <div className="min-w-0">
                                    <p className="truncate text-xl leading-tight font-semibold tabular-nums">{value}</p>
                                    <p className="text-xs text-muted-foreground">{label}</p>
                                </div>
                            </CardContent>
                        </Card>
                    </li>
                ))}
            </ul>
        </section>
    );
}

export function DailyLearningCard({ href, completed }: { href: string; completed: boolean }) {
    return (
        <Card data-motion="continue" className="border-primary/25 bg-primary/5">
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <CalendarCheckIcon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-1">
                        <CardTitle>Belajar Hari Ini</CardTitle>
                        <CardDescription>
                            {completed
                                ? 'Sesi hari ini sudah selesai.'
                                : 'Ulas kartu yang jatuh tempo dan latih satu kalimat dari modul aktif.'}
                        </CardDescription>
                    </div>
                </div>
                <Link href={href} className={cn(buttonVariants({ variant: completed ? 'outline' : 'default' }), 'shrink-0')}>
                    {completed ? 'Lihat hasil' : 'Mulai sesi'}
                </Link>
            </CardContent>
        </Card>
    );
}

export function DailyGoalCard({ dailyGoal }: { dailyGoal: DailyGoalProgress }) {
    const remainingWords = Math.max(0, dailyGoal.wordsGoal - dailyGoal.wordsToday);

    return (
        <Card data-motion="continue">
            <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base font-semibold">Target Belajar Harian</CardTitle>
                        {dailyGoal.isMet ? (
                            <Badge variant="outline" className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2Icon className="size-3" aria-hidden="true" />
                                ¡Meta cumplida!
                            </Badge>
                        ) : (
                            <Badge variant="secondary" className="tabular-nums">
                                {dailyGoal.progressPercent}%
                            </Badge>
                        )}
                    </div>
                    <CardDescription>
                        {dailyGoal.isMet
                            ? `Hebat! Kamu telah melampaui target ${dailyGoal.wordsGoal} kata hari ini.`
                            : `${remainingWords} kata lagi untuk mencapai target harianmu (${dailyGoal.minutesGoal} menit/hari).`}
                    </CardDescription>
                </div>
                <Link
                    href="/settings"
                    className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'shrink-0 gap-1.5 text-xs')}
                >
                    <SettingsIcon className="size-3.5" aria-hidden="true" />
                    Atur Target
                </Link>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
                <Progress value={dailyGoal.progressPercent} aria-label="Progres target harian" />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                        <strong className="font-semibold text-foreground">{dailyGoal.wordsToday}</strong> / {dailyGoal.wordsGoal} kata dipelajari hari ini
                    </span>
                    <span className="flex items-center gap-1 tabular-nums">
                        <ClockIcon className="size-3.5" aria-hidden="true" />
                        {dailyGoal.sessionsToday} sesi latihan hari ini
                    </span>
                </div>
            </CardContent>
        </Card>
    );
}

export function SmartReviewCard({ srs }: { srs: SrsOverview }) {
    return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-motion="continue">
            <Card className="border-primary/20 bg-gradient-to-br from-card to-primary/5">
                <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                        <Badge variant={srs.dueCount > 0 ? 'default' : 'secondary'} className="gap-1">
                            <BrainCircuitIcon className="size-3" aria-hidden="true" />
                            Spaced Repetition (SM-2)
                        </Badge>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {srs.totalTracked} kalimat dilacak
                        </span>
                    </div>
                    <CardTitle className="pt-1 text-base font-semibold">
                        {srs.dueCount > 0
                            ? `${srs.dueCount} Kalimat Jatuh Tempo untuk Direview`
                            : 'Antrean Smart Review Tuntas!'}
                    </CardTitle>
                    <CardDescription className="text-xs">
                        {srs.dueCount > 0
                            ? 'Jaga retensi memori jangka panjangmu dengan mengulas kalimat yang jatuh tempo hari ini.'
                            : 'Semua jadwal review hari ini sudah selesai. Kamu tetap bisa latihan lebih awal kapan saja.'}
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-2">
                    <Link
                        href="/review"
                        className={cn(
                            buttonVariants({
                                variant: srs.dueCount > 0 ? 'default' : 'outline',
                                size: 'sm',
                            }),
                            'w-full gap-1.5',
                        )}
                    >
                        <BrainCircuitIcon className="size-4" aria-hidden="true" />
                        {srs.dueCount > 0 ? 'Mulai Smart Review Sekarang' : 'Buka Smart Review'}
                    </Link>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                        <Badge variant="secondary" className="gap-1">
                            <TablePropertiesIcon className="size-3 text-primary" aria-hidden="true" />
                            Tata Bahasa & Verba
                        </Badge>
                        <span className="text-xs text-muted-foreground">4 Kala Utama</span>
                    </div>
                    <CardTitle className="pt-1 text-base font-semibold">
                        Verb Conjugation Trainer
                    </CardTitle>
                    <CardDescription className="text-xs">
                        Pelajari tabel konjugasi interaktif (Presente, Pretérito, Imperfecto, Subjuntivo) & mainkan mini-game konjugasi cepat.
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-2">
                    <Link
                        href="/conjugation"
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'w-full gap-1.5')}
                    >
                        <SparklesIcon className="size-4 text-primary" aria-hidden="true" />
                        Latih Konjugasi Kata Kerja
                    </Link>
                </CardContent>
            </Card>
        </div>
    );
}

export function WowFactorHighlightsCard({ srs }: { srs: SrsOverview }) {
    return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-motion="continue">
            <Card>
                <CardHeader className="pb-2">
                    <Badge variant="secondary" className="w-fit gap-1">
                        <MessageSquareTextIcon className="size-3 text-primary" aria-hidden="true" />
                        Interactive Dialogue
                    </Badge>
                    <CardTitle className="pt-1 text-sm font-semibold">
                        Roleplay Situasional
                    </CardTitle>
                    <CardDescription className="text-xs">
                        Simulasi percakapan di restoran Madrid, hotel Barcelona, dan pertemanan di Sevilla.
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-1">
                    <Link
                        href="/roleplay"
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'w-full text-xs')}
                    >
                        Mulai Percakapan
                    </Link>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="pb-2">
                    <Badge variant="secondary" className="w-fit gap-1">
                        <BookTextIcon className="size-3 text-primary" aria-hidden="true" />
                        Interactive Reader
                    </Badge>
                    <CardTitle className="pt-1 text-sm font-semibold">
                        Cerita Pendek (Short Stories)
                    </CardTitle>
                    <CardDescription className="text-xs">
                        Klik kata apa saja di dalam cerita untuk membuka kamus pop-up & narasi audio.
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-1">
                    <Link
                        href="/stories"
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'w-full text-xs')}
                    >
                        Baca Cerita Spanyol
                    </Link>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="pb-2">
                    <Badge variant="secondary" className="w-fit gap-1">
                        <BookmarkIcon className="size-3 text-amber-500" aria-hidden="true" />
                        Custom Deck ({srs.bookmarkedCount ?? 0})
                    </Badge>
                    <CardTitle className="pt-1 text-sm font-semibold">
                        Deck Kata & Kalimat Sulit
                    </CardTitle>
                    <CardDescription className="text-xs">
                        Latih khusus kalimat dan kosakata yang telah kamu tandai sebagai Bookmark.
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-1">
                    <Link
                        href={(srs.bookmarkedCount ?? 0) > 0 ? '/quiz?bookmarked=1' : '/vocabulary'}
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'w-full text-xs')}
                    >
                        {(srs.bookmarkedCount ?? 0) > 0 ? 'Latih Deck Bookmark' : 'Kelola Bookmark'}
                    </Link>
                </CardContent>
            </Card>
        </div>
    );
}

export function LeaderboardCard({ leaderboard = [] }: { leaderboard?: LeaderboardEntry[] }) {
    if (leaderboard.length === 0) {
        return null;
    }

    return (
        <section aria-labelledby="leaderboard-title" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
                <h2 id="leaderboard-title" className="flex items-center gap-2 font-heading text-lg font-semibold">
                    <CrownIcon className="size-5 text-amber-500" aria-hidden="true" />
                    Leaderboard Mingguan
                </h2>
                <span className="text-xs text-muted-foreground">Kumpulkan XP dari Kuis, Roleplay & Cerita</span>
            </div>
            <Card size="sm">
                <CardContent className="divide-y">
                    {leaderboard.map((entry) => (
                        <div
                            key={`${entry.rank}-${entry.name}`}
                            className={cn(
                                'flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0',
                                entry.isCurrentUser && 'rounded-lg bg-primary/5 px-2.5 -mx-2.5 font-semibold',
                            )}
                        >
                            <div className="flex items-center gap-3">
                                <span
                                    className={cn(
                                        'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums',
                                        entry.rank === 1
                                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                            : entry.rank === 2
                                              ? 'bg-slate-500/20 text-slate-700 dark:text-slate-300'
                                              : entry.rank === 3
                                                ? 'bg-orange-500/20 text-orange-700 dark:text-orange-300'
                                                : 'bg-muted text-muted-foreground',
                                    )}
                                >
                                    #{entry.rank}
                                </span>
                                <div className="flex flex-col">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm">
                                            {entry.name} {entry.isCurrentUser && '(Kamu)'}
                                        </span>
                                        <Badge variant="outline" className="text-[10px]">
                                            {entry.badge}
                                        </Badge>
                                    </div>
                                    <span className="text-xs font-normal text-muted-foreground">
                                        Streak: {entry.streak} hari
                                    </span>
                                </div>
                            </div>
                            <Badge variant={entry.isCurrentUser ? 'default' : 'secondary'} className="tabular-nums">
                                {entry.xp.toLocaleString()} XP
                            </Badge>
                        </div>
                    ))}
                </CardContent>
            </Card>
        </section>
    );
}

export function ContinueLearningCard({ current }: { current: CurrentSection | null }) {
    if (!current) {
        return (
            <Card>
                <CardContent className="flex flex-col items-center gap-2 py-6 text-center">
                    <TrophyIcon className="size-8 text-muted-foreground" aria-hidden="true" />
                    <p className="font-medium">Nothing to resume yet</p>
                    <p className="text-sm text-muted-foreground">Modules will appear here once they are available.</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card data-motion="continue" className="bg-primary/5">
            <CardHeader>
                <CardDescription>{current.started ? 'Continue learning' : 'Start learning'}</CardDescription>
                <CardTitle className="text-lg sm:text-xl">{current.moduleTitle}</CardTitle>
                <p className="text-sm text-muted-foreground">{current.sectionTitle}</p>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex flex-1 flex-col gap-2">
                    <div className="flex justify-between text-xs text-muted-foreground">
                        <span>
                            {current.completed} of {current.total} sentences mastered
                        </span>
                        <span className="tabular-nums">{current.progress}%</span>
                    </div>
                    <Progress value={current.progress} aria-label="Section progress" />
                </div>
                <Link href="/learn" className={cn(buttonVariants({ size: 'lg' }), 'w-full sm:w-auto')}>
                    <PlayIcon aria-hidden="true" />
                    Resume Learning
                </Link>
            </CardContent>
        </Card>
    );
}

export function RecentSessionsCard({ sessions }: { sessions: StudySessionItem[] }) {
    return (
        <section aria-labelledby="recent-sessions-title" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
                <h2 id="recent-sessions-title" className="font-heading text-lg font-semibold">
                    Riwayat Latihan Terbaru
                </h2>
                <Link href="/quiz" className="text-xs font-medium text-primary hover:underline">
                    Mulai latihan baru
                </Link>
            </div>
            {sessions.length === 0 ? (
                <Card className="border-dashed bg-muted/20">
                    <CardContent className="flex flex-col items-center justify-between gap-3 py-6 text-center sm:flex-row sm:text-left">
                        <div className="flex flex-col gap-1">
                            <p className="text-sm font-medium">Belum ada riwayat sesi latihan</p>
                            <p className="text-xs text-muted-foreground">
                                Selesaikan kuis, Grammar Drill, Matching Game, atau Typing Practice untuk mengumpulkan XP.
                            </p>
                        </div>
                        <Link href="/quiz" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'shrink-0 gap-1.5')}>
                            <SparklesIcon className="size-3.5 text-primary" aria-hidden="true" />
                            Coba Kuis Sekarang
                        </Link>
                    </CardContent>
                </Card>
            ) : (
                <Card size="sm">
                    <CardContent className="divide-y">
                        {sessions.map((session) => {
                            const meta = SESSION_MODE_META[session.mode] ?? {
                                label: session.mode,
                                icon: SparklesIcon,
                            };
                            const ModeIcon = meta.icon;

                            return (
                                <div
                                    key={session.id}
                                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                            <ModeIcon className="size-4" aria-hidden="true" />
                                        </span>
                                        <div className="flex flex-col">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-medium">{meta.label}</span>
                                                <Badge variant="outline" className="text-[11px] tabular-nums">
                                                    {session.accuracy}% akurasi
                                                </Badge>
                                            </div>
                                            <span className="text-xs text-muted-foreground">
                                                {session.sectionTitle ?? 'Latihan Umum'} · {session.correctCount}/{session.questionsCount} benar · {session.createdAt}
                                            </span>
                                        </div>
                                    </div>
                                    <Badge variant="secondary" className="gap-1 tabular-nums">
                                        <ZapIcon className="size-3 text-violet-500" aria-hidden="true" />
                                        +{session.score} XP
                                    </Badge>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>
            )}
        </section>
    );
}

export function ModulesGrid({ modules }: { modules: ModuleOverview[] }) {
    return (
        <section aria-labelledby="modules-title" className="flex flex-col gap-3">
            <h2 id="modules-title" className="font-heading text-lg font-semibold">
                Learning Modules
            </h2>
            {modules.length === 0 ? (
                <p className="text-sm text-muted-foreground">No modules available yet.</p>
            ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {modules.map((m, i) => {
                        const Icon = MODULE_ICONS[i % MODULE_ICONS.length];
                        const isLocked = m.isLocked || m.status === 'locked';
                        const status = STATUS[m.status] ?? STATUS.not_started;
                        const StatusIcon = status.icon;
                        return (
                            <li key={m.id} data-motion="module">
                                <Card className={cn('h-full transition-all', isLocked ? 'border-dashed bg-muted/20 opacity-75' : 'hover:border-primary/40')}>
                                    <CardHeader>
                                        <div className="flex items-start justify-between gap-2">
                                            <span className={cn('flex size-10 items-center justify-center rounded-lg', isLocked ? 'bg-muted text-muted-foreground' : 'bg-muted')}>
                                                {isLocked ? (
                                                    <LockIcon className="size-5 text-muted-foreground" aria-hidden="true" />
                                                ) : (
                                                    <Icon className="size-5" aria-hidden="true" />
                                                )}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                {isLocked && (
                                                    <Badge variant="outline" className="gap-1 border-muted-foreground/30 text-[11px] font-normal text-muted-foreground">
                                                        <LockIcon className="size-3" />
                                                        Locked
                                                    </Badge>
                                                )}
                                                <Badge variant="secondary" className="capitalize">
                                                    {m.difficulty}
                                                </Badge>
                                            </div>
                                        </div>
                                        <CardTitle className={cn(isLocked && 'text-muted-foreground')}>{m.title}</CardTitle>
                                        {m.description && <CardDescription>{m.description}</CardDescription>}
                                    </CardHeader>
                                    <CardContent className="mt-auto flex flex-col gap-3">
                                        <Progress value={m.progress} aria-label={`${m.title} progress`} className={cn(isLocked && 'opacity-40')} />
                                        <div className="flex items-center justify-between text-xs">
                                            <span className={cn('flex items-center gap-1 font-medium', status.className)}>
                                                <StatusIcon className="size-3.5" aria-hidden="true" />
                                                {status.label}
                                            </span>
                                            <span className="text-muted-foreground">
                                                {isLocked ? 'Complete previous module' : `${m.sectionCount} sections · ${m.sentenceCount} sentences`}
                                            </span>
                                        </div>
                                    </CardContent>
                                </Card>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
