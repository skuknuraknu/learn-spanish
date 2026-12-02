import type { MatchingWordPair } from './matching-game';
import type { TypingQuestionItem } from './typing-practice';

export type QuestionType = 'multiple-choice' | 'flashcard';
export type QuizPracticeMode =
    | 'mixed'
    | QuestionType
    | 'grammar'
    | 'sentence-builder'
    | 'matching'
    | 'typing';
export type AssessmentRating = 'hard' | 'good' | 'easy';

export interface FlashcardItem {
    id: number;
    sentence_id?: number;
    spanish_text: string;
    translation: string;
    word_breakdown_hint?: string;
    audio_url?: string | null;
    grammar_notes?: string | null;
    difficulty?: string;
}

export interface QuizQuestion {
    id: number;
    sentence_id: number;
    question_type: QuestionType;
    is_grammar_drill?: boolean;
    prompt: string;
    spanish_text: string;
    options: string[];
    correct_answer: string;
    explanation?: string;
    word_breakdown_hint?: string;
    category?: string;
    difficulty?: string;
    full_sentence?: string | null;
}

export interface SentenceBuilderQuestionItem {
    id: number;
    sentence_id: number;
    spanish_text: string;
    translation: string;
    tokens: string[];
    word_bank: string[];
    word_breakdown_hint?: string | null;
    category?: string | null;
    difficulty: string;
}

export interface UserAnswerRecord {
    questionId: number;
    sentenceId: number;
    selected: string;
    isCorrect: boolean;
    rating?: AssessmentRating;
}

export interface QuizState {
    currentIndex: number;
    score: number;
    streak: number;
    userAnswers: Record<number, UserAnswerRecord>;
    isCompleted: boolean;
}

export interface QuizSectionContext {
    id: number;
    title: string;
    moduleTitle: string;
}

export interface QuizPageProps {
    title: string;
    section?: QuizSectionContext | null;
    questions: QuizQuestion[];
    grammarQuestions?: QuizQuestion[];
    sentenceBuilderQuestions?: SentenceBuilderQuestionItem[];
    matchingPairs?: MatchingWordPair[];
    typingQuestions?: TypingQuestionItem[];
    currentStreak: number;
    isBookmarkedDeck?: boolean;
    bookmarkedCount?: number;
}
