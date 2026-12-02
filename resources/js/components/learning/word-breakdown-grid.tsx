import { InfoIcon, Volume2Icon } from 'lucide-react';

import { PartOfSpeechBadge } from '@/components/learning/part-of-speech-badge';
import { speak } from '@/components/learning/sentence-card';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import type { WordBreakdown } from '@/types/learning';

function WordItem({ item }: { item: WordBreakdown }) {
    const hasDetails = Boolean(item.grammarNotes || item.root);

    const body = (
        <>
            <div className="flex w-full items-start justify-between gap-2">
                <span lang="es" className="text-lg font-bold">
                    {item.word}
                </span>
                <div className="flex items-center gap-1">
                    <span
                        role="button"
                        tabIndex={0}
                        aria-label={`Dengarkan kata ${item.word}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            speak(item.word);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.stopPropagation();
                                speak(item.word);
                            }
                        }}
                        className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background/80 hover:text-primary"
                    >
                        <Volume2Icon className="size-3.5" aria-hidden="true" />
                    </span>
                    {hasDetails && <InfoIcon className="size-4 text-muted-foreground" aria-hidden="true" />}
                </div>
            </div>
            <PartOfSpeechBadge partOfSpeech={item.partOfSpeech} />
            <span className="text-sm text-muted-foreground">{item.translation}</span>
        </>
    );

    const classes =
        'flex h-full w-full flex-col items-start gap-2 rounded-xl bg-card p-3 text-left ring-1 ring-foreground/10 transition-colors';

    if (!hasDetails) {
        return <div className={classes}>{body}</div>;
    }

    return (
        <Popover>
            <PopoverTrigger
                className={`${classes} cursor-pointer hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`}
                aria-label={`${item.word}: ${item.translation}. Show grammar details`}
            >
                {body}
            </PopoverTrigger>
            <PopoverContent>
                <PopoverHeader>
                    <div className="flex items-center justify-between gap-2">
                        <PopoverTitle lang="es">{item.word}</PopoverTitle>
                        <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() => speak(item.word)}
                        >
                            <Volume2Icon data-icon="inline-start" />
                            Putar
                        </Button>
                    </div>
                    {item.root && (
                        <PopoverDescription>
                            Root form: <span lang="es" className="font-medium text-foreground">{item.root}</span>
                        </PopoverDescription>
                    )}
                </PopoverHeader>
                {item.grammarNotes && <p className="text-sm">{item.grammarNotes}</p>}
            </PopoverContent>
        </Popover>
    );
}

export function WordBreakdownGrid({ words }: { words: WordBreakdown[] }) {
    return (
        <section aria-labelledby="word-breakdown-title" className="flex flex-col gap-3">
            <div>
                <h2 id="word-breakdown-title" className="font-heading text-lg font-semibold">
                    Word Breakdown
                </h2>
                <p lang="es" className="text-sm text-muted-foreground">
                    Análisis de Palabras · tap a word for grammar details or click the speaker icon to listen
                </p>
            </div>
            {words.length === 0 ? (
                <p className="text-sm text-muted-foreground">No word breakdown available.</p>
            ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {words.map((item, i) => (
                        <li key={`${item.word}-${i}`}>
                            <WordItem item={item} />
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
