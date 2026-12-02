import { MicIcon, MicOffIcon, RotateCcwIcon, SparklesIcon, Volume2Icon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { speak } from '@/components/learning/sentence-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { quizSound } from '@/lib/quiz-sound';
import { cn } from '@/lib/utils';
import type { SpanishAccent } from '@/types/settings';

interface SpeechRecognitionAlternativeLike {
    transcript: string;
    confidence: number;
}

interface SpeechRecognitionResultLike {
    isFinal: boolean;
    0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
    results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    onresult: ((event: SpeechRecognitionEventLike) => void) | null;
    onerror: (() => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
    if (typeof window === 'undefined') {
        return null;
    }
    const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionConstructor;
        webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function cleanWord(word: string): string {
    return word
        .toLocaleLowerCase('es')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[¿?¡!.,;:"'()]/g, '')
        .trim();
}

export interface SpeakingPracticeProps {
    sentence: string;
    accent?: SpanishAccent;
}

export function SpeakingPractice({ sentence, accent = 'es-ES' }: SpeakingPracticeProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [hasEvaluated, setHasEvaluated] = useState(false);
    const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

    const isSupported = typeof window !== 'undefined' && getSpeechRecognitionConstructor() !== null;

    const targetWords = sentence.split(/\s+/).filter(Boolean);
    const spokenTokens = transcript
        .split(/\s+/)
        .map(cleanWord)
        .filter(Boolean);

    const wordMatches = targetWords.map((word) => {
        const cleaned = cleanWord(word);
        return cleaned.length > 0 && spokenTokens.includes(cleaned);
    });

    const matchedCount = wordMatches.filter(Boolean).length;
    const accuracyScore =
        targetWords.length > 0 ? Math.round((matchedCount / targetWords.length) * 100) : 0;

    useEffect(() => {
        return () => {
            recognitionRef.current?.stop();
        };
    }, []);

    // Reset when sentence changes
    useEffect(() => {
        recognitionRef.current?.stop();
        setIsListening(false);
        setTranscript('');
        setHasEvaluated(false);
    }, [sentence]);

    const handleToggleListening = () => {
        const Recognition = getSpeechRecognitionConstructor();
        if (!Recognition) {
            return;
        }

        if (isListening) {
            recognitionRef.current?.stop();
            setIsListening(false);
            return;
        }

        quizSound.playClick();
        setTranscript('');
        setHasEvaluated(false);

        const recognition = new Recognition();
        recognition.lang = accent;
        recognition.interimResults = true;
        recognition.continuous = false;

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
            const parts: string[] = [];
            for (let i = 0; i < event.results.length; i++) {
                parts.push(event.results[i][0].transcript);
            }
            const combined = parts.join(' ').trim();
            setTranscript(combined);
            setHasEvaluated(true);
        };

        recognition.onerror = () => {
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        recognitionRef.current = recognition;
        setIsListening(true);
        recognition.start();
    };

    const handleReset = () => {
        recognitionRef.current?.stop();
        setIsListening(false);
        setTranscript('');
        setHasEvaluated(false);
    };

    if (!isOpen) {
        return (
            <div className="pt-1">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        quizSound.playClick();
                        setIsOpen(true);
                    }}
                    className="gap-1.5 text-xs"
                >
                    <MicIcon className="size-3.5 text-primary" aria-hidden="true" />
                    Latih Pengucapan (Speaking)
                </Button>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3 rounded-xl border bg-background/80 p-3.5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="gap-1">
                        <MicIcon className="size-3 text-primary" aria-hidden="true" />
                        Speaking & Shadowing ({accent === 'es-MX' ? 'LatAm' : 'España'})
                    </Badge>
                    {hasEvaluated && (
                        <Badge
                            variant={accuracyScore >= 80 ? 'default' : 'outline'}
                            className={cn(
                                'tabular-nums',
                                accuracyScore >= 80 && 'bg-emerald-600 text-white',
                            )}
                        >
                            Skor Pelafalan: {accuracyScore}%
                        </Badge>
                    )}
                </div>
                <div className="flex items-center gap-1.5">
                    <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => speak(sentence, { rate: 0.65, lang: accent })}
                    >
                        <Volume2Icon data-icon="inline-start" />
                        Contoh Lambat
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setIsOpen(false)}
                    >
                        Tutup
                    </Button>
                </div>
            </div>

            {/* Word-by-word pronunciation highlight */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-muted/30 p-3">
                {targetWords.map((word, idx) => {
                    const isMatched = hasEvaluated && wordMatches[idx];
                    const isMissed = hasEvaluated && !wordMatches[idx];

                    return (
                        <span
                            key={`${word}-${idx}`}
                            lang="es"
                            className={cn(
                                'rounded-md px-2 py-0.5 font-heading text-base font-semibold transition-colors',
                                !hasEvaluated && 'bg-card text-foreground ring-1 ring-border',
                                isMatched &&
                                    'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300',
                                isMissed &&
                                    'bg-rose-500/10 text-rose-700 ring-1 ring-rose-500/30 dark:text-rose-300',
                            )}
                        >
                            {word}
                        </span>
                    );
                })}
            </div>

            {isSupported ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant={isListening ? 'destructive' : 'default'}
                            onClick={handleToggleListening}
                            className="gap-1.5"
                        >
                            {isListening ? (
                                <>
                                    <MicOffIcon className="size-3.5 animate-pulse" aria-hidden="true" />
                                    Berhenti Merekam
                                </>
                            ) : (
                                <>
                                    <MicIcon className="size-3.5" aria-hidden="true" />
                                    {hasEvaluated ? 'Ucapkan Ulang' : 'Mulai Ucapkan'}
                                </>
                            )}
                        </Button>
                        {hasEvaluated && (
                            <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                                <RotateCcwIcon data-icon="inline-start" />
                                Reset
                            </Button>
                        )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                        {isListening
                            ? 'Mendengarkan... ucapkan kalimat bahasa Spanyol di atas.'
                            : transcript
                              ? `Terdeteksi: "${transcript}"`
                              : 'Klik tombol mikrofon lalu ucapkan kalimat dengan jelas.'}
                    </span>
                </div>
            ) : (
                <div className="flex flex-col gap-2">
                    <span className="text-xs text-muted-foreground">
                        Browser ini tidak mendukung Web Speech Recognition langsung. Gunakan simulasi transkrip di bawah untuk menguji pencocokan pelafalan:
                    </span>
                    <div className="flex items-center gap-2">
                        <Input
                            type="text"
                            value={transcript}
                            onChange={(e) => {
                                setTranscript(e.target.value);
                                setHasEvaluated(e.target.value.trim().length > 0);
                            }}
                            placeholder="Ketik/simulasikan kalimat yang diucapkan..."
                            className="h-8 text-xs"
                        />
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                                setTranscript(sentence);
                                setHasEvaluated(true);
                                quizSound.playCorrect();
                            }}
                        >
                            <SparklesIcon data-icon="inline-start" />
                            Uji Lafal Sempurna
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
