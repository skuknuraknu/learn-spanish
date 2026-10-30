import type { QuizSectionContext } from './quiz';

export type CardLanguage = 'es' | 'id';

export type CardStatus = 'idle' | 'selected' | 'matched' | 'wrong';

export type MatchingDifficulty = 'easy' | 'normal' | 'hard';

export interface MatchingWordPair {
    id: number;
    sentence_id: number;
    spanish: string;
    indonesian: string;
    part_of_speech?: string;
    grammar_notes?: string | null;
    example_sentence?: string | null;
}

export interface MatchingCardItem {
    /** Unique identifier for the card in the deck (e.g., "pair-12-es") */
    uid: string;
    /** ID of the MatchingWordPair this card belongs to */
    pairId: number;
    /** Associated sentence_id for progress tracking */
    sentenceId: number;
    /** Displayed text (Spanish word or Indonesian meaning) */
    text: string;
    /** Language of this specific card */
    language: CardLanguage;
    /** Current visual/interactive status of the card */
    status: CardStatus;
    /** Optional part of speech label */
    partOfSpeech?: string;
    /** Optional grammar note shown on review */
    grammarNotes?: string | null;
}

export interface MatchingDifficultyConfig {
    label: string;
    pairsCount: number;
    timeSeconds: number;
    maxLives: number;
    basePoints: number;
}

export interface MatchingGameResultPayload {
    sentence_id: number;
    is_correct: boolean;
    rating?: 'hard' | 'good' | 'easy';
}

export interface MatchingGamePageProps {
    title: string;
    section?: QuizSectionContext | null;
    pairs: MatchingWordPair[];
    currentStreak: number;
}

