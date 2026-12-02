import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeftIcon,
    Gamepad2Icon,
    SparklesIcon,
    Volume2Icon,
    VolumeXIcon,
} from 'lucide-react';
import { useState } from 'react';

import { TypingPracticeSession } from '@/components/quiz/typing-quiz';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import AppLayout from '@/layouts/app-layout';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';
import type { TypingAnswerRecord, TypingPracticePageProps } from '@/types/typing-practice';

export default function TypingPracticePage({
    title,
    section,
    questions,
    currentStreak,
}: TypingPracticePageProps) {
    const [soundOn, setSoundOn] = useState(() => quizSound.isEnabled());

    const toggleSound = () => {
        const next = quizSound.toggle();
        setSoundOn(next);
    };

    const handleSessionComplete = (payload: {
        score: number;
        records: TypingAnswerRecord[];
    }) => {
        if (payload.records.length === 0) {
            return;
        }

        const correctCount = payload.records.filter((r) => r.isCorrect).length;
        const accuracy = Math.round((correctCount / payload.records.length) * 100);
        const isDictation = payload.records.some((r) => r.subMode === 'dictation');

        router.post(
            '/typing/finish',
            {
                results: payload.records.map((rec) => ({
                    sentence_id: rec.sentenceId,
                    is_correct: rec.isCorrect,
                    rating: rec.isCorrect ? (rec.usedHint ? 'good' : 'easy') : 'hard',
                })),
                score: payload.score,
                accuracy,
                mode: isDictation ? 'dictation' : 'typing',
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
                        ? `Mode Latihan Ketik Jawaban • ${section.moduleTitle}: ${section.title}`
                        : 'Latih akurasi penulisan kalimat dan kosakata bahasa Spanyol beserta tanda aksennya.'
                }
            >
                {/* Top Navigation & Mode Links */}
                <div className="flex flex-wrap items-center justify-between gap-3">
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

                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            nativeButton={false}
                            render={<Link href={section ? `/matching/${section.id}` : '/matching'} />}
                        >
                            <Gamepad2Icon data-icon="inline-start" />
                            Cocokkan Pasangan
                        </Button>

                        <Button
                            variant="outline"
                            size="sm"
                            nativeButton={false}
                            render={<Link href={section ? `/quiz/${section.id}` : '/quiz'} />}
                        >
                            <SparklesIcon data-icon="inline-start" />
                            Kuis & Flashcard
                        </Button>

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

                <TypingPracticeSession
                    questions={questions}
                    currentStreak={currentStreak}
                    onComplete={handleSessionComplete}
                    onReturnToLearn={() =>
                        router.visit(section ? `/learn/${section.id}` : '/modules')
                    }
                />
            </AppLayout>
        </>
    );
}

