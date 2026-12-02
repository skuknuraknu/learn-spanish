import { Head, router } from '@inertiajs/react';
import {
    CheckCircle2Icon,
    FlameIcon,
    GaugeIcon,
    HelpCircleIcon,
    KeyboardIcon,
    MapPinIcon,
    MessageSquareTextIcon,
    RotateCcwIcon,
    Share2Icon,
    SparklesIcon,
    TrophyIcon,
    UserIcon,
    Volume2Icon,
    XCircleIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';

import { speak } from '@/components/learning/sentence-card';
import { SpeakingPractice } from '@/components/learning/speaking-practice';
import { normalizeSpanishAnswer, stripSpanishAccents } from '@/components/quiz/typing-quiz';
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
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import AppLayout from '@/layouts/app-layout';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';

export interface RoleplayOption {
    id: string;
    spanish: string;
    translation: string;
    quality: 'optimal' | 'acceptable' | 'trap';
    points: number;
    npcReply: string;
    feedback: string;
}

export interface RoleplayTurn {
    id: number;
    npcSpanish: string;
    npcTranslation: string;
    promptHint: string;
    expectedKeywords: string[];
    sampleAnswer: string;
    options: RoleplayOption[];
}

export interface RoleplayScenario {
    id: string;
    title: string;
    subtitle: string;
    difficulty: string;
    location: string;
    npcName: string;
    npcRole: string;
    culturalNote: string;
    turns: RoleplayTurn[];
}

export interface RoleplayPageProps {
    scenarios: RoleplayScenario[];
}

interface DialogueMessage {
    speaker: 'npc' | 'user' | 'tutor';
    spanish: string;
    translation?: string;
    quality?: 'optimal' | 'acceptable' | 'trap';
}

const ACCENT_CHARS = ['á', 'é', 'í', 'ó', 'ú', 'ñ', '¿', '¡'] as const;

export default function RoleplayPage({ scenarios }: RoleplayPageProps) {
    const [selectedScenarioIdx, setSelectedScenarioIdx] = useState(0);
    const [turnIdx, setTurnIdx] = useState(0);
    const [responseMode, setResponseMode] = useState<'branching' | 'free'>('branching');
    const [freeInput, setFreeInput] = useState('');
    const [showNpcTranslation, setShowNpcTranslation] = useState(false);

    const [selectedOption, setSelectedOption] = useState<RoleplayOption | null>(null);
    const [freeEvaluation, setFreeEvaluation] = useState<{
        quality: 'optimal' | 'acceptable' | 'trap';
        points: number;
        npcReply: string;
        feedback: string;
        userSpanish: string;
    } | null>(null);

    const [history, setHistory] = useState<DialogueMessage[]>([]);
    const [score, setScore] = useState(0);
    const [optimalCount, setOptimalCount] = useState(0);
    const [isFinished, setIsFinished] = useState(false);
    const [copiedChallenge, setCopiedChallenge] = useState(false);

    const scenario = scenarios[selectedScenarioIdx] ?? scenarios[0];
    const currentTurn = scenario?.turns[turnIdx];
    const totalTurns = scenario?.turns.length ?? 0;
    const progressPercent = totalTurns > 0 ? Math.round(((turnIdx + 1) / totalTurns) * 100) : 0;

    const hasAnsweredTurn = selectedOption !== null || freeEvaluation !== null;

    const handleSelectScenario = (idx: number) => {
        quizSound.playClick();
        setSelectedScenarioIdx(idx);
        setTurnIdx(0);
        setSelectedOption(null);
        setFreeEvaluation(null);
        setFreeInput('');
        setHistory([]);
        setScore(0);
        setOptimalCount(0);
        setIsFinished(false);
        setShowNpcTranslation(false);
    };

    const handleSelectBranchOption = (opt: RoleplayOption) => {
        if (hasAnsweredTurn || !currentTurn) {
            return;
        }

        if (opt.quality === 'trap') {
            quizSound.playWrong();
        } else {
            quizSound.playCorrect();
        }

        setSelectedOption(opt);
        setScore((prev) => prev + opt.points);
        if (opt.quality === 'optimal') {
            setOptimalCount((prev) => prev + 1);
        }

        speak(opt.spanish, { rate: 0.9 });

        setHistory((prev) => [
            ...prev,
            {
                speaker: 'npc',
                spanish: currentTurn.npcSpanish,
                translation: currentTurn.npcTranslation,
            },
            {
                speaker: 'user',
                spanish: opt.spanish,
                translation: opt.translation,
                quality: opt.quality,
            },
            {
                speaker: 'tutor',
                spanish: opt.feedback,
            },
        ]);
    };

    const handleFreeSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (hasAnsweredTurn || !currentTurn || !freeInput.trim()) {
            return;
        }

        const normalized = stripSpanishAccents(normalizeSpanishAnswer(freeInput));
        const matchedKeywords = currentTurn.expectedKeywords.filter((kw) =>
            normalized.includes(stripSpanishAccents(kw.toLowerCase())),
        );

        const ratio =
            currentTurn.expectedKeywords.length > 0
                ? matchedKeywords.length / currentTurn.expectedKeywords.length
                : 1;

        const bestBranch =
            currentTurn.options.find((o) => o.quality === 'optimal') ?? currentTurn.options[0];

        let quality: 'optimal' | 'acceptable' | 'trap' = 'trap';
        let points = 10;
        let feedback = `Contoh ungkapan yang disarankan: "${currentTurn.sampleAnswer}".`;

        if (ratio >= 0.6) {
            quality = 'optimal';
            points = 30;
            feedback = `¡Excelente! Balasan bebasmu mencakup kata kunci penting (${matchedKeywords.join(', ')}). Contoh alternatif natural: "${currentTurn.sampleAnswer}".`;
            quizSound.playCorrect();
            setOptimalCount((prev) => prev + 1);
        } else if (ratio >= 0.25) {
            quality = 'acceptable';
            points = 20;
            feedback = `¡Bien! Pesanmu dapat dipahami (${matchedKeywords.join(', ')}). Agar lebih lengkap dan alami, kamu bisa mengatakan: "${currentTurn.sampleAnswer}".`;
            quizSound.playCorrect();
        } else {
            quizSound.playWrong();
        }

        setScore((prev) => prev + points);
        setFreeEvaluation({
            quality,
            points,
            npcReply: bestBranch.npcReply,
            feedback,
            userSpanish: freeInput.trim(),
        });

        setHistory((prev) => [
            ...prev,
            {
                speaker: 'npc',
                spanish: currentTurn.npcSpanish,
                translation: currentTurn.npcTranslation,
            },
            {
                speaker: 'user',
                spanish: freeInput.trim(),
                quality,
            },
            {
                speaker: 'tutor',
                spanish: feedback,
            },
        ]);
    };

    const handleNextTurn = () => {
        quizSound.playClick();
        if (turnIdx < totalTurns - 1) {
            const nextTurn = scenario.turns[turnIdx + 1];
            setTurnIdx((prev) => prev + 1);
            setSelectedOption(null);
            setFreeEvaluation(null);
            setFreeInput('');
            setShowNpcTranslation(false);
            if (nextTurn) {
                speak(nextTurn.npcSpanish, { rate: 0.9 });
            }
        } else {
            setIsFinished(true);
            const accuracy = totalTurns > 0 ? Math.round((optimalCount / totalTurns) * 100) : 100;
            router.post(
                '/roleplay/finish',
                {
                    scenario_id: scenario.id,
                    score,
                    turns_count: totalTurns,
                    optimal_count: optimalCount,
                    accuracy,
                },
                {
                    preserveScroll: true,
                    preserveState: true,
                },
            );
        }
    };

    const handleShareChallenge = () => {
        if (typeof window === 'undefined') return;
        const url = `${window.location.origin}/roleplay?scenario=${scenario.id}&challenge_score=${score}`;
        navigator.clipboard?.writeText(url);
        setCopiedChallenge(true);
        setTimeout(() => setCopiedChallenge(false), 2500);
    };

    const activeFeedback = selectedOption ?? freeEvaluation;

    return (
        <>
            <Head title="Roleplay Situasional - Percakapan Bahasa Spanyol" />
            <AppLayout
                title="Simulasi Percakapan (Situational Roleplay)"
                description="Berlatih dialog interaktif bercabang di situasi dunia nyata (Restoran, Hotel, Perkenalan) dengan umpan balik tata bahasa."
            >
                {/* Scenario Selector Pills */}
                <div className="flex flex-wrap items-center gap-2">
                    {scenarios.map((sc, idx) => {
                        const isSelected = idx === selectedScenarioIdx;
                        return (
                            <Button
                                key={sc.id}
                                type="button"
                                size="sm"
                                variant={isSelected ? 'default' : 'outline'}
                                onClick={() => handleSelectScenario(idx)}
                                className="gap-1.5"
                            >
                                <MessageSquareTextIcon className="size-3.5" aria-hidden="true" />
                                <span>{sc.title}</span>
                            </Button>
                        );
                    })}
                </div>

                {scenario && (
                    <div className="flex flex-col gap-5">
                        {/* Scenario Context Header Card */}
                        <Card size="sm" className="bg-primary/5">
                            <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex flex-col gap-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge variant="secondary" className="capitalize">
                                            {scenario.difficulty}
                                        </Badge>
                                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                            <MapPinIcon className="size-3.5 text-primary" aria-hidden="true" />
                                            {scenario.location}
                                        </span>
                                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                            <UserIcon className="size-3.5 text-primary" aria-hidden="true" />
                                            {scenario.npcName} ({scenario.npcRole})
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        <strong>Catatan Budaya:</strong> {scenario.culturalNote}
                                    </p>
                                </div>
                                <Badge variant="outline" className="w-fit shrink-0 gap-1 tabular-nums">
                                    <TrophyIcon className="size-3.5 text-primary" aria-hidden="true" />
                                    {score} XP
                                </Badge>
                            </CardContent>
                        </Card>

                        {isFinished ? (
                            <Card className="mx-auto w-full max-w-2xl animate-card-enter">
                                <CardHeader className="text-center">
                                    <div className="mx-auto mb-2 flex size-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
                                        <TrophyIcon className="size-7" aria-hidden="true" />
                                    </div>
                                    <CardTitle className="text-2xl">
                                        ¡Conversación Completada! Skenario Selesai
                                    </CardTitle>
                                    <CardDescription>
                                        Kamu telah menyelesaikan simulasi percakapan bersama {scenario.npcName} di {scenario.location}.
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="flex flex-col gap-4">
                                    <div className="grid grid-cols-3 gap-3 text-center">
                                        <div className="flex flex-col rounded-xl border bg-muted/40 p-3">
                                            <span className="text-xs text-muted-foreground">Total XP</span>
                                            <span className="font-heading text-xl font-bold tabular-nums">
                                                +{score} XP
                                            </span>
                                        </div>
                                        <div className="flex flex-col rounded-xl border bg-muted/40 p-3">
                                            <span className="text-xs text-muted-foreground">Respons Optimal</span>
                                            <span className="font-heading text-xl font-bold tabular-nums">
                                                {optimalCount}/{totalTurns}
                                            </span>
                                        </div>
                                        <div className="flex flex-col rounded-xl border bg-muted/40 p-3">
                                            <span className="text-xs text-muted-foreground">Giliran Dialog</span>
                                            <span className="font-heading text-xl font-bold tabular-nums">
                                                {totalTurns}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Full Transcript Recap */}
                                    <div className="flex flex-col gap-2 rounded-xl border bg-muted/20 p-4">
                                        <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                            Transkrip Percakapanmu
                                        </span>
                                        <div className="flex flex-col gap-2.5">
                                            {history.map((msg, i) => (
                                                <div
                                                    key={i}
                                                    className={cn(
                                                        'rounded-lg p-2.5 text-xs',
                                                        msg.speaker === 'npc' && 'border bg-card',
                                                        msg.speaker === 'user' &&
                                                            'ml-6 border border-primary/30 bg-primary/10 font-medium',
                                                        msg.speaker === 'tutor' &&
                                                            'ml-6 bg-muted/60 text-muted-foreground italic',
                                                    )}
                                                >
                                                    <span className="font-semibold">
                                                        {msg.speaker === 'npc'
                                                            ? `${scenario.npcName}: `
                                                            : msg.speaker === 'user'
                                                              ? 'Kamu: '
                                                              : 'Catatan Tutor: '}
                                                    </span>
                                                    <span lang={msg.speaker !== 'tutor' ? 'es' : undefined}>
                                                        {msg.spanish}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </CardContent>

                                <CardFooter className="flex flex-wrap justify-between gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleShareChallenge}
                                    >
                                        <Share2Icon data-icon="inline-start" />
                                        {copiedChallenge
                                            ? 'Link Tantangan Disalin!'
                                            : 'Tantang Teman di Skenario Ini'}
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={() => handleSelectScenario(selectedScenarioIdx)}
                                    >
                                        <RotateCcwIcon data-icon="inline-start" />
                                        Mainkan Ulang Skenario
                                    </Button>
                                </CardFooter>
                            </Card>
                        ) : currentTurn ? (
                            <>
                                {/* Progress & Mode Switcher */}
                                <div className="flex flex-col gap-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <span className="font-semibold text-foreground">
                                            Dialog {turnIdx + 1} dari {totalTurns}
                                        </span>
                                        <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1">
                                            <button
                                                type="button"
                                                onClick={() => setResponseMode('branching')}
                                                className={cn(
                                                    'cursor-pointer rounded px-2.5 py-1 font-medium transition-colors',
                                                    responseMode === 'branching'
                                                        ? 'bg-background text-foreground shadow-xs'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                Pilihan Respons Bercabang
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setResponseMode('free')}
                                                className={cn(
                                                    'flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors',
                                                    responseMode === 'free'
                                                        ? 'bg-background text-primary shadow-xs'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                <KeyboardIcon className="size-3" />
                                                Ketik Balasan Sendiri
                                            </button>
                                        </div>
                                    </div>
                                    <Progress value={progressPercent} aria-label="Progres dialog roleplay" />
                                </div>

                                <Card key={`${scenario.id}-${currentTurn.id}`} className="animate-slide-next">
                                    <CardHeader>
                                        {/* NPC Speech Bubble */}
                                        <div className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="default">{scenario.npcName}</Badge>
                                                    <span className="text-xs text-muted-foreground">
                                                        {scenario.npcRole}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="xs"
                                                        onClick={() =>
                                                            speak(currentTurn.npcSpanish, { rate: 0.65 })
                                                        }
                                                    >
                                                        <GaugeIcon data-icon="inline-start" />
                                                        Lambat
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="xs"
                                                        onClick={() =>
                                                            speak(currentTurn.npcSpanish, { rate: 0.9 })
                                                        }
                                                    >
                                                        <Volume2Icon data-icon="inline-start" />
                                                        Dengarkan
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="xs"
                                                        onClick={() =>
                                                            setShowNpcTranslation((prev) => !prev)
                                                        }
                                                    >
                                                        {showNpcTranslation
                                                            ? 'Sembunyikan Arti'
                                                            : 'Terjemahan'}
                                                    </Button>
                                                </div>
                                            </div>

                                            <p
                                                lang="es"
                                                className="font-heading text-lg leading-snug font-semibold sm:text-xl"
                                            >
                                                &ldquo;{currentTurn.npcSpanish}&rdquo;
                                            </p>

                                            {(showNpcTranslation || hasAnsweredTurn) && (
                                                <p className="text-xs text-muted-foreground italic">
                                                    &ldquo;{currentTurn.npcTranslation}&rdquo;
                                                </p>
                                            )}
                                        </div>

                                        {/* User Mission Prompt */}
                                        <div className="mt-2 flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs">
                                            <SparklesIcon className="size-4 shrink-0 text-primary" />
                                            <span>
                                                <strong>Misi Balasanmu:</strong> {currentTurn.promptHint}
                                            </span>
                                        </div>
                                    </CardHeader>

                                    <CardContent className="flex flex-col gap-4">
                                        {responseMode === 'branching' ? (
                                            <div className="flex flex-col gap-2.5">
                                                {currentTurn.options.map((opt) => {
                                                    const isChosen = selectedOption?.id === opt.id;
                                                    return (
                                                        <button
                                                            key={opt.id}
                                                            type="button"
                                                            disabled={hasAnsweredTurn}
                                                            onClick={() => handleSelectBranchOption(opt)}
                                                            className={cn(
                                                                'flex flex-col items-start gap-1 rounded-xl border p-4 text-left transition-all',
                                                                !hasAnsweredTurn &&
                                                                    'cursor-pointer hover:border-primary/50 hover:bg-muted/40',
                                                                hasAnsweredTurn &&
                                                                    opt.quality === 'optimal' &&
                                                                    'border-emerald-500 bg-emerald-500/10',
                                                                hasAnsweredTurn &&
                                                                    isChosen &&
                                                                    opt.quality === 'acceptable' &&
                                                                    'border-amber-500 bg-amber-500/10',
                                                                hasAnsweredTurn &&
                                                                    isChosen &&
                                                                    opt.quality === 'trap' &&
                                                                    'border-destructive bg-destructive/10',
                                                                hasAnsweredTurn &&
                                                                    !isChosen &&
                                                                    opt.quality !== 'optimal' &&
                                                                    'opacity-50',
                                                            )}
                                                        >
                                                            <div className="flex w-full items-center justify-between gap-2">
                                                                <span
                                                                    lang="es"
                                                                    className="font-heading text-base font-semibold text-foreground"
                                                                >
                                                                    &ldquo;{opt.spanish}&rdquo;
                                                                </span>
                                                                {hasAnsweredTurn && (
                                                                    <Badge
                                                                        variant={
                                                                            opt.quality === 'optimal'
                                                                                ? 'default'
                                                                                : opt.quality === 'acceptable'
                                                                                  ? 'secondary'
                                                                                  : 'destructive'
                                                                        }
                                                                    >
                                                                        {opt.quality === 'optimal'
                                                                            ? 'Respons Terbaik (+25 XP)'
                                                                            : opt.quality === 'acceptable'
                                                                              ? 'Cukup Baik'
                                                                              : 'Jebakan Grammar'}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {hasAnsweredTurn && (
                                                                <span className="text-xs text-muted-foreground">
                                                                    {opt.translation}
                                                                </span>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <form onSubmit={handleFreeSubmit} className="flex flex-col gap-3">
                                                <Input
                                                    type="text"
                                                    value={freeInput}
                                                    disabled={hasAnsweredTurn}
                                                    onChange={(e) => setFreeInput(e.target.value)}
                                                    placeholder="Ketik balasan bahasa Spanyolmu di sini..."
                                                    className="h-11 font-heading text-base"
                                                />
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-1">
                                                        {ACCENT_CHARS.map((ch) => (
                                                            <Button
                                                                key={ch}
                                                                type="button"
                                                                variant="outline"
                                                                size="xs"
                                                                disabled={hasAnsweredTurn}
                                                                onClick={() =>
                                                                    setFreeInput((prev) => prev + ch)
                                                                }
                                                                className="font-mono"
                                                            >
                                                                {ch}
                                                            </Button>
                                                        ))}
                                                    </div>
                                                    {!hasAnsweredTurn && (
                                                        <Button
                                                            type="submit"
                                                            disabled={!freeInput.trim()}
                                                        >
                                                            Kirim Balasan
                                                        </Button>
                                                    )}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    Kata kunci yang disarankan:{' '}
                                                    {currentTurn.expectedKeywords.map((kw) => (
                                                        <Badge
                                                            key={kw}
                                                            variant="outline"
                                                            className="mr-1 font-mono text-[11px]"
                                                        >
                                                            {kw}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            </form>
                                        )}

                                        {/* Speaking practice for the optimal response */}
                                        <SpeakingPractice sentence={currentTurn.sampleAnswer} />

                                        {/* NPC Reaction & Tutor Grammar Feedback */}
                                        {activeFeedback && (
                                            <div className="flex flex-col gap-3 pt-1">
                                                <div className="rounded-xl border bg-card p-3.5 text-sm">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-semibold text-primary">
                                                            Balasan {scenario.npcName}:
                                                        </span>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="xs"
                                                            onClick={() =>
                                                                speak(activeFeedback.npcReply)
                                                            }
                                                        >
                                                            <Volume2Icon data-icon="inline-start" />
                                                            Dengarkan
                                                        </Button>
                                                    </div>
                                                    <p
                                                        lang="es"
                                                        className="mt-1 font-heading font-semibold"
                                                    >
                                                        &ldquo;{activeFeedback.npcReply}&rdquo;
                                                    </p>
                                                </div>

                                                <Alert
                                                    variant={
                                                        activeFeedback.quality === 'trap'
                                                            ? 'destructive'
                                                            : 'default'
                                                    }
                                                    className={cn(
                                                        activeFeedback.quality === 'optimal' &&
                                                            'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
                                                    )}
                                                >
                                                    {activeFeedback.quality === 'trap' ? (
                                                        <XCircleIcon aria-hidden="true" />
                                                    ) : (
                                                        <CheckCircle2Icon aria-hidden="true" />
                                                    )}
                                                    <AlertTitle>
                                                        {activeFeedback.quality === 'optimal'
                                                            ? `¡Perfecto! Respons Sangat Natural (+${activeFeedback.points} XP)`
                                                            : activeFeedback.quality === 'acceptable'
                                                              ? `¡Bien! Respons Dapat Dipahami (+${activeFeedback.points} XP)`
                                                              : `Catatan Koreksi Grammar (+${activeFeedback.points} XP)`}
                                                    </AlertTitle>
                                                    <AlertDescription className="pt-1 text-xs">
                                                        <span className="flex items-start gap-1.5">
                                                            <HelpCircleIcon className="mt-0.5 size-3.5 shrink-0" />
                                                            <span>{activeFeedback.feedback}</span>
                                                        </span>
                                                    </AlertDescription>
                                                </Alert>
                                            </div>
                                        )}
                                    </CardContent>

                                    {hasAnsweredTurn && (
                                        <CardFooter className="justify-end">
                                            <Button type="button" size="lg" onClick={handleNextTurn}>
                                                {turnIdx === totalTurns - 1
                                                    ? 'Selesaikan Percakapan'
                                                    : 'Lanjut ke Giliran Berikutnya'}
                                            </Button>
                                        </CardFooter>
                                    )}
                                </Card>
                            </>
                        ) : null}
                    </div>
                )}
            </AppLayout>
        </>
    );
}
