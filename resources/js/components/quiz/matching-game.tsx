import {
    CheckCircle2Icon,
    FlameIcon,
    HeartIcon,
    HelpCircleIcon,
    PauseIcon,
    PlayIcon,
    RotateCcwIcon,
    ShuffleIcon,
    SparklesIcon,
    TimerIcon,
    TrophyIcon,
    XCircleIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';
import type {
    MatchingCardItem,
    MatchingDifficulty,
    MatchingDifficultyConfig,
    MatchingGameResultPayload,
    MatchingWordPair,
} from '@/types/matching-game';

const DIFFICULTY_CONFIGS: Record<MatchingDifficulty, MatchingDifficultyConfig> = {
    easy: {
        label: 'Santai (Mudah)',
        pairsCount: 6,
        timeSeconds: 90,
        maxLives: 5,
        basePoints: 100,
    },
    normal: {
        label: 'Standar (Normal)',
        pairsCount: 6,
        timeSeconds: 60,
        maxLives: 3,
        basePoints: 150,
    },
    hard: {
        label: 'Tantangan (Sulit)',
        pairsCount: 8,
        timeSeconds: 45,
        maxLives: 3,
        basePoints: 200,
    },
};

function shuffleArray<T>(items: T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function buildDeck(pairs: MatchingWordPair[], maxPairs: number): {
    deck: MatchingCardItem[];
    activePairs: MatchingWordPair[];
} {
    const selectedPairs = shuffleArray(pairs).slice(0, Math.min(maxPairs, pairs.length));
    const cards: MatchingCardItem[] = [];

    for (const pair of selectedPairs) {
        cards.push({
            uid: `pair-${pair.id}-es`,
            pairId: pair.id,
            sentenceId: pair.sentence_id,
            text: pair.spanish,
            language: 'es',
            status: 'idle',
            partOfSpeech: pair.part_of_speech,
            grammarNotes: pair.grammar_notes,
        });

        cards.push({
            uid: `pair-${pair.id}-id`,
            pairId: pair.id,
            sentenceId: pair.sentence_id,
            text: pair.indonesian,
            language: 'id',
            status: 'idle',
            partOfSpeech: pair.part_of_speech,
            grammarNotes: pair.grammar_notes,
        });
    }

    return {
        deck: shuffleArray(cards),
        activePairs: selectedPairs,
    };
}

function formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface MatchingGameProps {
    pairs: MatchingWordPair[];
    initialDifficulty?: MatchingDifficulty;
    onComplete?: (payload: {
        score: number;
        accuracy: number;
        timeSpent: number;
        isVictory: boolean;
        results: MatchingGameResultPayload[];
    }) => void;
    onReturnToLearn?: () => void;
}

export function MatchingGame({
    pairs,
    initialDifficulty = 'normal',
    onComplete,
    onReturnToLearn,
}: MatchingGameProps) {
    const [difficulty, setDifficulty] = useState<MatchingDifficulty>(initialDifficulty);
    const config = DIFFICULTY_CONFIGS[difficulty];

    const [{ deck: initialDeck, activePairs: initialActivePairs }] = useState(() =>
        buildDeck(pairs, config.pairsCount),
    );

    const [cards, setCards] = useState<MatchingCardItem[]>(initialDeck);
    const [activePairs, setActivePairs] = useState<MatchingWordPair[]>(initialActivePairs);
    const [selectedUids, setSelectedUids] = useState<string[]>([]);
    const [matchedPairIds, setMatchedPairIds] = useState<number[]>([]);
    const [mistakePairIds, setMistakePairIds] = useState<Set<number>>(() => new Set());

    const [lives, setLives] = useState<number>(config.maxLives);
    const [timeRemaining, setTimeRemaining] = useState<number>(config.timeSeconds);
    const [score, setScore] = useState<number>(0);
    const [scoreBump, setScoreBump] = useState<boolean>(false);
    const [comboStreak, setComboStreak] = useState<number>(0);
    const [maxComboStreak, setMaxComboStreak] = useState<number>(0);
    const [attempts, setAttempts] = useState<number>(0);
    const [isPaused, setIsPaused] = useState<boolean>(false);
    const [isLocked, setIsLocked] = useState<boolean>(false);
    const [gameStatus, setGameStatus] = useState<'playing' | 'victory' | 'gameover'>('playing');

    const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const totalPairs = activePairs.length;
    const matchedCount = matchedPairIds.length;
    const completionPercent = totalPairs > 0 ? Math.round((matchedCount / totalPairs) * 100) : 0;
    const timePercent = config.timeSeconds > 0 ? Math.round((timeRemaining / config.timeSeconds) * 100) : 0;

    const accuracy = useMemo(() => {
        if (attempts === 0) {
            return 100;
        }
        return Math.round((matchedCount / attempts) * 100);
    }, [attempts, matchedCount]);

    const finalizeGame = useCallback(
        (finalStatus: 'victory' | 'gameover', currentScore: number, currentMistakes: Set<number>, currentTimeRemaining: number, currentLives: number) => {
            setGameStatus(finalStatus);
            setIsLocked(true);

            // Calculate time and life bonuses on victory
            let finalScore = currentScore;
            if (finalStatus === 'victory') {
                const timeBonus = currentTimeRemaining * 5;
                const lifeBonus = currentLives * 50;
                finalScore += timeBonus + lifeBonus;
                setScore(finalScore);
                quizSound.playCorrect();
            } else {
                quizSound.playWrong();
            }

            if (onComplete) {
                const uniqueSentences = new Map<number, boolean>();
                for (const pair of activePairs) {
                    const hadMistake = currentMistakes.has(pair.id);
                    const isMatched = finalStatus === 'victory' || matchedPairIds.includes(pair.id);
                    const isCorrect = isMatched && !hadMistake;

                    if (!uniqueSentences.has(pair.sentence_id)) {
                        uniqueSentences.set(pair.sentence_id, isCorrect);
                    } else if (!isCorrect) {
                        uniqueSentences.set(pair.sentence_id, false);
                    }
                }

                const results: MatchingGameResultPayload[] = Array.from(uniqueSentences.entries()).map(
                    ([sentence_id, is_correct]) => ({
                        sentence_id,
                        is_correct,
                        rating: is_correct ? 'easy' : 'hard',
                    }),
                );

                onComplete({
                    score: finalScore,
                    accuracy: attempts > 0 ? Math.round((activePairs.length / Math.max(attempts, activePairs.length)) * 100) : 100,
                    timeSpent: config.timeSeconds - currentTimeRemaining,
                    isVictory: finalStatus === 'victory',
                    results,
                });
            }
        },
        [activePairs, attempts, config.timeSeconds, matchedPairIds, onComplete],
    );

    // Countdown timer effect
    useEffect(() => {
        if (gameStatus !== 'playing' || isPaused) {
            return;
        }

        const interval = setInterval(() => {
            setTimeRemaining((prev) => {
                if (prev <= 1) {
                    clearInterval(interval);
                    finalizeGame('gameover', score, mistakePairIds, 0, lives);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [gameStatus, isPaused, finalizeGame, score, mistakePairIds, lives]);

    // Cleanup timeout on unmount
    useEffect(() => {
        return () => {
            if (lockTimerRef.current) {
                clearTimeout(lockTimerRef.current);
            }
        };
    }, []);

    const startNewGame = useCallback(
        (targetDifficulty: MatchingDifficulty = difficulty) => {
            if (lockTimerRef.current) {
                clearTimeout(lockTimerRef.current);
            }

            quizSound.playFlip();
            const nextConfig = DIFFICULTY_CONFIGS[targetDifficulty];
            const { deck: newDeck, activePairs: newActivePairs } = buildDeck(pairs, nextConfig.pairsCount);

            setDifficulty(targetDifficulty);
            setCards(newDeck);
            setActivePairs(newActivePairs);
            setSelectedUids([]);
            setMatchedPairIds([]);
            setMistakePairIds(new Set());
            setLives(nextConfig.maxLives);
            setTimeRemaining(nextConfig.timeSeconds);
            setScore(0);
            setComboStreak(0);
            setMaxComboStreak(0);
            setAttempts(0);
            setIsPaused(false);
            setIsLocked(false);
            setGameStatus('playing');
        },
        [difficulty, pairs],
    );

    const handleShuffleRemaining = () => {
        if (gameStatus !== 'playing' || isLocked || isPaused) {
            return;
        }
        quizSound.playFlip();
        setSelectedUids([]);
        setCards((prev) =>
            shuffleArray(
                prev.map((card) =>
                    card.status === 'selected' || card.status === 'wrong'
                        ? { ...card, status: 'idle' }
                        : card,
                ),
            ),
        );
    };

    const handleCardClick = (clickedCard: MatchingCardItem) => {
        if (gameStatus !== 'playing' || isPaused || isLocked) {
            return;
        }

        if (clickedCard.status === 'matched' || clickedCard.status === 'wrong') {
            return;
        }

        // Clicking an already selected card deselects it
        if (selectedUids.includes(clickedCard.uid)) {
            quizSound.playClick();
            setSelectedUids((prev) => prev.filter((uid) => uid !== clickedCard.uid));
            setCards((prev) =>
                prev.map((c) => (c.uid === clickedCard.uid ? { ...c, status: 'idle' } : c)),
            );
            return;
        }

        // Select first card
        if (selectedUids.length === 0) {
            quizSound.playClick();
            setSelectedUids([clickedCard.uid]);
            setCards((prev) =>
                prev.map((c) => (c.uid === clickedCard.uid ? { ...c, status: 'selected' } : c)),
            );
            return;
        }

        // Select second card and evaluate pair
        if (selectedUids.length === 1) {
            const firstUid = selectedUids[0];
            const firstCard = cards.find((c) => c.uid === firstUid);

            if (!firstCard) {
                return;
            }

            const nextSelectedUids = [firstUid, clickedCard.uid];
            setSelectedUids(nextSelectedUids);
            setAttempts((prev) => prev + 1);
            setIsLocked(true);

            // Check if it's a valid match (same pairId, different language side)
            const isMatch =
                firstCard.pairId === clickedCard.pairId &&
                firstCard.language !== clickedCard.language;

            if (isMatch) {
                quizSound.playCorrect();
                const nextCombo = comboStreak + 1;
                const multiplier = 1 + Math.min(nextCombo - 1, 4) * 0.25;
                const earnedPoints = Math.round(config.basePoints * multiplier);
                const nextScore = score + earnedPoints;
                const nextMatchedIds = [...matchedPairIds, clickedCard.pairId];

                setComboStreak(nextCombo);
                setMaxComboStreak((prev) => Math.max(prev, nextCombo));
                setScore(nextScore);
                setScoreBump(true);
                setTimeout(() => setScoreBump(false), 450);

                setMatchedPairIds(nextMatchedIds);
                setCards((prev) =>
                    prev.map((c) =>
                        nextSelectedUids.includes(c.uid) ? { ...c, status: 'matched' } : c,
                    ),
                );
                setSelectedUids([]);
                setIsLocked(false);

                // Check Victory condition
                if (nextMatchedIds.length === totalPairs) {
                    finalizeGame('victory', nextScore, mistakePairIds, timeRemaining, lives);
                }
            } else {
                // Wrong pair match
                quizSound.playWrong();
                const nextLives = Math.max(0, lives - 1);
                const nextMistakes = new Set(mistakePairIds);
                nextMistakes.add(firstCard.pairId);
                nextMistakes.add(clickedCard.pairId);

                setLives(nextLives);
                setComboStreak(0);
                setMistakePairIds(nextMistakes);

                // Highlight both cards as wrong (triggers shake + destructive styles)
                setCards((prev) =>
                    prev.map((c) =>
                        nextSelectedUids.includes(c.uid) ? { ...c, status: 'wrong' } : c,
                    ),
                );

                lockTimerRef.current = setTimeout(() => {
                    if (nextLives <= 0) {
                        finalizeGame('gameover', score, nextMistakes, timeRemaining, 0);
                    } else {
                        setCards((prev) =>
                            prev.map((c) =>
                                nextSelectedUids.includes(c.uid) ? { ...c, status: 'idle' } : c,
                            ),
                        );
                        setSelectedUids([]);
                        setIsLocked(false);
                    }
                }, 650);
            }
        }
    };

    if (!pairs || pairs.length === 0) {
        return (
            <Card className="mx-auto w-full max-w-xl text-center animate-card-enter">
                <CardHeader>
                    <CardTitle>Belum Ada Kosakata Tersedia</CardTitle>
                    <CardDescription>
                        Bagian ini belum memiliki pasangan kata untuk dimainkan dalam mode cocokkan pasangan.
                    </CardDescription>
                </CardHeader>
                {onReturnToLearn && (
                    <CardFooter className="justify-center">
                        <Button onClick={onReturnToLearn}>Kembali Belajar</Button>
                    </CardFooter>
                )}
            </Card>
        );
    }

    return (
        <div className="flex flex-col gap-5">
            {/* Top Game Controls & Difficulty Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pilih tingkat kesulitan">
                    {(Object.keys(DIFFICULTY_CONFIGS) as MatchingDifficulty[]).map((level) => {
                        const lvlConfig = DIFFICULTY_CONFIGS[level];
                        const isActive = difficulty === level;
                        return (
                            <Button
                                key={level}
                                type="button"
                                variant={isActive ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => startNewGame(level)}
                            >
                                {lvlConfig.label}
                            </Button>
                        );
                    })}
                </div>

                <div className="flex items-center gap-2">
                    {gameStatus === 'playing' && (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    quizSound.playClick();
                                    setIsPaused((prev) => !prev);
                                }}
                            >
                                {isPaused ? (
                                    <PlayIcon data-icon="inline-start" />
                                ) : (
                                    <PauseIcon data-icon="inline-start" />
                                )}
                                {isPaused ? 'Lanjutkan' : 'Jeda'}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleShuffleRemaining}
                                disabled={isPaused || isLocked}
                            >
                                <ShuffleIcon data-icon="inline-start" />
                                Acak Posisi
                            </Button>
                        </>
                    )}
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => startNewGame(difficulty)}
                    >
                        <RotateCcwIcon data-icon="inline-start" />
                        Ulangi
                    </Button>
                </div>
            </div>

            {/* Game Status HUD Card */}
            <Card size="sm">
                <CardContent className="flex flex-col gap-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {/* Lives / Nyawa */}
                        <div className="flex flex-col gap-1 rounded-lg border bg-muted/30 p-2.5">
                            <span className="text-xs font-medium text-muted-foreground">Nyawa</span>
                            <div className="flex items-center gap-1" aria-label={`${lives} dari ${config.maxLives} nyawa tersisa`}>
                                {Array.from({ length: config.maxLives }).map((_, idx) => {
                                    const isAlive = idx < lives;
                                    return (
                                        <HeartIcon
                                            key={idx}
                                            className={cn(
                                                'size-4 transition-all duration-300',
                                                isAlive
                                                    ? 'fill-destructive text-destructive scale-100'
                                                    : 'text-muted-foreground/30 scale-75',
                                            )}
                                            aria-hidden="true"
                                        />
                                    );
                                })}
                            </div>
                        </div>

                        {/* Remaining Time / Sisa Waktu */}
                        <div className="flex flex-col gap-1 rounded-lg border bg-muted/30 p-2.5">
                            <span className="text-xs font-medium text-muted-foreground">Sisa Waktu</span>
                            <div className="flex items-center gap-1.5">
                                <TimerIcon
                                    className={cn(
                                        'size-4 transition-colors',
                                        timeRemaining <= 15 ? 'text-destructive animate-pulse' : 'text-foreground',
                                    )}
                                    aria-hidden="true"
                                />
                                <span
                                    className={cn(
                                        'font-heading text-base font-semibold tabular-nums',
                                        timeRemaining <= 15 && 'text-destructive',
                                    )}
                                >
                                    {formatTime(timeRemaining)}
                                </span>
                            </div>
                        </div>

                        {/* Combo Streak */}
                        <div className="flex flex-col gap-1 rounded-lg border bg-muted/30 p-2.5">
                            <span className="text-xs font-medium text-muted-foreground">Combo Beruntun</span>
                            <div className="flex items-center gap-1.5">
                                <FlameIcon
                                    className={cn(
                                        'size-4 transition-transform',
                                        comboStreak > 0 ? 'text-primary scale-110' : 'text-muted-foreground',
                                    )}
                                    aria-hidden="true"
                                />
                                <span className="font-heading text-base font-semibold tabular-nums">
                                    {comboStreak}x
                                </span>
                                {comboStreak >= 2 && (
                                    <Badge variant="secondary">
                                        +{(Math.min(comboStreak - 1, 4) * 25)}% Poin
                                    </Badge>
                                )}
                            </div>
                        </div>

                        {/* Current Score */}
                        <div className="flex flex-col gap-1 rounded-lg border bg-muted/30 p-2.5">
                            <span className="text-xs font-medium text-muted-foreground">Skor</span>
                            <div className="flex items-center gap-1.5">
                                <TrophyIcon className="size-4 text-primary" aria-hidden="true" />
                                <span
                                    className={cn(
                                        'font-heading text-base font-semibold tabular-nums transition-transform duration-300',
                                        scoreBump && 'animate-score-bump',
                                    )}
                                >
                                    {score} pts
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Progress Bars: Completion & Time */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-muted-foreground">
                                    Progres Pasangan Cocok
                                </span>
                                <span className="font-semibold tabular-nums">
                                    {matchedCount} / {totalPairs} ({completionPercent}%)
                                </span>
                            </div>
                            <Progress value={completionPercent} aria-label="Progres penyelesaian pasangan kata" />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-muted-foreground">
                                    Waktu Tersisa
                                </span>
                                <span className="font-semibold tabular-nums">
                                    {timeRemaining} detik
                                </span>
                            </div>
                            <Progress value={timePercent} aria-label="Sisa waktu permainan" />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Main Game Board or Summary Screen */}
            {gameStatus !== 'playing' ? (
                <Card className="animate-card-enter">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <Badge variant={gameStatus === 'victory' ? 'default' : 'destructive'}>
                                {gameStatus === 'victory' ? 'Permainan Selesai!' : 'Game Over'}
                            </Badge>
                            <Badge variant="outline">{config.label}</Badge>
                        </div>
                        <CardTitle className="text-xl">
                            {gameStatus === 'victory'
                                ? ' ¡Excelente! Semua Pasangan Kata Berhasil Dicocokkan!'
                                : 'Jangan Menyerah! Mari Coba Lagi'}
                        </CardTitle>
                        <CardDescription>
                            {gameStatus === 'victory'
                                ? 'Kamu berhasil mencocokkan seluruh kosakata bahasa Spanyol dan bahasa Indonesia dengan tepat.'
                                : timeRemaining <= 0
                                  ? 'Waktu permainan telah habis sebelum semua kartu berhasil dicocokkan.'
                                  : 'Nyawa kamu habis karena terlalu banyak kesalahan pasangan.'}
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="flex flex-col gap-5">
                        {/* Summary Metrics Grid */}
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <div className="flex flex-col gap-1 rounded-xl border bg-muted/40 p-3 text-center">
                                <span className="text-xs text-muted-foreground">Skor Akhir</span>
                                <span className="font-heading text-xl font-bold tabular-nums text-foreground">
                                    {score}
                                </span>
                            </div>
                            <div className="flex flex-col gap-1 rounded-xl border bg-muted/40 p-3 text-center">
                                <span className="text-xs text-muted-foreground">Akurasi</span>
                                <span className="font-heading text-xl font-bold tabular-nums text-foreground">
                                    {accuracy}%
                                </span>
                            </div>
                            <div className="flex flex-col gap-1 rounded-xl border bg-muted/40 p-3 text-center">
                                <span className="text-xs text-muted-foreground">Combo Tertinggi</span>
                                <span className="font-heading text-xl font-bold tabular-nums text-foreground">
                                    {maxComboStreak}x
                                </span>
                            </div>
                            <div className="flex flex-col gap-1 rounded-xl border bg-muted/40 p-3 text-center">
                                <span className="text-xs text-muted-foreground">Waktu Terpakai</span>
                                <span className="font-heading text-xl font-bold tabular-nums text-foreground">
                                    {config.timeSeconds - timeRemaining}d
                                </span>
                            </div>
                        </div>

                        <Separator />

                        {/* Vocabulary Review List */}
                        <div className="flex flex-col gap-2.5">
                            <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                Ringkasan Kosakata Ronde Ini ({activePairs.length} Pasangan)
                            </h3>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {activePairs.map((pair) => {
                                    const wasMatched = matchedPairIds.includes(pair.id);
                                    return (
                                        <div
                                            key={pair.id}
                                            className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs"
                                        >
                                            <div className="flex min-w-0 flex-col gap-0.5">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="font-semibold text-foreground">
                                                        {pair.spanish}
                                                    </span>
                                                    <span className="text-muted-foreground">→</span>
                                                    <span className="text-muted-foreground">
                                                        {pair.indonesian}
                                                    </span>
                                                </div>
                                                {pair.grammar_notes && (
                                                    <span className="truncate text-[11px] text-muted-foreground/80">
                                                        {pair.grammar_notes}
                                                    </span>
                                                )}
                                            </div>
                                            <Badge variant={wasMatched ? 'secondary' : 'outline'}>
                                                {wasMatched ? 'Cocok' : 'Belum'}
                                            </Badge>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </CardContent>

                    <CardFooter className="flex flex-wrap items-center justify-between gap-3">
                        {onReturnToLearn ? (
                            <Button variant="outline" onClick={onReturnToLearn}>
                                Kembali ke Materi
                            </Button>
                        ) : (
                            <div />
                        )}
                        <Button onClick={() => startNewGame(difficulty)}>
                            <RotateCcwIcon data-icon="inline-start" />
                            Main Lagi (Acak Kartu Baru)
                        </Button>
                    </CardFooter>
                </Card>
            ) : isPaused ? (
                <Card className="animate-card-enter text-center">
                    <CardHeader>
                        <CardTitle>Permainan Dijeda</CardTitle>
                        <CardDescription>
                            Kartu disembunyikan sementara agar waktu istirahat tetap adil.
                        </CardDescription>
                    </CardHeader>
                    <CardFooter className="justify-center">
                        <Button
                            onClick={() => {
                                quizSound.playClick();
                                setIsPaused(false);
                            }}
                        >
                            <PlayIcon data-icon="inline-start" />
                            Lanjutkan Permainan
                        </Button>
                    </CardFooter>
                </Card>
            ) : (
                <div className="flex flex-col gap-3">
                    {/* Instruction Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                            <HelpCircleIcon className="size-3.5" aria-hidden="true" />
                            Klik satu kartu bahasa Spanyol (<strong className="text-foreground">ES</strong>) dan satu kartu arti bahasa Indonesia (<strong className="text-foreground">ID</strong>) yang cocok.
                        </span>
                        <span className="flex items-center gap-1">
                            <SparklesIcon className="size-3.5" aria-hidden="true" />
                            Akurasi saat ini: <strong className="text-foreground tabular-nums">{accuracy}%</strong>
                        </span>
                    </div>

                    {/* Cards Grid */}
                    <div
                        className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
                        role="region"
                        aria-label="Papan kartu cocokkan pasangan"
                    >
                        {cards.map((card) => {
                            const isSelected = card.status === 'selected';
                            const isMatched = card.status === 'matched';
                            const isWrong = card.status === 'wrong';

                            return (
                                <button
                                    key={card.uid}
                                    type="button"
                                    disabled={isMatched}
                                    aria-pressed={isSelected}
                                    aria-label={`Kartu ${card.language === 'es' ? 'Spanyol' : 'Indonesia'}: ${card.text}`}
                                    onClick={() => handleCardClick(card)}
                                    className={cn(
                                        'group relative flex min-h-28 flex-col justify-between rounded-xl border p-3.5 text-left transition-all duration-200 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50',
                                        // Idle state
                                        card.status === 'idle' &&
                                            'cursor-pointer border-border bg-card text-card-foreground shadow-2xs hover:-translate-y-0.5 hover:border-foreground/30 hover:bg-accent/50 active:scale-[0.98]',
                                        // Selected state
                                        isSelected &&
                                            'cursor-pointer border-primary bg-primary/10 text-foreground ring-2 ring-primary scale-[1.02] shadow-sm',
                                        // Correct / Matched state (green visual feedback & faded out)
                                        isMatched &&
                                            'pointer-events-none border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 opacity-50 scale-95 animate-pop',
                                        // Wrong pair state (red visual feedback + shake animation)
                                        isWrong &&
                                            'border-destructive bg-destructive/15 text-destructive ring-2 ring-destructive animate-shake',
                                    )}
                                >
                                    {/* Top Row: Language Badge & Status Icon */}
                                    <div className="flex w-full items-center justify-between gap-1.5">
                                        <Badge
                                            variant={
                                                isSelected
                                                    ? 'default'
                                                    : isWrong
                                                      ? 'destructive'
                                                      : card.language === 'es'
                                                        ? 'secondary'
                                                        : 'outline'
                                            }
                                        >
                                            {card.language === 'es' ? 'ES • Español' : 'ID • Arti'}
                                        </Badge>

                                        {isMatched && (
                                            <CheckCircle2Icon
                                                className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                                aria-label="Cocok"
                                            />
                                        )}
                                        {isWrong && (
                                            <XCircleIcon
                                                className="size-4 shrink-0 text-destructive"
                                                aria-label="Salah pasang"
                                            />
                                        )}
                                    </div>

                                    {/* Center Word Text */}
                                    <div className="my-2 flex flex-1 items-center justify-center text-center">
                                        <span
                                            className={cn(
                                                'font-heading text-sm font-semibold leading-snug wrap-break-word sm:text-base',
                                                isMatched && 'line-through',
                                            )}
                                        >
                                            {card.text}
                                        </span>
                                    </div>

                                    {/* Bottom Row: Part of Speech Hint */}
                                    <div className="flex w-full items-center justify-between text-[11px] text-muted-foreground">
                                        {card.partOfSpeech ? (
                                            <span className="truncate italic">{card.partOfSpeech}</span>
                                        ) : (
                                            <span />
                                        )}
                                        <span className="text-[10px] opacity-70">
                                            {isMatched
                                                ? 'Selesai'
                                                : isSelected
                                                  ? 'Dipilih'
                                                  : isWrong
                                                    ? 'Coba lagi'
                                                    : 'Klik'}
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

