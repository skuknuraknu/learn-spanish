import { Head, router } from '@inertiajs/react';
import {
    BookOpenIcon,
    CheckCircle2Icon,
    FlameIcon,
    HelpCircleIcon,
    KeyboardIcon,
    RotateCcwIcon,
    SearchIcon,
    SparklesIcon,
    TrophyIcon,
    Volume2Icon,
    XCircleIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import { speak } from '@/components/learning/sentence-card';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/app-layout';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';

export type TenseKey = 'presente' | 'preterito' | 'imperfecto' | 'subjuntivo';

export interface VerbCatalogEntry {
    infinitive: string;
    translation: string;
    type: string;
    tip: string;
    example: string;
    tenses: Record<TenseKey, string[]>;
}

export interface ConjugationDrillItem {
    id: number;
    infinitive: string;
    translation: string;
    type: string;
    tense: TenseKey;
    tenseLabel: string;
    pronoun: string;
    correctAnswer: string;
    options: string[];
    tip: string;
    example: string;
}

export interface ConjugationPageProps {
    verbs: VerbCatalogEntry[];
    pronouns: string[];
    tenseLabels: Record<TenseKey, string>;
    drills: ConjugationDrillItem[];
}

const ACCENT_CHARS = ['á', 'é', 'í', 'ó', 'ú', 'ñ'] as const;

export default function ConjugationPage({
    verbs,
    pronouns,
    tenseLabels,
    drills,
}: ConjugationPageProps) {
    const [activeTab, setActiveTab] = useState<'table' | 'drill'>('table');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedVerbIndex, setSelectedVerbIndex] = useState(0);
    const [selectedTense, setSelectedTense] = useState<TenseKey | 'all'>('all');

    // Drill state
    const [drillMode, setDrillMode] = useState<'choice' | 'typing'>('choice');
    const [drillIndex, setDrillIndex] = useState(0);
    const [selectedOption, setSelectedOption] = useState<string | null>(null);
    const [typedAnswer, setTypedAnswer] = useState('');
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [isCorrect, setIsCorrect] = useState(false);
    const [accentHint, setAccentHint] = useState<string | null>(null);
    const [score, setScore] = useState(0);
    const [combo, setCombo] = useState(0);
    const [correctCount, setCorrectCount] = useState(0);
    const [isDrillFinished, setIsDrillFinished] = useState(false);

    const filteredVerbs = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) {
            return verbs;
        }
        return verbs.filter(
            (v) =>
                v.infinitive.toLowerCase().includes(q) ||
                v.translation.toLowerCase().includes(q) ||
                v.type.toLowerCase().includes(q),
        );
    }, [verbs, searchQuery]);

    const activeVerb = filteredVerbs[selectedVerbIndex] ?? filteredVerbs[0] ?? verbs[0];
    const currentDrill = drills[drillIndex];
    const totalDrills = drills.length;
    const drillProgress = totalDrills > 0 ? Math.round(((drillIndex + 1) / totalDrills) * 100) : 0;

    const evaluateDrillAnswer = (userValue: string) => {
        if (isSubmitted || !currentDrill) {
            return;
        }

        const normUser = normalizeSpanishAnswer(userValue);
        const normTarget = normalizeSpanishAnswer(currentDrill.correctAnswer);
        const exact = normUser === normTarget;
        const accentOnly =
            !exact && stripSpanishAccents(normUser) === stripSpanishAccents(normTarget);

        const matched = exact || accentOnly;
        setIsCorrect(matched);
        setIsSubmitted(true);
        setAccentHint(
            accentOnly
                ? `Perhatikan tanda aksen! Bentuk yang tepat adalah "${currentDrill.correctAnswer}".`
                : null,
        );

        if (matched) {
            quizSound.playCorrect();
            const pts = drillMode === 'typing' ? 20 : 15;
            setScore((prev) => prev + pts);
            setCombo((prev) => prev + 1);
            setCorrectCount((prev) => prev + 1);
            speak(`${currentDrill.pronoun.split('/')[0]} ${currentDrill.correctAnswer}`);
        } else {
            quizSound.playWrong();
            setCombo(0);
        }
    };

    const handleTypingSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (isSubmitted) {
            handleNextDrill();
            return;
        }
        if (!typedAnswer.trim()) {
            return;
        }
        evaluateDrillAnswer(typedAnswer);
    };

    const handleNextDrill = () => {
        quizSound.playClick();
        if (drillIndex < totalDrills - 1) {
            setDrillIndex((prev) => prev + 1);
            setSelectedOption(null);
            setTypedAnswer('');
            setIsSubmitted(false);
            setIsCorrect(false);
            setAccentHint(null);
        } else {
            setIsDrillFinished(true);
            const accuracy = totalDrills > 0 ? Math.round((correctCount / totalDrills) * 100) : 0;
            router.post(
                '/conjugation/finish',
                {
                    score,
                    questions_count: totalDrills,
                    correct_count: correctCount,
                    accuracy,
                },
                {
                    preserveScroll: true,
                    preserveState: true,
                },
            );
        }
    };

    const handleRestartDrill = () => {
        quizSound.playFlip();
        setDrillIndex(0);
        setSelectedOption(null);
        setTypedAnswer('');
        setIsSubmitted(false);
        setIsCorrect(false);
        setAccentHint(null);
        setScore(0);
        setCombo(0);
        setCorrectCount(0);
        setIsDrillFinished(false);
    };

    const tenseKeys: TenseKey[] = ['presente', 'preterito', 'imperfecto', 'subjuntivo'];
    const visibleTenses = selectedTense === 'all' ? tenseKeys : [selectedTense];

    return (
        <>
            <Head title="Verb Conjugation Trainer - Bahasa Spanyol" />
            <AppLayout
                title="Verb Conjugation Trainer"
                description="Pelajari pola perubahan kata kerja bahasa Spanyol di 4 kala utama dan asah refleks konjugasimu."
            >
                <Tabs
                    value={activeTab}
                    onValueChange={(v) => setActiveTab(v as 'table' | 'drill')}
                    className="flex flex-col gap-6"
                >
                    <TabsList className="h-10 w-full justify-start sm:w-fit">
                        <TabsTrigger value="table" className="gap-2 px-3 py-1.5 text-xs sm:text-sm">
                            <BookOpenIcon className="size-4" />
                            <span>Tabel Konjugasi Interaktif</span>
                        </TabsTrigger>
                        <TabsTrigger value="drill" className="gap-2 px-3 py-1.5 text-xs sm:text-sm">
                            <SparklesIcon className="size-4" />
                            <span>Mini-Game Konjugasi Cepat ({totalDrills})</span>
                        </TabsTrigger>
                    </TabsList>

                    {/* TAB 1: Interactive Conjugation Table */}
                    <TabsContent value="table" className="flex flex-col gap-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="relative flex-1 sm:max-w-xs">
                                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    type="search"
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        setSelectedVerbIndex(0);
                                    }}
                                    placeholder="Cari verba (mis. ser, tener, makan)..."
                                    className="pl-9 text-sm"
                                />
                            </div>

                            <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-1 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setSelectedTense('all')}
                                    className={cn(
                                        'cursor-pointer rounded px-2.5 py-1 font-medium transition-colors',
                                        selectedTense === 'all'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    Semua Kala (4)
                                </button>
                                {tenseKeys.map((tk) => (
                                    <button
                                        key={tk}
                                        type="button"
                                        onClick={() => setSelectedTense(tk)}
                                        className={cn(
                                            'cursor-pointer rounded px-2.5 py-1 font-medium capitalize transition-colors',
                                            selectedTense === tk
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {tk}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Verb Selector Pills */}
                        <div className="flex flex-wrap items-center gap-2">
                            {filteredVerbs.map((verb, idx) => {
                                const isSelected = verb.infinitive === activeVerb?.infinitive;
                                return (
                                    <Button
                                        key={verb.infinitive}
                                        type="button"
                                        size="sm"
                                        variant={isSelected ? 'default' : 'outline'}
                                        onClick={() => {
                                            quizSound.playClick();
                                            setSelectedVerbIndex(idx);
                                        }}
                                        lang="es"
                                        className="font-heading font-semibold"
                                    >
                                        {verb.infinitive}
                                    </Button>
                                );
                            })}
                        </div>

                        {activeVerb && (
                            <Card>
                                <CardHeader>
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <CardTitle lang="es" className="text-2xl font-bold">
                                                    {activeVerb.infinitive}
                                                </CardTitle>
                                                <Badge variant="secondary">{activeVerb.type}</Badge>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-xs"
                                                    onClick={() => speak(activeVerb.infinitive)}
                                                    aria-label={`Dengarkan ${activeVerb.infinitive}`}
                                                >
                                                    <Volume2Icon className="size-4" />
                                                </Button>
                                            </div>
                                            <CardDescription className="mt-1 text-sm font-medium text-foreground/80">
                                                {activeVerb.translation}
                                            </CardDescription>
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() => setActiveTab('drill')}
                                        >
                                            <SparklesIcon data-icon="inline-start" />
                                            Latih Konjugasi Ini
                                        </Button>
                                    </div>

                                    <div className="mt-3 flex flex-col gap-1.5 rounded-xl border bg-primary/5 p-3.5 text-xs">
                                        <span className="font-semibold text-foreground">
                                            Catatan Tata Bahasa:
                                        </span>
                                        <p className="text-muted-foreground">{activeVerb.tip}</p>
                                        <div className="mt-1 flex items-center gap-2 pt-1 text-foreground">
                                            <span className="font-medium">Contoh:</span>
                                            <span lang="es" className="italic">
                                                &ldquo;{activeVerb.example}&rdquo;
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => speak(activeVerb.example)}
                                                className="cursor-pointer text-primary hover:underline"
                                            >
                                                Dengarkan
                                            </button>
                                        </div>
                                    </div>
                                </CardHeader>

                                <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {visibleTenses.map((tk) => {
                                        const forms = activeVerb.tenses[tk] ?? [];
                                        return (
                                            <div
                                                key={tk}
                                                className="flex flex-col gap-2 rounded-xl border bg-card p-4"
                                            >
                                                <h3 className="font-heading text-sm font-semibold text-primary">
                                                    {tenseLabels[tk]}
                                                </h3>
                                                <div className="divide-y text-sm">
                                                    {pronouns.map((pronoun, pIdx) => {
                                                        const form = forms[pIdx] ?? '';
                                                        return (
                                                            <div
                                                                key={pronoun}
                                                                className="flex items-center justify-between py-2 first:pt-1 last:pb-0"
                                                            >
                                                                <span
                                                                    lang="es"
                                                                    className="text-xs text-muted-foreground"
                                                                >
                                                                    {pronoun}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    lang="es"
                                                                    onClick={() =>
                                                                        speak(
                                                                            `${pronoun.split('/')[0]} ${form}`,
                                                                        )
                                                                    }
                                                                    className="group flex cursor-pointer items-center gap-1.5 font-heading font-semibold text-foreground hover:text-primary"
                                                                >
                                                                    <span>{form}</span>
                                                                    <Volume2Icon className="size-3.5 text-muted-foreground transition-colors group-hover:text-primary" />
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </CardContent>
                            </Card>
                        )}
                    </TabsContent>

                    {/* TAB 2: Interactive Conjugation Drill Mini-Game */}
                    <TabsContent value="drill" className="flex flex-col gap-5">
                        {isDrillFinished ? (
                            <Card className="mx-auto w-full max-w-xl animate-card-enter text-center">
                                <CardHeader>
                                    <div className="mx-auto mb-2 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                                        <TrophyIcon className="size-7" aria-hidden="true" />
                                    </div>
                                    <CardTitle className="text-2xl">
                                        ¡Bravo! Latihan Konjugasi Selesai
                                    </CardTitle>
                                    <CardDescription>
                                        XP latihan konjugasi telah dicatat ke riwayat belajarmu.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="grid grid-cols-3 gap-3">
                                    <div className="flex flex-col items-center rounded-xl border bg-muted/40 p-3">
                                        <span className="text-xs text-muted-foreground">Skor XP</span>
                                        <span className="font-heading text-xl font-bold tabular-nums">
                                            +{score}
                                        </span>
                                    </div>
                                    <div className="flex flex-col items-center rounded-xl border bg-muted/40 p-3">
                                        <span className="text-xs text-muted-foreground">Akurasi</span>
                                        <span className="font-heading text-xl font-bold tabular-nums">
                                            {totalDrills > 0
                                                ? Math.round((correctCount / totalDrills) * 100)
                                                : 0}
                                            %
                                        </span>
                                    </div>
                                    <div className="flex flex-col items-center rounded-xl border bg-muted/40 p-3">
                                        <span className="text-xs text-muted-foreground">Benar</span>
                                        <span className="font-heading text-xl font-bold tabular-nums">
                                            {correctCount}/{totalDrills}
                                        </span>
                                    </div>
                                </CardContent>
                                <CardFooter className="flex justify-center gap-2">
                                    <Button variant="outline" onClick={() => setActiveTab('table')}>
                                        Lihat Tabel Konjugasi
                                    </Button>
                                    <Button onClick={handleRestartDrill}>
                                        <RotateCcwIcon data-icon="inline-start" />
                                        Main Lagi
                                    </Button>
                                </CardFooter>
                            </Card>
                        ) : currentDrill ? (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={drillMode === 'choice' ? 'default' : 'outline'}
                                            onClick={() => setDrillMode('choice')}
                                        >
                                            Pilihan Ganda Cepat
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={drillMode === 'typing' ? 'default' : 'outline'}
                                            onClick={() => setDrillMode('typing')}
                                        >
                                            <KeyboardIcon data-icon="inline-start" />
                                            Ketik Konjugasi
                                        </Button>
                                    </div>

                                    <div className="flex items-center gap-2 text-xs">
                                        <Badge variant="outline" className="gap-1">
                                            <FlameIcon className="size-3.5 text-orange-500" />
                                            Combo: {combo}x
                                        </Badge>
                                        <Badge variant="secondary" className="gap-1 tabular-nums">
                                            <TrophyIcon className="size-3.5 text-primary" />
                                            {score} XP
                                        </Badge>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                                        <span className="font-semibold text-foreground">
                                            Tantangan {drillIndex + 1} dari {totalDrills}
                                        </span>
                                        <span className="tabular-nums">{drillProgress}%</span>
                                    </div>
                                    <Progress value={drillProgress} aria-label="Progres drill konjugasi" />
                                </div>

                                <Card key={`${currentDrill.id}-${drillMode}`} className="animate-slide-next">
                                    <CardHeader>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge variant="default">{currentDrill.tenseLabel}</Badge>
                                            <Badge variant="secondary">{currentDrill.type}</Badge>
                                        </div>
                                        <div className="mt-3 flex flex-col items-center justify-center rounded-xl border bg-muted/30 p-5 text-center">
                                            <span className="text-xs font-medium text-muted-foreground">
                                                Konjugasikan kata kerja berikut:
                                            </span>
                                            <div className="mt-2 flex flex-wrap items-baseline justify-center gap-2">
                                                <span
                                                    lang="es"
                                                    className="rounded-lg bg-primary/10 px-3 py-1 font-heading text-xl font-bold text-primary sm:text-2xl"
                                                >
                                                    {currentDrill.pronoun}
                                                </span>
                                                <span className="text-lg text-muted-foreground">+</span>
                                                <span
                                                    lang="es"
                                                    className="font-heading text-2xl font-bold text-foreground sm:text-3xl"
                                                >
                                                    {currentDrill.infinitive}
                                                </span>
                                            </div>
                                            <span className="mt-1 text-xs text-muted-foreground">
                                                ({currentDrill.translation})
                                            </span>
                                        </div>
                                    </CardHeader>

                                    <CardContent className="flex flex-col gap-4">
                                        {drillMode === 'choice' ? (
                                            <div className="grid grid-cols-2 gap-3">
                                                {currentDrill.options.map((opt) => {
                                                    const isSelected = selectedOption === opt;
                                                    const isRight = opt === currentDrill.correctAnswer;

                                                    return (
                                                        <Button
                                                            key={opt}
                                                            type="button"
                                                            variant="outline"
                                                            disabled={isSubmitted}
                                                            onClick={() => {
                                                                setSelectedOption(opt);
                                                                evaluateDrillAnswer(opt);
                                                            }}
                                                            lang="es"
                                                            className={cn(
                                                                'h-12 font-heading text-base font-semibold',
                                                                isSubmitted &&
                                                                    isRight &&
                                                                    'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                                                                isSubmitted &&
                                                                    isSelected &&
                                                                    !isRight &&
                                                                    'border-destructive bg-destructive/15 text-destructive',
                                                            )}
                                                        >
                                                            {opt}
                                                        </Button>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <form onSubmit={handleTypingSubmit} className="flex flex-col gap-3">
                                                <div className="flex items-center gap-2">
                                                    <Input
                                                        type="text"
                                                        value={typedAnswer}
                                                        disabled={isSubmitted}
                                                        onChange={(e) => setTypedAnswer(e.target.value)}
                                                        placeholder={`Ketik konjugasi untuk "${currentDrill.pronoun}"...`}
                                                        className="h-11 font-heading text-base"
                                                    />
                                                    {!isSubmitted && (
                                                        <Button
                                                            type="submit"
                                                            disabled={!typedAnswer.trim()}
                                                        >
                                                            Periksa
                                                        </Button>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="mr-1 text-xs text-muted-foreground">
                                                        Aksen:
                                                    </span>
                                                    {ACCENT_CHARS.map((ch) => (
                                                        <Button
                                                            key={ch}
                                                            type="button"
                                                            variant="outline"
                                                            size="xs"
                                                            disabled={isSubmitted}
                                                            onClick={() =>
                                                                setTypedAnswer((prev) => prev + ch)
                                                            }
                                                            className="font-mono"
                                                        >
                                                            {ch}
                                                        </Button>
                                                    ))}
                                                </div>
                                            </form>
                                        )}

                                        {isSubmitted && (
                                            <Alert
                                                variant={isCorrect ? 'default' : 'destructive'}
                                                className={cn(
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
                                                        ? '¡Correcto! Konjugasi Tepat!'
                                                        : `Kurang Tepat — Jawaban: "${currentDrill.correctAnswer}"`}
                                                </AlertTitle>
                                                <AlertDescription className="flex flex-col gap-1 pt-1 text-xs">
                                                    {accentHint && (
                                                        <span className="font-medium text-foreground">
                                                            {accentHint}
                                                        </span>
                                                    )}
                                                    <span className="flex items-center gap-1.5">
                                                        <HelpCircleIcon className="size-3.5 shrink-0 text-primary" />
                                                        {currentDrill.tip}
                                                    </span>
                                                </AlertDescription>
                                            </Alert>
                                        )}
                                    </CardContent>

                                    {isSubmitted && (
                                        <CardFooter className="justify-end">
                                            <Button type="button" onClick={handleNextDrill}>
                                                {drillIndex === totalDrills - 1
                                                    ? 'Selesaikan Latihan'
                                                    : 'Soal Berikutnya'}
                                            </Button>
                                        </CardFooter>
                                    )}
                                </Card>
                            </>
                        ) : null}
                    </TabsContent>
                </Tabs>
            </AppLayout>
        </>
    );
}
