import {
    ArrowRightIcon,
    CheckCircle2Icon,
    EyeIcon,
    FlameIcon,
    GaugeIcon,
    HeadphonesIcon,
    HelpCircleIcon,
    KeyboardIcon,
    LightbulbIcon,
    RotateCcwIcon,
    SparklesIcon,
    TrophyIcon,
    Volume2Icon,
    XCircleIcon,
} from 'lucide-react';
import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';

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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';
import type {
    TypingAnswerRecord,
    TypingQuestionItem,
    TypingSubMode,
    TypingValidationStatus,
} from '@/types/typing-practice';

const SPANISH_LOWER_CHARS = ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ', '¿', '¡'] as const;
const SPANISH_UPPER_CHARS = ['Á', 'É', 'Í', 'Ó', 'Ú', 'Ü', 'Ñ', '¿', '¡'] as const;

/**
 * Normalize Spanish text for case-insensitive comparison:
 * - Lowercases using Spanish locale
 * - Strips leading/trailing punctuation (¿?¡!.,;"')
 * - Collapses multiple spaces into a single space
 */
export function normalizeSpanishAnswer(value: string): string {
    return value
        .toLocaleLowerCase('es')
        .replace(/^[¿¡"'.,;!?()\s]+|[¿¡"'.,;!?()\s]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Strip diacritics/accents (á -> a, é -> e, ñ -> n, etc.) to detect
 * answers that are right except for missing accents.
 */
export function stripSpanishAccents(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export interface TypingPracticeSessionProps {
    questions: TypingQuestionItem[];
    currentStreak?: number;
    defaultSubMode?: TypingSubMode;
    onComplete?: (payload: {
        score: number;
        records: TypingAnswerRecord[];
    }) => void;
    onReturnToLearn?: () => void;
}

export function TypingPracticeSession({
    questions,
    currentStreak = 0,
    defaultSubMode = 'cloze',
    onComplete,
    onReturnToLearn,
}: TypingPracticeSessionProps) {
    const [activeQuestions, setActiveQuestions] = useState<TypingQuestionItem[]>(questions);
    const [currentIndex, setCurrentIndex] = useState<number>(0);
    const [subMode, setSubMode] = useState<TypingSubMode>(defaultSubMode);

    const [userInput, setUserInput] = useState<string>('');
    const [status, setStatus] = useState<TypingValidationStatus>('idle');
    const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
    const [usedHint, setUsedHint] = useState<boolean>(false);
    const [showDictationTranslation, setShowDictationTranslation] = useState<boolean>(false);
    const [accentWarning, setAccentWarning] = useState<string | null>(null);
    const [isUppercaseKeyboard, setIsUppercaseKeyboard] = useState<boolean>(false);

    const [score, setScore] = useState<number>(0);
    const [scoreBump, setScoreBump] = useState<boolean>(false);
    const [comboStreak, setComboStreak] = useState<number>(0);
    const [records, setRecords] = useState<TypingAnswerRecord[]>([]);
    const [summaryDialogOpen, setSummaryDialogOpen] = useState<boolean>(false);

    const inputRef = useRef<HTMLInputElement | null>(null);
    const inputId = useId();
    const feedbackId = useId();

    if (!activeQuestions || activeQuestions.length === 0) {
        return (
            <Card className="mx-auto w-full max-w-xl text-center animate-card-enter">
                <CardHeader>
                    <CardTitle>Belum Ada Soal Latihan Ketik</CardTitle>
                    <CardDescription>
                        Bagian ini belum memiliki kalimat yang siap untuk latihan ketik jawaban.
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

    const currentQuestion = activeQuestions[currentIndex];
    const totalQuestions = activeQuestions.length;
    const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);

    const expectedAnswer =
        subMode === 'cloze' ? currentQuestion.cloze_answer : currentQuestion.spanish_text;

    const specialChars = isUppercaseKeyboard ? SPANISH_UPPER_CHARS : SPANISH_LOWER_CHARS;

    const handleSwitchSubMode = (nextMode: TypingSubMode) => {
        if (nextMode === subMode) {
            return;
        }
        quizSound.playClick();
        setSubMode(nextMode);
        if (!isSubmitted) {
            setUserInput('');
            setStatus('idle');
            setUsedHint(false);
            setShowDictationTranslation(false);
            setAccentWarning(null);
            inputRef.current?.focus();
        }
        if (nextMode === 'dictation') {
            speak(currentQuestion.spanish_text, { rate: 0.9 });
        }
    };

    /**
     * Insert a special Spanish character at the current cursor position in the input field.
     */
    const handleInsertSpecialChar = (char: string) => {
        if (isSubmitted) {
            return;
        }
        quizSound.playClick();

        const inputEl = inputRef.current;
        if (!inputEl) {
            setUserInput((prev) => prev + char);
            return;
        }

        const start = inputEl.selectionStart ?? userInput.length;
        const end = inputEl.selectionEnd ?? userInput.length;
        const nextValue = userInput.slice(0, start) + char + userInput.slice(end);

        setUserInput(nextValue);

        // Restore focus and place cursor immediately after the inserted character
        requestAnimationFrame(() => {
            inputEl.focus();
            const nextCursor = start + char.length;
            inputEl.setSelectionRange(nextCursor, nextCursor);
        });
    };

    /**
     * Fill in the first character(s) as a progressive hint.
     */
    const handleUseHint = () => {
        if (isSubmitted) {
            return;
        }
        quizSound.playClick();
        setUsedHint(true);

        const cleanTarget = expectedAnswer.trim();
        const revealLength = Math.min(
            cleanTarget.length,
            Math.max(1, Math.ceil(cleanTarget.length * 0.25)),
        );
        const hintPrefix = cleanTarget.slice(0, revealLength);

        if (!userInput.toLocaleLowerCase('es').startsWith(hintPrefix.toLocaleLowerCase('es'))) {
            setUserInput(hintPrefix);
        }

        requestAnimationFrame(() => {
            inputRef.current?.focus();
        });
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (isSubmitted) {
            handleNextQuestion();
            return;
        }

        const trimmedInput = userInput.trim();
        if (!trimmedInput) {
            return;
        }

        const normalizedUser = normalizeSpanishAnswer(trimmedInput);
        const normalizedTarget = normalizeSpanishAnswer(expectedAnswer);

        const isExactMatch = normalizedUser === normalizedTarget;
        const isAccentMatch =
            !isExactMatch &&
            stripSpanishAccents(normalizedUser) === stripSpanishAccents(normalizedTarget);

        const isCorrect = isExactMatch || isAccentMatch;
        const nextStatus: TypingValidationStatus = isExactMatch
            ? 'correct'
            : isAccentMatch
              ? 'almost-correct'
              : 'wrong';

        setStatus(nextStatus);
        setIsSubmitted(true);

        if (isAccentMatch) {
            setAccentWarning(
                `Perhatikan tanda aksen! Penulisan yang tepat adalah "${expectedAnswer}".`,
            );
        } else {
            setAccentWarning(null);
        }

        let nextScore = score;
        if (isCorrect) {
            quizSound.playCorrect();
            const basePoints = subMode === 'dictation' ? 25 : subMode === 'full' ? 20 : 15;
            const earnedPoints = usedHint ? Math.max(5, basePoints - 5) : basePoints;
            nextScore = score + earnedPoints;
            setScore(nextScore);
            setComboStreak((prev) => prev + 1);
            setScoreBump(true);
            setTimeout(() => setScoreBump(false), 450);
        } else {
            quizSound.playWrong();
            setComboStreak(0);
        }

        const newRecord: TypingAnswerRecord = {
            questionId: currentQuestion.id,
            sentenceId: currentQuestion.sentence_id,
            promptText: currentQuestion.translation,
            expectedAnswer,
            submittedAnswer: trimmedInput,
            isCorrect,
            subMode,
            usedHint,
        };

        setRecords((prev) => [...prev, newRecord]);
    };

    const handleNextQuestion = () => {
        quizSound.playClick();

        if (currentIndex < totalQuestions - 1) {
            const nextQuestion = activeQuestions[currentIndex + 1];
            setCurrentIndex((prev) => prev + 1);
            setUserInput('');
            setStatus('idle');
            setIsSubmitted(false);
            setUsedHint(false);
            setShowDictationTranslation(false);
            setAccentWarning(null);

            if (subMode === 'dictation' && nextQuestion) {
                speak(nextQuestion.spanish_text, { rate: 0.9 });
            }

            requestAnimationFrame(() => {
                inputRef.current?.focus();
            });
        } else {
            setSummaryDialogOpen(true);
            if (onComplete) {
                onComplete({
                    score,
                    records,
                });
            }
        }
    };

    const handleRestartSession = (onlyMistakes: boolean = false) => {
        quizSound.playFlip();

        if (onlyMistakes) {
            const mistakeSentenceIds = new Set(
                records.filter((r) => !r.isCorrect).map((r) => r.sentenceId),
            );
            const mistakeQuestions = questions.filter((q) =>
                mistakeSentenceIds.has(q.sentence_id),
            );
            if (mistakeQuestions.length > 0) {
                setActiveQuestions(mistakeQuestions);
            }
        } else {
            setActiveQuestions(questions);
        }

        setCurrentIndex(0);
        setUserInput('');
        setStatus('idle');
        setIsSubmitted(false);
        setUsedHint(false);
        setAccentWarning(null);
        setScore(0);
        setComboStreak(0);
        setRecords([]);
        setSummaryDialogOpen(false);

        requestAnimationFrame(() => {
            inputRef.current?.focus();
        });
    };

    const correctCount = records.filter((r) => r.isCorrect).length;
    const accuracyPercent =
        records.length > 0 ? Math.round((correctCount / records.length) * 100) : 0;
    const hasMistakes = records.some((r) => !r.isCorrect);

    // Split cloze sentence around "____" to render a highlighted blank slot
    const clozeParts = currentQuestion.cloze_sentence.split('____');

    return (
        <div className="flex flex-col gap-5">
            {/* Top Mode Controls & Progress Header */}
            <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                        className="flex flex-wrap items-center gap-1.5"
                        role="group"
                        aria-label="Pilih variasi latihan ketik"
                    >
                        <Button
                            type="button"
                            size="sm"
                            variant={subMode === 'cloze' ? 'default' : 'outline'}
                            onClick={() => handleSwitchSubMode('cloze')}
                        >
                            Lengkapi Kata (Fill-in-the-Blank)
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={subMode === 'full' ? 'default' : 'outline'}
                            onClick={() => handleSwitchSubMode('full')}
                        >
                            Ketik Kalimat Utuh
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={subMode === 'dictation' ? 'default' : 'outline'}
                            onClick={() => handleSwitchSubMode('dictation')}
                            className="gap-1.5"
                        >
                            <HeadphonesIcon className="size-3.5" aria-hidden="true" />
                            Mode Listening / Dikte
                        </Button>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                        <Badge variant="outline" className="gap-1">
                            <FlameIcon className="size-3.5 text-primary" aria-hidden="true" />
                            <span>
                                Streak: {currentStreak} {comboStreak > 1 ? `(${comboStreak}x Combo)` : ''}
                            </span>
                        </Badge>
                        <Badge
                            variant="secondary"
                            className={cn(
                                'gap-1 tabular-nums transition-transform duration-300',
                                scoreBump && 'animate-score-bump',
                            )}
                        >
                            <TrophyIcon className="size-3.5 text-primary" aria-hidden="true" />
                            <span>{score} pts</span>
                        </Badge>
                    </div>
                </div>

                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">
                            Soal {currentIndex + 1} dari {totalQuestions}
                        </span>
                        <span className="tabular-nums">{progressPercent}% selesai</span>
                    </div>
                    <Progress value={progressPercent} aria-label="Progres latihan ketik jawaban" />
                </div>
            </div>

            {/* Main Interactive Prompt & Input Card */}
            <Card key={`${currentQuestion.id}-${subMode}`} className="animate-slide-next">
                <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Badge variant="secondary">
                                {subMode === 'cloze'
                                    ? 'Lengkapi Bagian Kosong'
                                    : subMode === 'dictation'
                                      ? 'Dengarkan & Ketik (Dikte)'
                                      : 'Terjemahkan ke Spanyol'}
                            </Badge>
                            {currentQuestion.category && (
                                <Badge variant="outline">{currentQuestion.category}</Badge>
                            )}
                        </div>
                        {!isSubmitted && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={handleUseHint}
                            >
                                <LightbulbIcon data-icon="inline-start" />
                                {usedHint ? 'Petunjuk Aktif' : 'Bantuan Huruf'}
                            </Button>
                        )}
                    </div>

                    {subMode === 'dictation' ? (
                        <div className="flex flex-col gap-3 rounded-xl border bg-primary/5 p-4 mt-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                                    <HeadphonesIcon className="size-4 text-primary" aria-hidden="true" />
                                    Putar audio lalu ketik kalimat bahasa Spanyol yang kamu dengar
                                </span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => setShowDictationTranslation((prev) => !prev)}
                                >
                                    <EyeIcon data-icon="inline-start" />
                                    {showDictationTranslation ? 'Sembunyikan Arti' : 'Intip Arti Kalimat'}
                                </Button>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    type="button"
                                    variant="default"
                                    size="sm"
                                    onClick={() => speak(currentQuestion.spanish_text, { rate: 0.9 })}
                                >
                                    <Volume2Icon data-icon="inline-start" />
                                    Putar Audio (Normal)
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => speak(currentQuestion.spanish_text, { rate: 0.65 })}
                                >
                                    <GaugeIcon data-icon="inline-start" />
                                    Putar Lambat (0.65x)
                                </Button>
                            </div>
                            {(showDictationTranslation || isSubmitted) && (
                                <p className="text-xs text-muted-foreground">
                                    Arti kalimat: <strong className="text-foreground">{currentQuestion.translation}</strong>
                                </p>
                            )}
                        </div>
                    ) : (
                        <>
                            <CardTitle className="pt-2 text-lg sm:text-xl">
                                {currentQuestion.translation}
                            </CardTitle>
                            <CardDescription>
                                {subMode === 'cloze'
                                    ? 'Ketik kata bahasa Spanyol yang tepat untuk melengkapi bagian yang kosong di bawah ini.'
                                    : 'Ketik terjemahan lengkap kalimat di atas ke dalam bahasa Spanyol.'}
                            </CardDescription>
                        </>
                    )}
                </CardHeader>

                <CardContent className="flex flex-col gap-5">
                    {/* Cloze Sentence Preview Box */}
                    {subMode === 'cloze' && (
                        <div className="flex flex-col gap-2 rounded-xl border bg-muted/40 p-4">
                            <span className="text-xs font-medium text-muted-foreground">
                                Kalimat Bahasa Spanyol:
                            </span>
                            <p className="font-heading text-base leading-relaxed font-semibold sm:text-lg">
                                {clozeParts[0]}
                                <span
                                    className={cn(
                                        'mx-1 inline-flex min-w-20 items-center justify-center rounded-md border-b-2 px-2 py-0.5 font-mono text-sm transition-colors sm:text-base',
                                        status === 'idle' &&
                                            'border-primary bg-primary/10 text-primary',
                                        (status === 'correct' || status === 'almost-correct') &&
                                            'border-emerald-600 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                                        status === 'wrong' &&
                                            'border-destructive bg-destructive/15 text-destructive line-through',
                                    )}
                                >
                                    {userInput.trim() || '____'}
                                </span>
                                {clozeParts[1] ?? ''}
                            </p>
                            {currentQuestion.cloze_hint && (
                                <span className="text-xs text-muted-foreground">
                                    Arti kata yang dicari:{' '}
                                    <strong className="text-foreground">
                                        {currentQuestion.cloze_hint}
                                    </strong>
                                </span>
                            )}
                        </div>
                    )}

                    {/* Optional Hint Banner when user activates hint */}
                    {usedHint && currentQuestion.word_breakdown_hint && (
                        <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                            <HelpCircleIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                            <span>
                                <strong>Kosakata:</strong> {currentQuestion.word_breakdown_hint}
                            </span>
                        </div>
                    )}

                    {/* Answer Input Form */}
                    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={inputId}>
                                {subMode === 'cloze'
                                    ? 'Kata Bahasa Spanyol'
                                    : 'Kalimat Bahasa Spanyol'}
                            </Label>
                            <Input
                                ref={inputRef}
                                id={inputId}
                                type="text"
                                value={userInput}
                                onChange={(e) => setUserInput(e.target.value)}
                                disabled={isSubmitted}
                                autoComplete="off"
                                autoCapitalize="off"
                                spellCheck={false}
                                placeholder={
                                    subMode === 'cloze'
                                        ? 'Ketik kata yang hilang di sini...'
                                        : 'Ketik kalimat bahasa Spanyol di sini...'
                                }
                                aria-invalid={status === 'wrong'}
                                aria-describedby={isSubmitted ? feedbackId : undefined}
                                className={cn(
                                    'h-11 px-3.5 text-base font-medium transition-all',
                                    (status === 'correct' || status === 'almost-correct') &&
                                        'border-emerald-500 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
                                    status === 'wrong' && 'animate-shake',
                                )}
                            />
                        </div>

                        {/* Onscreen Virtual Keyboard for Spanish Accents & Punctuation */}
                        <div className="flex flex-col gap-2 rounded-xl border bg-muted/25 p-3">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span className="flex items-center gap-1.5 font-medium">
                                    <KeyboardIcon className="size-3.5" aria-hidden="true" />
                                    Karakter Khusus Bahasa Spanyol
                                </span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    disabled={isSubmitted}
                                    onClick={() => {
                                        quizSound.playClick();
                                        setIsUppercaseKeyboard((prev) => !prev);
                                        inputRef.current?.focus();
                                    }}
                                >
                                    {isUppercaseKeyboard ? 'Huruf Kecil (a-z)' : 'Huruf Besar (SHIFT)'}
                                </Button>
                            </div>

                            <div
                                className="flex flex-wrap items-center gap-1.5"
                                role="group"
                                aria-label="Papan ketik virtual karakter aksen Spanyol"
                            >
                                {specialChars.map((char) => (
                                    <Button
                                        key={char}
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={isSubmitted}
                                        onMouseDown={(e) => {
                                            // Prevent stealing focus from the text input on click
                                            e.preventDefault();
                                        }}
                                        onClick={() => handleInsertSpecialChar(char)}
                                        className="min-w-9 font-mono text-sm font-semibold"
                                        aria-label={`Sisipkan karakter ${char}`}
                                    >
                                        {char}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Instant Validation Feedback Alert */}
                        {isSubmitted && (
                            <Alert
                                id={feedbackId}
                                variant={status === 'wrong' ? 'destructive' : 'default'}
                                className={cn(
                                    'animate-pop',
                                    (status === 'correct' || status === 'almost-correct') &&
                                        'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
                                )}
                            >
                                {status === 'wrong' ? (
                                    <XCircleIcon aria-hidden="true" />
                                ) : (
                                    <CheckCircle2Icon aria-hidden="true" />
                                )}
                                <AlertTitle>
                                    {status === 'correct'
                                        ? '¡Correcto! Jawaban Kamu Tepat Sekali!'
                                        : status === 'almost-correct'
                                          ? '¡Casi perfecto! Jawaban Benar (Perhatikan Tanda Aksen)'
                                          : 'Kurang Tepat — Mari Pelajari Jawaban yang Benar'}
                                </AlertTitle>
                                <AlertDescription className="flex flex-col gap-1 pt-1">
                                    {accentWarning && (
                                        <span className="font-medium text-foreground">
                                            {accentWarning}
                                        </span>
                                    )}
                                    {status === 'wrong' && (
                                        <span>
                                            Jawaban yang benar:{' '}
                                            <strong className="font-semibold text-foreground underline underline-offset-4">
                                                {expectedAnswer}
                                            </strong>
                                        </span>
                                    )}
                                    <span>
                                        Kalimat lengkap:{' '}
                                        <strong className="text-foreground">
                                            {currentQuestion.spanish_text}
                                        </strong>{' '}
                                        ({currentQuestion.translation})
                                    </span>
                                    {currentQuestion.grammar_notes && (
                                        <span className="text-xs italic opacity-90">
                                            Catatan tata bahasa: {currentQuestion.grammar_notes}
                                        </span>
                                    )}
                                </AlertDescription>
                            </Alert>
                        )}

                        <CardFooter className="-mx-4 -mb-4 mt-2 flex items-center justify-between gap-3">
                            <span className="text-xs text-muted-foreground">
                                Tekan <kbd className="rounded border bg-background px-1.5 py-0.5 font-mono text-[11px]">Enter</kbd> untuk{' '}
                                {isSubmitted ? 'lanjut ke soal berikutnya' : 'memeriksa jawaban'}
                            </span>

                            {!isSubmitted ? (
                                <Button
                                    type="submit"
                                    size="lg"
                                    disabled={!userInput.trim()}
                                >
                                    <SparklesIcon data-icon="inline-start" />
                                    Periksa Jawaban
                                </Button>
                            ) : (
                                <Button type="submit" size="lg">
                                    <span>
                                        {currentIndex === totalQuestions - 1
                                            ? 'Lihat Hasil Akhir'
                                            : 'Soal Berikutnya'}
                                    </span>
                                    <ArrowRightIcon data-icon="inline-end" />
                                </Button>
                            )}
                        </CardFooter>
                    </form>
                </CardContent>
            </Card>

            {/* Session Summary Dialog */}
            <Dialog open={summaryDialogOpen} onOpenChange={setSummaryDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <div className="flex items-center gap-2">
                            <Badge variant={accuracyPercent >= 70 ? 'default' : 'secondary'}>
                                Sesi Latihan Selesai
                            </Badge>
                        </div>
                        <DialogTitle className="text-lg">
                            {accuracyPercent >= 80
                                ? '¡Excelente Trabajo! Penguasaan Penulisan Sangat Baik'
                                : 'Latihan Selesai! Terus Asah Penulisan Bahasa Spanyolmu'}
                        </DialogTitle>
                        <DialogDescription>
                            Berikut adalah ringkasan hasil latihan mengetik jawaban bahasa Spanyol pada sesi ini.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-4 py-2">
                        {/* Stats Summary Row */}
                        <div className="grid grid-cols-3 gap-2.5">
                            <div className="flex flex-col gap-0.5 rounded-xl border bg-muted/40 p-3 text-center">
                                <span className="text-xs text-muted-foreground">Total Skor</span>
                                <span className="font-heading text-lg font-bold tabular-nums">
                                    {score} pts
                                </span>
                            </div>
                            <div className="flex flex-col gap-0.5 rounded-xl border bg-muted/40 p-3 text-center">
                                <span className="text-xs text-muted-foreground">Akurasi</span>
                                <span className="font-heading text-lg font-bold tabular-nums">
                                    {accuracyPercent}%
                                </span>
                            </div>
                            <div className="flex flex-col gap-0.5 rounded-xl border bg-muted/40 p-3 text-center">
                                <span className="text-xs text-muted-foreground">Benar</span>
                                <span className="font-heading text-lg font-bold tabular-nums">
                                    {correctCount} / {records.length}
                                </span>
                            </div>
                        </div>

                        <Separator />

                        {/* Answer History Review */}
                        <div className="flex max-h-60 flex-col gap-2 overflow-y-auto pr-1">
                            {records.map((rec, idx) => (
                                <div
                                    key={`${rec.questionId}-${idx}`}
                                    className="flex items-start justify-between gap-2 rounded-lg border bg-card p-2.5 text-xs"
                                >
                                    <div className="flex min-w-0 flex-col gap-0.5">
                                        <span className="font-medium text-muted-foreground">
                                            {rec.promptText}
                                        </span>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="font-semibold text-foreground">
                                                {rec.expectedAnswer}
                                            </span>
                                            {!rec.isCorrect && (
                                                <span className="text-destructive line-through">
                                                    ({rec.submittedAnswer})
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <Badge variant={rec.isCorrect ? 'secondary' : 'destructive'}>
                                        {rec.isCorrect ? 'Benar' : 'Salah'}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    </div>

                    <DialogFooter className="sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                            {onReturnToLearn && (
                                <Button variant="outline" onClick={onReturnToLearn}>
                                    Kembali ke Materi
                                </Button>
                            )}
                            {hasMistakes && (
                                <Button
                                    variant="secondary"
                                    onClick={() => handleRestartSession(true)}
                                >
                                    Latih Ulang yang Salah
                                </Button>
                            )}
                        </div>
                        <Button onClick={() => handleRestartSession(false)}>
                            <RotateCcwIcon data-icon="inline-start" />
                            Ulangi Sesi
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

