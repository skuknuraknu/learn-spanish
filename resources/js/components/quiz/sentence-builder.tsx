import {
    ArrowRightIcon,
    CheckCircle2Icon,
    FlameIcon,
    GaugeIcon,
    HelpCircleIcon,
    PuzzleIcon,
    RotateCcwIcon,
    SparklesIcon,
    TrophyIcon,
    Undo2Icon,
    Volume2Icon,
    XCircleIcon,
} from 'lucide-react';
import { useState } from 'react';

import { speak } from '@/components/learning/sentence-card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';
import type { SentenceBuilderQuestionItem } from '@/types/quiz';

export interface SentenceBuilderResultItem {
    sentence_id: number;
    is_correct: boolean;
    rating: 'easy' | 'good' | 'hard';
}

export interface SentenceBuilderProps {
    questions: SentenceBuilderQuestionItem[];
    currentStreak?: number;
    onComplete?: (payload: {
        score: number;
        accuracy: number;
        results: SentenceBuilderResultItem[];
    }) => void;
    onReturnToLearn?: () => void;
}

export function SentenceBuilder({
    questions,
    currentStreak = 0,
    onComplete,
    onReturnToLearn,
}: SentenceBuilderProps) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [isCorrect, setIsCorrect] = useState(false);
    const [score, setScore] = useState(0);
    const [comboStreak, setComboStreak] = useState(0);
    const [results, setResults] = useState<SentenceBuilderResultItem[]>([]);
    const [isFinished, setIsFinished] = useState(false);

    if (!questions || questions.length === 0) {
        return (
            <Card className="mx-auto w-full max-w-xl text-center animate-card-enter">
                <CardHeader>
                    <CardTitle>Belum Ada Kalimat Tersedia</CardTitle>
                    <CardDescription>
                        Bagian ini belum memiliki kalimat untuk mode susun blok kata.
                    </CardDescription>
                </CardHeader>
                {onReturnToLearn && (
                    <CardFooter className="justify-center">
                        <Button onClick={onReturnToLearn}>Kembali ke Materi</Button>
                    </CardFooter>
                )}
            </Card>
        );
    }

    const currentQuestion = questions[currentIndex];
    const totalQuestions = questions.length;
    const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);

    const handleSelectBankToken = (bankIdx: number) => {
        if (isSubmitted || selectedIndices.includes(bankIdx)) {
            return;
        }
        quizSound.playClick();
        const word = currentQuestion.word_bank[bankIdx];
        speak(word, { rate: 0.95 });
        setSelectedIndices((prev) => [...prev, bankIdx]);
    };

    const handleRemoveSelectedToken = (positionIdx: number) => {
        if (isSubmitted) {
            return;
        }
        quizSound.playClick();
        setSelectedIndices((prev) => prev.filter((_, idx) => idx !== positionIdx));
    };

    const handleClearTray = () => {
        if (isSubmitted) {
            return;
        }
        quizSound.playClick();
        setSelectedIndices([]);
    };

    const handleCheckAnswer = () => {
        if (isSubmitted || selectedIndices.length === 0) {
            return;
        }

        const builtTokens = selectedIndices.map((idx) => currentQuestion.word_bank[idx]);
        const targetJoined = currentQuestion.tokens
            .map((t) => t.toLocaleLowerCase('es'))
            .join(' ');
        const userJoined = builtTokens.map((t) => t.toLocaleLowerCase('es')).join(' ');

        const matched = userJoined === targetJoined;
        setIsCorrect(matched);
        setIsSubmitted(true);

        let nextScore = score;
        if (matched) {
            quizSound.playCorrect();
            nextScore = score + 20;
            setScore(nextScore);
            setComboStreak((prev) => prev + 1);
            speak(currentQuestion.spanish_text, { rate: 0.9 });
        } else {
            quizSound.playWrong();
            setComboStreak(0);
        }

        const nextRecord: SentenceBuilderResultItem = {
            sentence_id: currentQuestion.sentence_id,
            is_correct: matched,
            rating: matched ? 'easy' : 'hard',
        };
        setResults((prev) => [...prev, nextRecord]);
    };

    const handleNext = () => {
        quizSound.playClick();
        if (currentIndex < totalQuestions - 1) {
            setCurrentIndex((prev) => prev + 1);
            setSelectedIndices([]);
            setIsSubmitted(false);
            setIsCorrect(false);
        } else {
            setIsFinished(true);
            const correctTotal = results.filter((r) => r.is_correct).length;
            const accuracy = results.length > 0 ? Math.round((correctTotal / results.length) * 100) : 0;
            onComplete?.({
                score,
                accuracy,
                results,
            });
        }
    };

    const handleRestart = () => {
        quizSound.playFlip();
        setCurrentIndex(0);
        setSelectedIndices([]);
        setIsSubmitted(false);
        setIsCorrect(false);
        setScore(0);
        setComboStreak(0);
        setResults([]);
        setIsFinished(false);
    };

    if (isFinished) {
        const correctCount = results.filter((r) => r.is_correct).length;
        const accuracy = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0;

        return (
            <Card className="mx-auto w-full max-w-xl animate-card-enter">
                <CardHeader className="text-center">
                    <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <TrophyIcon className="size-6" aria-hidden="true" />
                    </div>
                    <CardTitle className="text-xl">¡Excelente! Sesi Susun Kalimat Selesai</CardTitle>
                    <CardDescription>
                        Kamu telah menyelesaikan seluruh tantangan penyusunan struktur kalimat bahasa Spanyol.
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-3 gap-3">
                    <div className="flex flex-col items-center rounded-xl border bg-muted/40 p-3">
                        <span className="text-xs text-muted-foreground">Skor XP</span>
                        <span className="font-heading text-xl font-bold tabular-nums">{score}</span>
                    </div>
                    <div className="flex flex-col items-center rounded-xl border bg-muted/40 p-3">
                        <span className="text-xs text-muted-foreground">Akurasi</span>
                        <span className="font-heading text-xl font-bold tabular-nums">{accuracy}%</span>
                    </div>
                    <div className="flex flex-col items-center rounded-xl border bg-muted/40 p-3">
                        <span className="text-xs text-muted-foreground">Benar</span>
                        <span className="font-heading text-xl font-bold tabular-nums">
                            {correctCount}/{results.length}
                        </span>
                    </div>
                </CardContent>
                <CardFooter className="flex flex-wrap justify-between gap-2">
                    {onReturnToLearn && (
                        <Button variant="outline" onClick={onReturnToLearn}>
                            Kembali ke Materi
                        </Button>
                    )}
                    <Button onClick={handleRestart}>
                        <RotateCcwIcon data-icon="inline-start" />
                        Main Lagi
                    </Button>
                </CardFooter>
            </Card>
        );
    }

    return (
        <div className="flex flex-col gap-5">
            {/* Progress & Score Header */}
            <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                        Kalimat {currentIndex + 1} dari {totalQuestions}
                    </span>
                    <div className="flex items-center gap-3">
                        <Badge variant="outline" className="gap-1">
                            <FlameIcon className="size-3.5 text-orange-500" aria-hidden="true" />
                            <span>
                                Streak: {currentStreak} {comboStreak > 1 ? `(${comboStreak}x Combo)` : ''}
                            </span>
                        </Badge>
                        <Badge variant="secondary" className="gap-1 tabular-nums">
                            <TrophyIcon className="size-3.5 text-primary" aria-hidden="true" />
                            <span>{score} pts</span>
                        </Badge>
                    </div>
                </div>
                <Progress value={progressPercent} aria-label="Progres susun kalimat" />
            </div>

            <Card key={currentQuestion.id} className="animate-slide-next">
                <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Badge variant="default" className="gap-1">
                                <PuzzleIcon className="size-3" aria-hidden="true" />
                                Sentence Builder
                            </Badge>
                            {currentQuestion.category && (
                                <Badge variant="outline">{currentQuestion.category}</Badge>
                            )}
                            <Badge variant="secondary" className="capitalize">
                                {currentQuestion.difficulty}
                            </Badge>
                        </div>
                        <div className="flex items-center gap-1">
                            <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={() => speak(currentQuestion.spanish_text, { rate: 0.65 })}
                            >
                                <GaugeIcon data-icon="inline-start" />
                                Audio Lambat
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={() => speak(currentQuestion.spanish_text, { rate: 0.9 })}
                            >
                                <Volume2Icon data-icon="inline-start" />
                                Dengarkan
                            </Button>
                        </div>
                    </div>

                    <CardTitle className="pt-2 text-lg sm:text-xl">
                        &ldquo;{currentQuestion.translation}&rdquo;
                    </CardTitle>
                    <CardDescription>
                        Susun potongan kata bahasa Spanyol di bawah ini sesuai urutan yang benar (hati-hati, ada kata pengecoh!).
                    </CardDescription>
                </CardHeader>

                <CardContent className="flex flex-col gap-5">
                    {/* Answer Construction Tray */}
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span className="font-medium">Susunan Kalimatmu:</span>
                            {selectedIndices.length > 0 && !isSubmitted && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    onClick={handleClearTray}
                                    className="h-6 text-xs"
                                >
                                    <Undo2Icon data-icon="inline-start" />
                                    Kosongkan
                                </Button>
                            )}
                        </div>
                        <div
                            className={cn(
                                'flex min-h-16 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed p-3.5 transition-colors',
                                !isSubmitted && 'border-border bg-muted/30',
                                isSubmitted &&
                                    isCorrect &&
                                    'border-emerald-500/50 bg-emerald-500/10',
                                isSubmitted &&
                                    !isCorrect &&
                                    'border-destructive/50 bg-destructive/10 animate-shake',
                            )}
                        >
                            {selectedIndices.length === 0 ? (
                                <span className="text-xs text-muted-foreground">
                                    Klik blok kata di bawah untuk menyusun kalimat di sini...
                                </span>
                            ) : (
                                selectedIndices.map((bankIdx, posIdx) => (
                                    <Button
                                        key={`${bankIdx}-${posIdx}`}
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        disabled={isSubmitted}
                                        onClick={() => handleRemoveSelectedToken(posIdx)}
                                        lang="es"
                                        className="font-heading text-sm font-semibold shadow-2xs"
                                    >
                                        {currentQuestion.word_bank[bankIdx]}
                                    </Button>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Scrambled Word Bank */}
                    <div className="flex flex-col gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                            Pilihan Blok Kata:
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                            {currentQuestion.word_bank.map((word, bankIdx) => {
                                const isUsed = selectedIndices.includes(bankIdx);
                                return (
                                    <Button
                                        key={`${word}-${bankIdx}`}
                                        type="button"
                                        variant={isUsed ? 'ghost' : 'outline'}
                                        size="sm"
                                        disabled={isUsed || isSubmitted}
                                        onClick={() => handleSelectBankToken(bankIdx)}
                                        lang="es"
                                        className={cn(
                                            'font-heading text-sm font-semibold transition-all',
                                            isUsed && 'opacity-30',
                                        )}
                                    >
                                        {word}
                                    </Button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Feedback Alert */}
                    {isSubmitted && (
                        <Alert
                            variant={isCorrect ? 'default' : 'destructive'}
                            className={cn(
                                'animate-pop',
                                isCorrect &&
                                    'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
                            )}
                        >
                            {isCorrect ? (
                                <CheckCircle2Icon aria-hidden="true" />
                            ) : (
                                <XCircleIcon aria-hidden="true" />
                            )}
                            <AlertTitle>
                                {isCorrect
                                    ? '¡Perfecto! Susunan Kalimat Kamu Tepat!'
                                    : 'Susunan Belum Tepat — Perhatikan Urutan yang Benar'}
                            </AlertTitle>
                            <AlertDescription className="flex flex-col gap-1 pt-1">
                                <span lang="es" className="font-semibold text-foreground">
                                    {currentQuestion.spanish_text}
                                </span>
                                {currentQuestion.word_breakdown_hint && (
                                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <HelpCircleIcon className="size-3.5 shrink-0 text-primary" />
                                        {currentQuestion.word_breakdown_hint}
                                    </span>
                                )}
                            </AlertDescription>
                        </Alert>
                    )}
                </CardContent>

                <CardFooter className="flex items-center justify-end gap-2">
                    {!isSubmitted ? (
                        <Button
                            type="button"
                            size="lg"
                            disabled={selectedIndices.length === 0}
                            onClick={handleCheckAnswer}
                        >
                            <SparklesIcon data-icon="inline-start" />
                            Periksa Susunan
                        </Button>
                    ) : (
                        <Button type="button" size="lg" onClick={handleNext}>
                            <span>
                                {currentIndex === totalQuestions - 1
                                    ? 'Selesaikan Sesi'
                                    : 'Kalimat Selanjutnya'}
                            </span>
                            <ArrowRightIcon data-icon="inline-end" />
                        </Button>
                    )}
                </CardFooter>
            </Card>
        </div>
    );
}
