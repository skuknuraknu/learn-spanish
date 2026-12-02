import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeftIcon,
    FlameIcon,
    SparklesIcon,
    Volume2Icon,
    VolumeXIcon,
} from 'lucide-react';
import { useState } from 'react';

import { MatchingGame } from '@/components/quiz/matching-game';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import AppLayout from '@/layouts/app-layout';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';
import type { MatchingGamePageProps, MatchingGameResultPayload } from '@/types/matching-game';

export default function MatchingGamePage({
    title,
    section,
    pairs,
    currentStreak,
}: MatchingGamePageProps) {
    const [soundOn, setSoundOn] = useState(() => quizSound.isEnabled());

    const toggleSound = () => {
        const next = quizSound.toggle();
        setSoundOn(next);
    };

    const handleGameComplete = (payload: {
        score: number;
        accuracy: number;
        timeSpent: number;
        isVictory: boolean;
        results: MatchingGameResultPayload[];
    }) => {
        if (payload.results.length === 0) {
            return;
        }

        router.post(
            '/matching/finish',
            {
                results: payload.results.map((r) => ({
                    sentence_id: r.sentence_id,
                    is_correct: r.is_correct,
                    rating: r.rating,
                })),
                score: payload.score,
                accuracy: payload.accuracy,
                time_spent: payload.timeSpent,
                learning_section_id: section?.id ?? null,
            },
            {
                preserveScroll: true,
                preserveState: true,
            },
        );
    };

    return (
        <>
            <Head title={title} />
            <AppLayout
                title={title}
                description={
                    section
                        ? `Mode Latihan Cocokkan Pasangan • ${section.moduleTitle}: ${section.title}`
                        : 'Latih daya ingat kosakata dengan mencocokkan pasangan kata bahasa Spanyol dan artinya.'
                }
            >
                {/* Top Navigation & Quick Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Link
                            href={section ? `/learn/${section.id}` : '/quiz'}
                            className="group flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground sm:text-sm"
                        >
                            <ArrowLeftIcon
                                className="size-4 transition-transform group-hover:-translate-x-1"
                                aria-hidden="true"
                            />
                            {section ? `Kembali ke ${section.title}` : 'Kembali ke Kuis Utama'}
                        </Link>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Streak Indicator */}
                        <Badge variant="outline" className="gap-1">
                            <FlameIcon className="size-3.5 text-primary" aria-hidden="true" />
                            <span>Streak: {currentStreak} Hari</span>
                        </Badge>

                        {/* Switch to Quiz Mode Link */}
                        <Button
                            variant="outline"
                            size="sm"
                            nativeButton={false}
                            render={<Link href={section ? `/quiz/${section.id}` : '/quiz'} />}
                        >
                            <SparklesIcon data-icon="inline-start" />
                            Mode Kuis & Flashcard
                        </Button>

                        {/* Sound Toggle */}
                        <Tooltip>
                            <TooltipTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={toggleSound}
                                        className={cn(
                                            'transition-all duration-200',
                                            soundOn
                                                ? 'text-primary hover:bg-primary/10'
                                                : 'text-muted-foreground hover:bg-muted',
                                        )}
                                        aria-label={
                                            soundOn ? 'Nonaktifkan efek suara' : 'Aktifkan efek suara'
                                        }
                                    />
                                }
                            >
                                {soundOn ? (
                                    <Volume2Icon className="size-4" />
                                ) : (
                                    <VolumeXIcon className="size-4" />
                                )}
                            </TooltipTrigger>
                            <TooltipContent>
                                {soundOn ? 'Efek Suara: Aktif' : 'Efek Suara: Hening'}
                            </TooltipContent>
                        </Tooltip>
                    </div>
                </div>

                {/* Matching Game Interactive Board */}
                <MatchingGame
                    pairs={pairs}
                    onComplete={handleGameComplete}
                    onReturnToLearn={() =>
                        router.visit(section ? `/learn/${section.id}` : '/modules')
                    }
                />
            </AppLayout>
        </>
    );
}

