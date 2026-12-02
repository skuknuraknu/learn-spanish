import { Head, router } from '@inertiajs/react';
import {
    BookOpenIcon,
    CheckCircle2Icon,
    ClockIcon,
    EyeIcon,
    GaugeIcon,
    HelpCircleIcon,
    RotateCcwIcon,
    SparklesIcon,
    TrophyIcon,
    Volume2Icon,
    XCircleIcon,
} from 'lucide-react';
import { useState } from 'react';

import { PartOfSpeechBadge } from '@/components/learning/part-of-speech-badge';
import { speak } from '@/components/learning/sentence-card';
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
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from '@/components/ui/popover';
import AppLayout from '@/layouts/app-layout';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';

export interface StoryToken {
    text: string;
    clean: string;
    translation: string | null;
    partOfSpeech: string | null;
    grammarNotes: string | null;
}

export interface StoryParagraph {
    spanish: string;
    translation: string;
    tokens: StoryToken[];
}

export interface StoryQuestion {
    id: number;
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
}

export interface StoryEntry {
    id: string;
    title: string;
    subtitle: string;
    difficulty: string;
    readingTimeMinutes: number;
    culturalNote: string;
    paragraphs: StoryParagraph[];
    questions: StoryQuestion[];
}

export interface StoriesPageProps {
    stories: StoryEntry[];
}

function InteractiveStoryToken({ token }: { token: StoryToken }) {
    if (!token.clean || /^\s+$/.test(token.text)) {
        return <span>{token.text}</span>;
    }

    const hasGlossary = Boolean(token.translation || token.grammarNotes);

    return (
        <Popover>
            <PopoverTrigger
                onClick={() => speak(token.clean, { rate: 0.9 })}
                className={cn(
                    'inline cursor-pointer rounded px-0.5 transition-colors hover:bg-primary/15 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    hasGlossary && 'underline decoration-primary/40 decoration-dotted underline-offset-4',
                )}
            >
                {token.text}
            </PopoverTrigger>
            <PopoverContent className="w-72">
                <PopoverHeader>
                    <div className="flex items-center justify-between gap-2">
                        <PopoverTitle lang="es" className="text-base font-bold">
                            {token.clean}
                        </PopoverTitle>
                        <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() => speak(token.clean, { rate: 0.85 })}
                        >
                            <Volume2Icon data-icon="inline-start" />
                            Lafalkan
                        </Button>
                    </div>
                    {token.partOfSpeech && (
                        <PopoverDescription>
                            <PartOfSpeechBadge partOfSpeech={token.partOfSpeech} />
                        </PopoverDescription>
                    )}
                </PopoverHeader>
                <div className="mt-2 flex flex-col gap-1.5 text-xs">
                    <p className="font-semibold text-foreground">
                        Arti: {token.translation ?? 'Klik tombol Lafalkan untuk mendengar pengucapan kata ini.'}
                    </p>
                    {token.grammarNotes && (
                        <p className="text-muted-foreground">{token.grammarNotes}</p>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}

export default function StoriesPage({ stories }: StoriesPageProps) {
    const [selectedStoryIdx, setSelectedStoryIdx] = useState(0);
    const [showTranslations, setShowTranslations] = useState(false);
    const [answers, setAnswers] = useState<Record<number, string>>({});
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [earnedScore, setEarnedScore] = useState(0);

    const story = stories[selectedStoryIdx] ?? stories[0];
    const totalQuestions = story?.questions.length ?? 0;
    const allAnswered =
        totalQuestions > 0 && story.questions.every((q) => Boolean(answers[q.id]));

    const handleSelectStory = (idx: number) => {
        quizSound.playClick();
        setSelectedStoryIdx(idx);
        setAnswers({});
        setIsSubmitted(false);
        setEarnedScore(0);
    };

    const handleChooseOption = (questionId: number, option: string) => {
        if (isSubmitted) {
            return;
        }
        quizSound.playClick();
        setAnswers((prev) => ({
            ...prev,
            [questionId]: option,
        }));
    };

    const handleSubmitQuiz = () => {
        if (!story || !allAnswered || isSubmitted) {
            return;
        }

        const correctCount = story.questions.filter(
            (q) => answers[q.id] === q.correctAnswer,
        ).length;

        const score = correctCount * 25 + 20;
        const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 100;

        if (correctCount > 0) {
            quizSound.playCorrect();
        } else {
            quizSound.playWrong();
        }

        setEarnedScore(score);
        setIsSubmitted(true);

        router.post(
            '/stories/finish',
            {
                story_id: story.id,
                score,
                questions_count: totalQuestions,
                correct_count: correctCount,
                accuracy,
            },
            {
                preserveScroll: true,
                preserveState: true,
            },
        );
    };

    const fullStoryAudioText = story
        ? story.paragraphs.map((p) => p.spanish).join(' ')
        : '';

    return (
        <>
            <Head title="Short Stories - Cerita Pendek Bahasa Spanyol Interaktif" />
            <AppLayout
                title="Cerita Pendek Interaktif (Short Stories)"
                description="Baca cerita pendek bertingkat, klik kata apa saja untuk melihat kamus & tata bahasa instan, lalu uji pemahaman bacaanmu."
            >
                {/* Story Selector Tabs */}
                <div className="flex flex-wrap items-center gap-2">
                    {stories.map((st, idx) => (
                        <Button
                            key={st.id}
                            type="button"
                            size="sm"
                            variant={idx === selectedStoryIdx ? 'default' : 'outline'}
                            onClick={() => handleSelectStory(idx)}
                            className="gap-1.5"
                        >
                            <BookOpenIcon className="size-3.5" aria-hidden="true" />
                            <span>{st.title}</span>
                            <Badge variant="secondary" className="ml-1 capitalize text-[10px]">
                                {st.difficulty}
                            </Badge>
                        </Button>
                    ))}
                </div>

                {story && (
                    <div className="flex flex-col gap-6">
                        {/* Main Interactive Story Reader Card */}
                        <Card>
                            <CardHeader>
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge variant="secondary" className="capitalize">
                                                {story.difficulty}
                                            </Badge>
                                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                                <ClockIcon className="size-3.5" aria-hidden="true" />
                                                {story.readingTimeMinutes} menit baca
                                            </span>
                                        </div>
                                        <CardTitle lang="es" className="mt-2 text-2xl font-bold">
                                            {story.title}
                                        </CardTitle>
                                        <CardDescription>{story.subtitle}</CardDescription>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="xs"
                                            onClick={() => speak(fullStoryAudioText, { rate: 0.65 })}
                                        >
                                            <GaugeIcon data-icon="inline-start" />
                                            Narasi Lambat
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="default"
                                            size="xs"
                                            onClick={() => speak(fullStoryAudioText, { rate: 0.9 })}
                                        >
                                            <Volume2Icon data-icon="inline-start" />
                                            Putar Seluruh Cerita
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="xs"
                                            onClick={() => setShowTranslations((prev) => !prev)}
                                        >
                                            <EyeIcon data-icon="inline-start" />
                                            {showTranslations
                                                ? 'Sembunyikan Terjemahan'
                                                : 'Tampilkan Terjemahan'}
                                        </Button>
                                    </div>
                                </div>

                                <div className="mt-2 rounded-lg border bg-primary/5 px-3.5 py-2 text-xs text-muted-foreground">
                                    <strong className="text-foreground">Tips Interaktif:</strong> Klik kata bergaris titik-titik di dalam cerita untuk membuka kamus pop-up, penjelasan grammar, dan pelafalannya!
                                </div>
                            </CardHeader>

                            <CardContent className="flex flex-col gap-5">
                                {story.paragraphs.map((para, pIdx) => (
                                    <div
                                        key={pIdx}
                                        className="flex flex-col gap-2 rounded-xl border bg-muted/20 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <p
                                                lang="es"
                                                className="font-heading text-lg leading-relaxed font-medium text-foreground sm:text-xl"
                                            >
                                                {para.tokens.map((tok, tIdx) => (
                                                    <InteractiveStoryToken key={tIdx} token={tok} />
                                                ))}
                                            </p>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon-xs"
                                                className="shrink-0 text-muted-foreground hover:text-primary"
                                                onClick={() => speak(para.spanish, { rate: 0.9 })}
                                                aria-label={`Putar paragraf ${pIdx + 1}`}
                                            >
                                                <Volume2Icon className="size-4" />
                                            </Button>
                                        </div>
                                        {showTranslations && (
                                            <p className="border-t pt-2 text-xs text-muted-foreground italic sm:text-sm">
                                                {para.translation}
                                            </p>
                                        )}
                                    </div>
                                ))}

                                {/* Cultural Note */}
                                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                                    <strong>Catatan Budaya Spanyol:</strong> {story.culturalNote}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Reading Comprehension Quiz Card */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <CardTitle className="text-lg">
                                            Uji Pemahaman Bacaan ({totalQuestions} Pertanyaan)
                                        </CardTitle>
                                        <CardDescription>
                                            Jawab pertanyaan di bawah ini berdasarkan cerita &ldquo;{story.title}&rdquo;.
                                        </CardDescription>
                                    </div>
                                    {isSubmitted && (
                                        <Badge variant="default" className="gap-1">
                                            <TrophyIcon className="size-3.5" />
                                            +{earnedScore} XP
                                        </Badge>
                                    )}
                                </div>
                            </CardHeader>

                            <CardContent className="flex flex-col gap-5">
                                {story.questions.map((q, qIdx) => {
                                    const chosen = answers[q.id];
                                    return (
                                        <div
                                            key={q.id}
                                            className="flex flex-col gap-3 rounded-xl border bg-muted/20 p-4"
                                        >
                                            <p className="font-heading text-sm font-semibold sm:text-base">
                                                {qIdx + 1}. <span lang="es">{q.question}</span>
                                            </p>

                                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                {q.options.map((opt) => {
                                                    const isSelected = chosen === opt;
                                                    const isRight = opt === q.correctAnswer;

                                                    return (
                                                        <button
                                                            key={opt}
                                                            type="button"
                                                            disabled={isSubmitted}
                                                            onClick={() => handleChooseOption(q.id, opt)}
                                                            className={cn(
                                                                'flex items-center justify-between gap-2 rounded-lg border p-3 text-left text-xs font-medium transition-all sm:text-sm',
                                                                !isSubmitted &&
                                                                    isSelected &&
                                                                    'border-primary bg-primary/10 text-primary ring-1 ring-primary',
                                                                !isSubmitted &&
                                                                    !isSelected &&
                                                                    'cursor-pointer bg-card hover:bg-muted',
                                                                isSubmitted &&
                                                                    isRight &&
                                                                    'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                                                                isSubmitted &&
                                                                    isSelected &&
                                                                    !isRight &&
                                                                    'border-destructive bg-destructive/15 text-destructive',
                                                            )}
                                                        >
                                                            <span>{opt}</span>
                                                            {isSubmitted && isRight && (
                                                                <CheckCircle2Icon className="size-4 shrink-0 text-emerald-600" />
                                                            )}
                                                            {isSubmitted && isSelected && !isRight && (
                                                                <XCircleIcon className="size-4 shrink-0 text-destructive" />
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {isSubmitted && (
                                                <div className="flex items-start gap-2 pt-1 text-xs text-muted-foreground">
                                                    <HelpCircleIcon className="mt-0.5 size-3.5 shrink-0 text-primary" />
                                                    <span>{q.explanation}</span>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </CardContent>

                            <CardFooter className="flex justify-end gap-2">
                                {!isSubmitted ? (
                                    <Button
                                        type="button"
                                        size="lg"
                                        disabled={!allAnswered}
                                        onClick={handleSubmitQuiz}
                                    >
                                        <SparklesIcon data-icon="inline-start" />
                                        Periksa Pemahaman Bacaan
                                    </Button>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => handleSelectStory(selectedStoryIdx)}
                                    >
                                        <RotateCcwIcon data-icon="inline-start" />
                                        Ulangi Kuis Cerita
                                    </Button>
                                )}
                            </CardFooter>
                        </Card>
                    </div>
                )}
            </AppLayout>
        </>
    );
}
