import { usePage } from '@inertiajs/react';
import { QuoteIcon, Volume2Icon } from 'lucide-react';
import { useState } from 'react';

import { speak } from '@/components/learning/sentence-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

export interface MarqueeQuote {
    id?: number;
    es: string;
    en: string;
    author?: string | null;
}

const FALLBACK_QUOTES: MarqueeQuote[] = [
    { es: 'Poco a poco se va lejos.', en: 'Little by little, one goes far.', author: 'Proverbio' },
    { es: 'Quien la sigue, la consigue.', en: 'Whoever keeps at it, gets it.', author: 'Proverbio' },
    { es: 'Querer es poder.', en: 'Where there is a will, there is a way.', author: 'Proverbio' },
    { es: 'Al mal tiempo, buena cara.', en: 'Face hard times with a smile.', author: 'Proverbio' },
    { es: 'La práctica hace al maestro.', en: 'Practice makes the master.', author: 'Proverbio' },
    { es: 'Nunca es tarde para aprender.', en: 'It is never too late to learn.', author: null },
];

function QuoteList({
    quotes,
    onSelect,
    hidden = false,
}: {
    quotes: MarqueeQuote[];
    onSelect: (quote: MarqueeQuote) => void;
    hidden?: boolean;
}) {
    return (
        <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
            {quotes.map((q) => (
                <li key={q.id ?? q.es} className="flex items-center px-4">
                    <button
                        type="button"
                        tabIndex={hidden ? -1 : 0}
                        onClick={() => onSelect(q)}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-0.5 text-sm whitespace-nowrap transition-colors hover:bg-background/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                        <QuoteIcon className="size-3.5 text-primary" aria-hidden="true" />
                        <span lang="es" className="font-medium">
                            {q.es}
                        </span>
                        <span className="text-muted-foreground">· {q.en}</span>
                    </button>
                </li>
            ))}
        </ul>
    );
}

/** Full-width infinite marquee of Spanish motivational quotes from the database. Click any quote to inspect & listen. */
export function MotivationMarquee() {
    const pageQuotes = (usePage().props as { quotes?: MarqueeQuote[] }).quotes;
    const quotes = pageQuotes && pageQuotes.length > 0 ? pageQuotes : FALLBACK_QUOTES;
    const [selectedQuote, setSelectedQuote] = useState<MarqueeQuote | null>(null);

    return (
        <>
            <div
                role="region"
                aria-label="Motivational quotes"
                className="group relative flex h-9 w-full shrink-0 items-center overflow-hidden border-b bg-muted/60 [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]"
            >
                <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused] motion-reduce:animate-none">
                    <QuoteList quotes={quotes} onSelect={setSelectedQuote} />
                    <QuoteList quotes={quotes} onSelect={setSelectedQuote} hidden />
                </div>
            </div>

            <Dialog open={selectedQuote !== null} onOpenChange={(open) => !open && setSelectedQuote(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="gap-1">
                                <QuoteIcon className="size-3 text-primary" aria-hidden="true" />
                                Pepatah Spanyol
                            </Badge>
                            {selectedQuote?.author && (
                                <Badge variant="outline">{selectedQuote.author}</Badge>
                            )}
                        </div>
                        <DialogTitle lang="es" className="pt-2 font-heading text-xl leading-snug">
                            &ldquo;{selectedQuote?.es}&rdquo;
                        </DialogTitle>
                        <DialogDescription className="pt-1 text-sm">
                            {selectedQuote?.en}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="sm:justify-between">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => selectedQuote && speak(selectedQuote.es)}
                        >
                            <Volume2Icon data-icon="inline-start" aria-hidden="true" />
                            Dengarkan Pelafalan
                        </Button>
                        <Button type="button" onClick={() => setSelectedQuote(null)}>
                            Tutup
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
