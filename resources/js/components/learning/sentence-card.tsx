import { router, usePage } from '@inertiajs/react';
import { GaugeIcon, GlobeIcon, Volume2Icon } from 'lucide-react';
import { useState } from 'react';

import { SpeakingPractice } from '@/components/learning/speaking-practice';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { SentenceLearningProps } from '@/types/learning';
import type { LearningPreferences, SpanishAccent } from '@/types/settings';

const ACCENT_STORAGE_KEY = 'spanish_speech_accent';

export interface SpeakOptions {
    rate?: number;
    lang?: SpanishAccent;
}

export function getSavedAccent(fallback: SpanishAccent = 'es-ES'): SpanishAccent {
    if (typeof window === 'undefined') {
        return fallback;
    }
    const stored = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    return stored === 'es-MX' || stored === 'es-ES' ? stored : fallback;
}

export function speak(text: string, options?: SpeakOptions) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = options?.lang ?? getSavedAccent('es-ES');
    utterance.rate = options?.rate ?? 0.9;
    window.speechSynthesis.speak(utterance);
}

type Props = Pick<SentenceLearningProps, 'sentence' | 'translation' | 'difficulty' | 'grammarCategory'>;

export function SentenceCard({ sentence, translation, difficulty, grammarCategory }: Props) {
    const preferences = (usePage().props as { preferences?: LearningPreferences }).preferences;
    const isLargeFont = preferences?.fontSize === 'large';
    const [accent, setAccent] = useState<SpanishAccent>(
        () => preferences?.speechAccent ?? getSavedAccent('es-ES'),
    );

    const toggleAccent = () => {
        const next: SpanishAccent = accent === 'es-ES' ? 'es-MX' : 'es-ES';
        setAccent(next);
        if (typeof window !== 'undefined') {
            window.localStorage.setItem(ACCENT_STORAGE_KEY, next);
        }
        router.post(
            '/settings/preferences',
            { speechAccent: next },
            { preserveScroll: true, preserveState: true },
        );
        speak(sentence, { lang: next, rate: 0.9 });
    };

    return (
        <Card className="bg-primary/5">
            <CardContent className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="capitalize">
                            {difficulty}
                        </Badge>
                        {grammarCategory && <Badge variant="outline">{grammarCategory}</Badge>}
                    </div>

                    {/* Audio Controls: Normal, Slow (0.65x), and Accent Toggle (es-ES / es-MX) */}
                    <div className="flex items-center gap-1.5">
                        <Tooltip>
                            <TooltipTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        onClick={toggleAccent}
                                        className="gap-1 text-xs text-muted-foreground hover:text-foreground"
                                        aria-label="Ubah aksen pelafalan Spanyol"
                                    />
                                }
                            >
                                <GlobeIcon className="size-3.5" aria-hidden="true" />
                                <span>{accent === 'es-MX' ? 'ES-MX (LatAm)' : 'ES-ES (España)'}</span>
                            </TooltipTrigger>
                            <TooltipContent>Klik untuk ganti aksen (Spanyol Eropa vs Amerika Latin)</TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        onClick={() => speak(sentence, { rate: 0.65, lang: accent })}
                                        aria-label="Dengarkan dengan kecepatan lambat"
                                        className="gap-1"
                                    />
                                }
                            >
                                <GaugeIcon className="size-3.5" aria-hidden="true" />
                                <span>Lambat (0.65x)</span>
                            </TooltipTrigger>
                            <TooltipContent>Putar perlahan (0.65x)</TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon-sm"
                                        className="shrink-0"
                                        aria-label="Listen to sentence"
                                        onClick={() => speak(sentence, { rate: 0.9, lang: accent })}
                                    />
                                }
                            >
                                <Volume2Icon className="size-4" aria-hidden="true" />
                            </TooltipTrigger>
                            <TooltipContent>Putar kecepatan normal</TooltipContent>
                        </Tooltip>
                    </div>
                </div>

                <div className="flex items-start justify-between gap-3">
                    <p
                        lang="es"
                        className={cn(
                            'font-heading leading-tight font-semibold text-balance',
                            isLargeFont ? 'text-3xl sm:text-5xl' : 'text-2xl sm:text-4xl',
                        )}
                    >
                        {sentence}
                    </p>
                </div>
                <p className={cn('text-muted-foreground', isLargeFont ? 'text-lg sm:text-xl' : 'text-base sm:text-lg')}>
                    {translation}
                </p>

                {/* Interactive Speaking & Shadowing Practice */}
                <SpeakingPractice sentence={sentence} accent={accent} />
            </CardContent>
        </Card>
    );
}
