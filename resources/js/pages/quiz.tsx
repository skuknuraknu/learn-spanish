import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeftIcon,
    ArrowRightIcon,
    BookOpenIcon,
    FlameIcon,
    SparklesIcon,
    TrophyIcon,
    Volume2Icon,
    VolumeXIcon,
} from 'lucide-react';
import { useState } from 'react';

import { Flashcard } from '@/components/quiz/flashcard';
import { MatchingGame } from '@/components/quiz/matching-game';
import { MultipleChoiceQuiz } from '@/components/quiz/multiple-choice-quiz';
import { QuizSummary } from '@/components/quiz/quiz-summary';
import { SentenceBuilder } from '@/components/quiz/sentence-builder';
import { TypingPracticeSession } from '@/components/quiz/typing-quiz';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import AppLayout from '@/layouts/app-layout';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';
import type {
    AssessmentRating,
    QuestionType,
    QuizPageProps,
    QuizPracticeMode,
    QuizQuestion,
    UserAnswerRecord,
} from '@/types/quiz';

export default function Quiz({
    title,
    section,
    questions,
    grammarQuestions = [],
    sentenceBuilderQuestions = [],
    matchingPairs = [],
    typingQuestions = [],
    currentStreak,
}: QuizPageProps) {
    const [activeQuestions, setActiveQuestions] = useState<QuizQuestion[]>(questions);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [score, setScore] = useState(0);
    const [scoreBump, setScoreBump] = useState(false);
    const [userAnswers, setUserAnswers] = useState<Record<number, UserAnswerRecord>>({});
    const [isCompleted, setIsCompleted] = useState(false);
    const [currentAnswered, setCurrentAnswered] = useState(false);
    const [modeOverride, setModeOverride] = useState<QuizPracticeMode>('mixed');
    const [soundOn, setSoundOn] = useState(() => quizSound.isEnabled());

    const handleModeChange = (nextMode: QuizPracticeMode) => {
        quizSound.playClick();
        const switchingGrammar = (modeOverride === 'grammar') !== (nextMode === 'grammar');
        setModeOverride(nextMode);

        if (switchingGrammar) {
            setActiveQuestions(nextMode === 'grammar' ? grammarQuestions : questions);
            setCurrentIndex(0);
            setScore(0);
            setUserAnswers({});
            setIsCompleted(false);
            setCurrentAnswered(false);
        }
    };

    // Handle case where questions list is empty
    if (!activeQuestions || activeQuestions.length === 0) {
        return (
            <AppLayout title={title} description="Practice quiz and flashcards.">
                <Card className="mx-auto w-full max-w-xl text-center animate-card-enter">
                    <CardContent className="flex flex-col items-center gap-3 py-12">
                        <BookOpenIcon className="size-8 text-muted-foreground" aria-hidden="true" />
                        <h2 className="text-lg font-semibold">No Quiz Questions Available</h2>
                        <p className="text-sm text-muted-foreground">
                            This section does not have sentences ready for quiz mode yet.
                        </p>
                        <Button
                            onClick={() => router.visit(section ? `/learn/${section.id}` : '/modules')}
                            className="mt-2 transition-transform hover:-translate-y-0.5 active:scale-95"
                        >
                            Return to Learning
                        </Button>
                    </CardContent>
                </Card>
            </AppLayout>
        );
    }

    const currentQuestion = activeQuestions[currentIndex];
    const totalQuestions = activeQuestions.length;
    const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);

    // Determine current effective question type
    const effectiveType: QuestionType =
        modeOverride === 'grammar'
            ? 'multiple-choice'
            : modeOverride === 'mixed' ||
                modeOverride === 'matching' ||
                modeOverride === 'typing' ||
                modeOverride === 'sentence-builder'
              ? currentQuestion.question_type
              : modeOverride;

    const handleAnswerSubmitted = (isCorrect: boolean, selectedText: string, rating?: AssessmentRating) => {
        const points = isCorrect ? (rating === 'easy' ? 15 : 10) : 0;
        setScore((prev) => prev + points);

        if (points > 0) {
            setScoreBump(true);
            setTimeout(() => setScoreBump(false), 500);
        }

        setUserAnswers((prev) => ({
            ...prev,
            [currentQuestion.id]: {
                questionId: currentQuestion.id,
                sentenceId: currentQuestion.sentence_id,
                selected: selectedText,
                isCorrect,
                rating,
            },
        }));

        setCurrentAnswered(true);

        // For flashcard self-assessment, automatically step forward after brief pause
        if (effectiveType === 'flashcard') {
            setTimeout(() => {
                advanceToNext({
                    ...userAnswers,
                    [currentQuestion.id]: {
                        questionId: currentQuestion.id,
                        sentenceId: currentQuestion.sentence_id,
                        selected: selectedText,
                        isCorrect,
                        rating,
                    },
                });
            }, 350);
        }
    };

    const advanceToNext = (latestAnswers = userAnswers) => {
        quizSound.playClick();
        if (currentIndex < totalQuestions - 1) {
            setCurrentIndex((prev) => prev + 1);
            setCurrentAnswered(false);
        } else {
            finishQuiz(latestAnswers);
        }
    };

    const finishQuiz = (finalAnswers: Record<number, UserAnswerRecord>) => {
        setIsCompleted(true);

        // Submit quiz results asynchronously to backend to update user_sentence_progress & study_sessions
        const resultsPayload = Object.values(finalAnswers).map((item) => ({
            sentence_id: item.sentenceId,
            is_correct: item.isCorrect,
            rating: item.rating,
        }));

        const sessionMode =
            modeOverride === 'grammar'
                ? 'grammar'
                : modeOverride === 'flashcard'
                  ? 'flashcard'
                  : modeOverride === 'multiple-choice'
                    ? 'quiz'
                    : 'mixed';

        router.post(
            '/quiz/finish',
            {
                results: resultsPayload,
                score,
                mode: sessionMode,
                learning_section_id: section?.id ?? null,
            },
            {
                preserveScroll: true,
                preserveState: true,
            },
        );
    };

    const handleRetry = () => {
        setActiveQuestions(modeOverride === 'grammar' ? grammarQuestions : questions);
        setCurrentIndex(0);
        setScore(0);
        setUserAnswers({});
        setIsCompleted(false);
        setCurrentAnswered(false);
    };

    const handleReviewMistakes = () => {
        const mistakeSentenceIds = new Set(
            Object.values(userAnswers)
                .filter((ans) => !ans.isCorrect)
                .map((ans) => ans.sentenceId),
        );

        const sourcePool = modeOverride === 'grammar' ? grammarQuestions : questions;
        const mistakeQuestions = sourcePool.filter((q) => mistakeSentenceIds.has(q.sentence_id));

        if (mistakeQuestions.length > 0) {
            setActiveQuestions(mistakeQuestions);
            setCurrentIndex(0);
            setScore(0);
            setUserAnswers({});
            setIsCompleted(false);
            setCurrentAnswered(false);
        }
    };

    const toggleSound = () => {
        const next = quizSound.toggle();
        setSoundOn(next);
    };

    return (
        <>
            <Head title={`Quiz: ${title}`} />
            <AppLayout
                title={title}
                description={section ? `Section Practice: ${section.title}` : 'Spanish Practice & Comprehension Quiz'}
            >
                {/* Back to section link & Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href={section ? `/learn/${section.id}` : '/modules'}
                        className="group flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground sm:text-sm"
                    >
                        <ArrowLeftIcon className="size-4 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
                        {section ? `Back to ${section.title}` : 'Back to Modules'}
                    </Link>

                    {/* Controls: Sound Toggle + Mode Selector */}
                    <div className="flex items-center gap-2">
                        {/* Interactive Sound Effects Toggle */}
                        <Tooltip>
                            <TooltipTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={toggleSound}
                                        className={cn(
                                            'transition-all duration-200 hover:scale-105 active:scale-95',
                                            soundOn ? 'text-primary hover:bg-primary/10' : 'text-muted-foreground hover:bg-muted'
                                        )}
                                        aria-label={soundOn ? 'Nonaktifkan efek suara' : 'Aktifkan efek suara'}
                                    />
                                }
                            >
                                {soundOn ? <Volume2Icon className="size-4" /> : <VolumeXIcon className="size-4" />}
                            </TooltipTrigger>
                            <TooltipContent>
                                {soundOn ? 'Efek Suara: Aktif' : 'Efek Suara: Hening'}
                            </TooltipContent>
                        </Tooltip>

                        {/* Mode selector pills with smooth active states */}
                        {!isCompleted && (
                            <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-1 text-xs">
                                <button
                                    type="button"
                                    onClick={() => handleModeChange('mixed')}
                                    className={cn(
                                        'cursor-pointer rounded px-2.5 py-1 font-medium transition-all duration-200',
                                        modeOverride === 'mixed'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:bg-background/40 hover:text-foreground',
                                    )}
                                >
                                    Mixed
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleModeChange('multiple-choice')}
                                    className={cn(
                                        'cursor-pointer rounded px-2.5 py-1 font-medium transition-all duration-200',
                                        modeOverride === 'multiple-choice'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:bg-background/40 hover:text-foreground',
                                    )}
                                >
                                    Multiple Choice
                                </button>
                                {grammarQuestions.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => handleModeChange('grammar')}
                                        className={cn(
                                            'flex cursor-pointer items-center gap-1 rounded px-2.5 py-1 font-medium transition-all duration-200',
                                            modeOverride === 'grammar'
                                                ? 'bg-background text-primary shadow-xs'
                                                : 'text-muted-foreground hover:bg-background/40 hover:text-foreground',
                                        )}
                                    >
                                        <SparklesIcon className="size-3" aria-hidden="true" />
                                        Grammar Drill ({grammarQuestions.length})
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => handleModeChange('flashcard')}
                                    className={cn(
                                        'cursor-pointer rounded px-2.5 py-1 font-medium transition-all duration-200',
                                        modeOverride === 'flashcard'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:bg-background/40 hover:text-foreground',
                                    )}
                                >
                                    Flashcards
                                </button>
                                {sentenceBuilderQuestions.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => handleModeChange('sentence-builder')}
                                        className={cn(
                                            'cursor-pointer rounded px-2.5 py-1 font-medium transition-all duration-200',
                                            modeOverride === 'sentence-builder'
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:bg-background/40 hover:text-foreground',
                                        )}
                                    >
                                        Sentence Builder
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => handleModeChange('matching')}
                                    className={cn(
                                        'cursor-pointer rounded px-2.5 py-1 font-medium transition-all duration-200',
                                        modeOverride === 'matching'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:bg-background/40 hover:text-foreground',
                                    )}
                                >
                                    Matching Game
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleModeChange('typing')}
                                    className={cn(
                                        'cursor-pointer rounded px-2.5 py-1 font-medium transition-all duration-200',
                                        modeOverride === 'typing'
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:bg-background/40 hover:text-foreground',
                                    )}
                                >
                                    Typing
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {modeOverride === 'sentence-builder' ? (
                    <SentenceBuilder
                        questions={sentenceBuilderQuestions}
                        currentStreak={currentStreak}
                        onComplete={(payload) => {
                            if (payload.results.length === 0) {
                                return;
                            }
                            router.post(
                                '/quiz/finish',
                                {
                                    results: payload.results.map((r) => ({
                                        sentence_id: r.sentence_id,
                                        is_correct: r.is_correct,
                                        rating: r.rating,
                                    })),
                                    score: payload.score,
                                    mode: 'sentence_builder',
                                    accuracy: payload.accuracy,
                                    learning_section_id: section?.id ?? null,
                                },
                                {
                                    preserveScroll: true,
                                    preserveState: true,
                                },
                            );
                        }}
                        onReturnToLearn={() => router.visit(section ? `/learn/${section.id}` : '/modules')}
                    />
                ) : modeOverride === 'typing' ? (
                    <TypingPracticeSession
                        questions={typingQuestions}
                        currentStreak={currentStreak}
                        onComplete={(payload) => {
                            if (payload.records.length === 0) {
                                return;
                            }
                            const correctCount = payload.records.filter((r) => r.isCorrect).length;
                            const accuracy = Math.round((correctCount / payload.records.length) * 100);
                            router.post(
                                '/quiz/finish',
                                {
                                    results: payload.records.map((rec) => ({
                                        sentence_id: rec.sentenceId,
                                        is_correct: rec.isCorrect,
                                        rating: rec.isCorrect ? (rec.usedHint ? 'good' : 'easy') : 'hard',
                                    })),
                                    score: payload.score,
                                    mode: 'typing',
                                    accuracy,
                                    learning_section_id: section?.id ?? null,
                                },
                                {
                                    preserveScroll: true,
                                    preserveState: true,
                                },
                            );
                        }}
                        onReturnToLearn={() => router.visit(section ? `/learn/${section.id}` : '/modules')}
                    />
                ) : modeOverride === 'matching' ? (
                    <MatchingGame
                        pairs={matchingPairs}
                        onComplete={(payload) => {
                            if (payload.results.length === 0) {
                                return;
                            }
                            router.post(
                                '/quiz/finish',
                                {
                                    results: payload.results.map((r) => ({
                                        sentence_id: r.sentence_id,
                                        is_correct: r.is_correct,
                                        rating: r.rating,
                                    })),
                                    score: payload.score,
                                    mode: 'matching',
                                    accuracy: payload.accuracy,
                                    time_spent: payload.timeSpent,
                                    learning_section_id: section?.id ?? null,
                                },
                                {
                                    preserveScroll: true,
                                    preserveState: true,
                                },
                            );
                        }}
                        onReturnToLearn={() => router.visit(section ? `/learn/${section.id}` : '/modules')}
                    />
                ) : isCompleted ? (
                    <QuizSummary
                        totalQuestions={totalQuestions}
                        score={score}
                        streak={currentStreak}
                        userAnswers={userAnswers}
                        section={section}
                        onRetry={handleRetry}
                        onReviewMistakes={handleReviewMistakes}
                    />
                ) : (
                    <div className="flex flex-col gap-6">
                        {/* Progress and status header */}
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span className="font-semibold text-foreground">
                                    Question {currentIndex + 1} of {totalQuestions}
                                </span>
                                <div className="flex items-center gap-3">
                                    <span className="flex items-center gap-1 font-semibold text-orange-500 transition-transform hover:scale-105">
                                        <FlameIcon className="size-3.5 animate-pulse-subtle" aria-hidden="true" />
                                        {currentStreak}
                                    </span>
                                    <span
                                        className={cn(
                                            'flex items-center gap-1 font-semibold text-sky-600 transition-all duration-300',
                                            scoreBump && 'scale-125 text-emerald-600 animate-score-bump',
                                        )}
                                    >
                                        <TrophyIcon className="size-3.5" aria-hidden="true" />
                                        {score} pts
                                    </span>
                                </div>
                            </div>
                            <Progress value={progressPercent} aria-label="Quiz progress" />
                        </div>

                        {/* Interactive Question Display with smooth slideNext entrance */}
                        <div
                            key={`${currentQuestion.id}-${currentIndex}`}
                            className="animate-slide-next transition-all duration-300"
                        >
                            {effectiveType === 'flashcard' ? (
                                <Flashcard
                                    question={currentQuestion}
                                    onAssess={(isCorrect, rating) =>
                                        handleAnswerSubmitted(isCorrect, rating, rating)
                                    }
                                />
                            ) : (
                                <MultipleChoiceQuiz
                                    question={currentQuestion}
                                    onSelectAnswer={(isCorrect, option) =>
                                        handleAnswerSubmitted(isCorrect, option)
                                    }
                                />
                            )}
                        </div>

                        {/* Navigation controls for Multiple Choice with smooth button hover */}
                        {effectiveType === 'multiple-choice' && (
                            <div className="flex items-center justify-end">
                                <Button
                                    onClick={() => advanceToNext()}
                                    disabled={!currentAnswered}
                                    size="lg"
                                    className={cn(
                                        'group gap-2 transition-all duration-200',
                                        currentAnswered && 'hover:-translate-y-0.5 hover:shadow-md active:scale-95 shadow-xs',
                                    )}
                                >
                                    <span>{currentIndex === totalQuestions - 1 ? 'Selesaikan Kuis' : 'Pertanyaan Selanjutnya'}</span>
                                    <ArrowRightIcon
                                        className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                                        aria-hidden="true"
                                    />
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </AppLayout>
        </>
    );
}
