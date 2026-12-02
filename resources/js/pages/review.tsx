import { Head, Link, router } from '@inertiajs/react';
import {
    BookOpenIcon,
    BrainCircuitIcon,
    CheckCircle2Icon,
    ClockIcon,
    GaugeIcon,
    RotateCcwIcon,
    RotateCwIcon,
    SparklesIcon,
    TrophyIcon,
    Volume2Icon,
} from 'lucide-react';
import { useState } from 'react';

import { speak } from '@/components/learning/sentence-card';
import { SpeakingPractice } from '@/components/learning/speaking-practice';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import AppLayout from '@/layouts/app-layout';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';
import type { AssessmentRating } from '@/types/quiz';

export interface SrsCardItem {
    id: number;
    sentence_id: number;
    spanish_text: string;
    translation: string;
    word_breakdown_hint?: string | null;
    category?: string | null;
    difficulty: string;
    status: string;
    ease_factor: number;
    interval_days: number;
    repetitions: number;
    review_count: number;
    next_review_human: string;
}

export interface ReviewPageProps {
    dueCards: SrsCardItem[];
    earlyReviewCards: SrsCardItem[];
    stats: {
        dueCount: number;
        totalTracked: number;
        learningCount: number;
        masteredCount: number;
        averageEase: number;
    };
}

function previewNextInterval(card: SrsCardItem, rating: AssessmentRating): string {
    if (rating === 'hard' && card.repetitions === 0) {
        return '1 hari';
    }
    if (card.repetitions === 0) {
        return rating === 'easy' ? '3 hari' : '1 hari';
    }
    if (card.repetitions === 1) {
        return '6 hari';
    }
    const mult = rating === 'easy' ? card.ease_factor + 0.15 : rating === 'hard' ? Math.max(1.3, card.ease_factor - 0.15) : card.ease_factor;
    const days = Math.max(1, Math.round(card.interval_days * mult));
    return `${days} hari`;
}

export default function ReviewPage({ dueCards, earlyReviewCards, stats }: ReviewPageProps) {
    const [activeDeck, setActiveDeck] = useState<SrsCardItem[]>(dueCards);
    const [isEarlyMode, setIsEarlyMode] = useState(false);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);
    const [score, setScore] = useState(0);
    const [records, setRecords] = useState<
        { sentence_id: number; is_correct: boolean; rating: AssessmentRating }[]
    >([]);
    const [isCompleted, setIsCompleted] = useState(false);

    const currentCard = activeDeck[currentIndex];
    const totalCards = activeDeck.length;
    const progressPercent = totalCards > 0 ? Math.round(((currentIndex + 1) / totalCards) * 100) : 0;

    const handleStartEarlyReview = () => {
        quizSound.playFlip();
        setActiveDeck(earlyReviewCards);
        setIsEarlyMode(true);
        setCurrentIndex(0);
        setIsFlipped(false);
        setScore(0);
        setRecords([]);
        setIsCompleted(false);
    };

    const handleFlip = () => {
        quizSound.playFlip();
        setIsFlipped((prev) => !prev);
    };

    const handleRate = (rating: AssessmentRating) => {
        if (!currentCard) {
            return;
        }
        const isCorrect = rating !== 'hard';
        if (isCorrect) {
            quizSound.playCorrect();
        } else {
            quizSound.playWrong();
        }

        const earned = rating === 'easy' ? 20 : rating === 'good' ? 15 : 5;
        const nextScore = score + earned;
        setScore(nextScore);

        const nextRecords = [
            ...records,
            {
                sentence_id: currentCard.sentence_id,
                is_correct: isCorrect,
                rating,
            },
        ];
        setRecords(nextRecords);

        if (currentIndex < totalCards - 1) {
            setIsFlipped(false);
            setCurrentIndex((prev) => prev + 1);
        } else {
            setIsCompleted(true);
            const correctCount = nextRecords.filter((r) => r.is_correct).length;
            const accuracy =
                nextRecords.length > 0 ? Math.round((correctCount / nextRecords.length) * 100) : 100;

            router.post(
                '/review/finish',
                {
                    results: nextRecords,
                    score: nextScore,
                    accuracy,
                },
                {
                    preserveScroll: true,
                    preserveState: true,
                },
            );
        }
    };

    return (
        <>
            <Head title="Smart Review (SRS) - Spaced Repetition" />
            <AppLayout
                title="Smart Review (Spaced Repetition)"
                description="Jadwal pengulangan pintar berbasis algoritma SM-2 agar kosakata & kalimat tersimpan di memori jangka panjang."
            >
                {/* SRS Stats Overview */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Card size="sm">
                        <CardContent className="flex items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <ClockIcon className="size-5" aria-hidden="true" />
                            </span>
                            <div>
                                <p className="text-xl leading-tight font-bold tabular-nums">
                                    {stats.dueCount}
                                </p>
                                <p className="text-xs text-muted-foreground">Jatuh Tempo</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card size="sm">
                        <CardContent className="flex items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                                <CheckCircle2Icon className="size-5" aria-hidden="true" />
                            </span>
                            <div>
                                <p className="text-xl leading-tight font-bold tabular-nums">
                                    {stats.masteredCount}
                                </p>
                                <p className="text-xs text-muted-foreground">Dikuasai</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card size="sm">
                        <CardContent className="flex items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                                <BookOpenIcon className="size-5" aria-hidden="true" />
                            </span>
                            <div>
                                <p className="text-xl leading-tight font-bold tabular-nums">
                                    {stats.learningCount}
                                </p>
                                <p className="text-xs text-muted-foreground">Dalam Proses</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card size="sm">
                        <CardContent className="flex items-center gap-3">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600">
                                <BrainCircuitIcon className="size-5" aria-hidden="true" />
                            </span>
                            <div>
                                <p className="text-xl leading-tight font-bold tabular-nums">
                                    {stats.averageEase.toFixed(2)}
                                </p>
                                <p className="text-xs text-muted-foreground">Ease Factor SM-2</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Main Review Queue or Empty State */}
                {isCompleted ? (
                    <Card className="mx-auto w-full max-w-xl animate-card-enter text-center">
                        <CardHeader>
                            <div className="mx-auto mb-2 flex size-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                                <TrophyIcon className="size-7" aria-hidden="true" />
                            </div>
                            <CardTitle className="text-2xl">¡Misión Cumplida! Sesi SRS Selesai</CardTitle>
                            <CardDescription>
                                Interval dan Ease Factor SM-2 untuk {records.length} kalimat telah diperbarui secara otomatis.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid grid-cols-2 gap-3">
                            <div className="flex flex-col items-center rounded-xl border bg-muted/40 p-3">
                                <span className="text-xs text-muted-foreground">Total XP</span>
                                <span className="font-heading text-xl font-bold tabular-nums">
                                    +{score} XP
                                </span>
                            </div>
                            <div className="flex flex-col items-center rounded-xl border bg-muted/40 p-3">
                                <span className="text-xs text-muted-foreground">Kalimat Direview</span>
                                <span className="font-heading text-xl font-bold tabular-nums">
                                    {records.length}
                                </span>
                            </div>
                        </CardContent>
                        <CardFooter className="flex flex-wrap justify-center gap-2">
                            <Link href="/dashboard" className={cn(buttonVariants({ variant: 'outline' }))}>
                                Kembali ke Dashboard
                            </Link>
                            {earlyReviewCards.length > 0 && (
                                <Button onClick={handleStartEarlyReview}>
                                    <RotateCcwIcon data-icon="inline-start" />
                                    Latihan Tambahan
                                </Button>
                            )}
                        </CardFooter>
                    </Card>
                ) : totalCards === 0 ? (
                    <Card className="mx-auto w-full max-w-xl animate-card-enter text-center">
                        <CardHeader>
                            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                                <CheckCircle2Icon className="size-6" aria-hidden="true" />
                            </div>
                            <CardTitle className="text-xl">
                                Tidak Ada Kalimat yang Jatuh Tempo Saat Ini!
                            </CardTitle>
                            <CardDescription>
                                Seluruh jadwal Spaced Repetition kamu untuk hari ini sudah tuntas. Kamu tetap bisa berlatih lebih awal atau mempelajari modul baru.
                            </CardDescription>
                        </CardHeader>
                        <CardFooter className="flex flex-wrap justify-center gap-2.5">
                            <Link href="/modules" className={cn(buttonVariants({ variant: 'outline' }))}>
                                Pelajari Modul Baru
                            </Link>
                            {earlyReviewCards.length > 0 && (
                                <Button onClick={handleStartEarlyReview}>
                                    <SparklesIcon data-icon="inline-start" />
                                    Review Lebih Awal ({earlyReviewCards.length} Kalimat)
                                </Button>
                            )}
                        </CardFooter>
                    </Card>
                ) : (
                    <div className="flex flex-col gap-5">
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span className="font-semibold text-foreground">
                                    {isEarlyMode ? 'Review Lebih Awal' : 'Antrean Jatuh Tempo'} • Kartu{' '}
                                    {currentIndex + 1} dari {totalCards}
                                </span>
                                <span className="font-semibold text-primary tabular-nums">
                                    +{score} XP
                                </span>
                            </div>
                            <Progress value={progressPercent} aria-label="Progres review SRS" />
                        </div>

                        <Card key={`${currentCard.sentence_id}-${currentIndex}`} className="animate-slide-next">
                            <CardHeader>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge variant="secondary" className="capitalize">
                                            {currentCard.difficulty}
                                        </Badge>
                                        {currentCard.category && (
                                            <Badge variant="outline">{currentCard.category}</Badge>
                                        )}
                                        <Badge variant="outline" className="tabular-nums text-[11px]">
                                            EF {currentCard.ease_factor} · Interval {currentCard.interval_days}h
                                        </Badge>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="xs"
                                            onClick={() => speak(currentCard.spanish_text, { rate: 0.65 })}
                                        >
                                            <GaugeIcon data-icon="inline-start" />
                                            Lambat (0.65x)
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="xs"
                                            onClick={() => speak(currentCard.spanish_text, { rate: 0.9 })}
                                        >
                                            <Volume2Icon data-icon="inline-start" />
                                            Putar Audio
                                        </Button>
                                    </div>
                                </div>
                            </CardHeader>

                            <CardContent className="flex flex-col gap-5">
                                <div className="flex flex-col items-center justify-center rounded-xl border bg-muted/30 p-6 text-center">
                                    <span className="mb-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                        Kalimat Bahasa Spanyol
                                    </span>
                                    <p
                                        lang="es"
                                        className="font-heading text-2xl leading-snug font-bold sm:text-3xl"
                                    >
                                        {currentCard.spanish_text}
                                    </p>

                                    {isFlipped ? (
                                        <div className="mt-4 flex w-full flex-col items-center gap-2 border-t pt-4 animate-in fade-in-50">
                                            <span className="text-xs font-semibold tracking-wider text-primary uppercase">
                                                Terjemahan & Breakdown
                                            </span>
                                            <p className="font-heading text-lg font-semibold text-foreground sm:text-xl">
                                                {currentCard.translation}
                                            </p>
                                            {currentCard.word_breakdown_hint && (
                                                <p className="max-w-lg text-xs text-muted-foreground">
                                                    {currentCard.word_breakdown_hint}
                                                </p>
                                            )}
                                        </div>
                                    ) : (
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={handleFlip}
                                            className="mt-5 gap-1.5"
                                        >
                                            <RotateCwIcon className="size-3.5" aria-hidden="true" />
                                            Tampilkan Terjemahan
                                        </Button>
                                    )}
                                </div>

                                {/* Speaking Practice inside SRS Review */}
                                <SpeakingPractice sentence={currentCard.spanish_text} />

                                {/* SM-2 Rating Buttons */}
                                {isFlipped && (
                                    <div className="flex flex-col gap-2 pt-1">
                                        <p className="text-center text-xs font-medium text-muted-foreground">
                                            Seberapa mudah kamu mengingat kalimat ini? (Menentukan jadwal review berikutnya)
                                        </p>
                                        <div className="grid grid-cols-3 gap-2.5">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => handleRate('hard')}
                                                className="flex h-auto flex-col gap-0.5 border-rose-500/30 py-2.5 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                                            >
                                                <span className="font-semibold">Sulit (Hard)</span>
                                                <span className="text-[11px] opacity-80">
                                                    Ulangi: 1 hari
                                                </span>
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => handleRate('good')}
                                                className="flex h-auto flex-col gap-0.5 border-sky-500/30 py-2.5 text-sky-600 hover:bg-sky-500/10 dark:text-sky-400"
                                            >
                                                <span className="font-semibold">Baik (Good)</span>
                                                <span className="text-[11px] opacity-80">
                                                    Ulangi: {previewNextInterval(currentCard, 'good')}
                                                </span>
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="default"
                                                onClick={() => handleRate('easy')}
                                                className="flex h-auto flex-col gap-0.5 bg-emerald-600 py-2.5 text-white hover:bg-emerald-700"
                                            >
                                                <span className="font-semibold">Mudah (Easy)</span>
                                                <span className="text-[11px] opacity-90">
                                                    Ulangi: {previewNextInterval(currentCard, 'easy')}
                                                </span>
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}
            </AppLayout>
        </>
    );
}
