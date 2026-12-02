import type { QuizSectionContext } from './quiz';

export type TypingSubMode = 'full' | 'cloze' | 'dictation';

export type TypingValidationStatus = 'idle' | 'correct' | 'almost-correct' | 'wrong';

export interface TypingQuestionItem {
    id: number;
    sentence_id: number;
    /** Full Spanish sentence (target answer for 'full' mode) */
    spanish_text: string;
    /** Translation / meaning shown as the prompt */
    translation: string;
    /** Sentence with the target word blanked out with "____" for 'cloze' mode */
    cloze_sentence: string;
    /** Target missing Spanish word for 'cloze' mode */
    cloze_answer: string;
    /** Hint for the missing word (e.g. literal translation + part of speech) */
    cloze_hint?: string | null;
    /** Optional word breakdown hint for the full sentence */
    word_breakdown_hint?: string | null;
    /** Grammar explanation */
    grammar_notes?: string | null;
    category?: string | null;
    difficulty?: string;
}

export interface TypingFormState {
    userInput: string;
    subMode: TypingSubMode;
    status: TypingValidationStatus;
    isSubmitted: boolean;
    usedHint: boolean;
    accentWarning: string | null;
}

export interface TypingAnswerRecord {
    questionId: number;
    sentenceId: number;
    promptText: string;
    expectedAnswer: string;
    submittedAnswer: string;
    isCorrect: boolean;
    subMode: TypingSubMode;
    usedHint: boolean;
}

export interface TypingPracticePageProps {
    title: string;
    section?: QuizSectionContext | null;
    questions: TypingQuestionItem[];
    currentStreak: number;
}

