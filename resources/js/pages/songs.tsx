import { Head } from '@inertiajs/react';
import { ArrowUpRightIcon, BookOpenIcon, CheckCircle2Icon, PencilIcon, RotateCcwIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import AppLayout from '@/layouts/app-layout';
import { gsap, MOTION, useGSAP } from '@/lib/gsap';
import { createLyricPrompts, normalizeLyricAnswer, parseBilingualLyrics, type LyricPair, type LyricPrompt } from '@/lib/lyrics';
import { cn } from '@/lib/utils';

const SONGS = [
    {
        id: 'iris',
        title: 'Iris',
        artist: 'Goo Goo Dolls',
        hasTranslatedTitle: false,
        source: 'https://music.apple.com/us/song/329935736',
    },
    {
        id: 'great-expectation',
        title: 'Great Expectation',
        artist: 'SIENNA SPIRO',
        hasTranslatedTitle: true,
        source: 'https://music.apple.com/us/song/6769552411',
    },
] as const;

type Song = (typeof SONGS)[number];
type SongLyrics = ReturnType<typeof parseBilingualLyrics>;
type Feedback = 'incorrect' | 'correct' | 'revealed';

function BilingualLyrics({ stanzas }: { stanzas: LyricPair[][] }) {
    const scope = useRef<HTMLDivElement>(null);

    useGSAP(() => {
        const motion = gsap.matchMedia();
        motion.add('(prefers-reduced-motion: no-preference)', () => {
            gsap.from('[data-lyric-stanza]', {
                opacity: 0,
                y: MOTION.distance,
                duration: MOTION.duration,
                ease: MOTION.ease,
                stagger: { amount: 0.3 },
            });
        });
        return () => motion.revert();
    }, { scope });

    return (
        <div ref={scope} className="flex flex-col gap-5">
            <div className="px-3 text-xs font-medium text-muted-foreground sm:hidden">
                Lirik Inggris · Terjemahan Spanyol
            </div>
            <div className="hidden grid-cols-2 gap-4 px-3 text-xs font-medium text-muted-foreground sm:grid">
                <span>Lirik asli · Inggris</span>
                <span>Terjemahan · Spanyol</span>
            </div>
            {stanzas.map((stanza, stanzaIndex) => (
                <div key={stanzaIndex} data-lyric-stanza className="rounded-xl border bg-muted/25 p-1">
                    {stanza.map(({ english, spanish }, lineIndex) => (
                        <div key={lineIndex} className="group grid gap-0.5 rounded-lg px-3 py-2.5 hover:bg-primary/8 motion-safe:transition-colors sm:grid-cols-2 sm:gap-4">
                            <p lang="en" className="wrap-anywhere leading-relaxed font-medium group-hover:text-primary motion-safe:transition motion-safe:group-hover:translate-x-1 sm:text-base">
                                {english}
                            </p>
                            <p lang="es" className="wrap-anywhere leading-relaxed text-muted-foreground group-hover:text-foreground motion-safe:transition motion-safe:group-hover:translate-x-1 sm:text-base">
                                {spanish}
                            </p>
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}

function LyricPractice({ prompts, active }: { prompts: LyricPrompt[]; active: boolean }) {
    const [position, setPosition] = useState(0);
    const [correct, setCorrect] = useState(0);
    const [answer, setAnswer] = useState('');
    const [feedback, setFeedback] = useState<Feedback | null>(null);
    const [hint, setHint] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const summary = useRef<HTMLHeadingElement>(null);
    const answerId = useId();
    const prompt = prompts[position];
    const resolved = feedback === 'correct' || feedback === 'revealed';

    useEffect(() => {
        if (active) (input.current ?? summary.current)?.focus();
    }, [active, position]);

    function checkAnswer(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!prompt || !answer.trim() || resolved) return;

        if (normalizeLyricAnswer(answer) === normalizeLyricAnswer(prompt.answer)) {
            setFeedback('correct');
        } else {
            setFeedback('incorrect');
        }
    }

    function next() {
        setCorrect(correct + Number(feedback === 'correct'));
        setPosition(position + 1);
        setAnswer('');
        setFeedback(null);
        setHint(false);
    }

    if (!prompt) {
        return (
            <div className="flex flex-col items-start gap-3 rounded-lg border bg-muted/35 p-4 sm:p-6">
                <CheckCircle2Icon className="size-6 text-primary" aria-hidden="true" />
                <h3 ref={summary} tabIndex={-1} className="text-lg font-semibold focus:outline-none">Latihan selesai</h3>
                <p className="text-sm text-muted-foreground">{correct} dari {prompts.length} kata dijawab dengan benar.</p>
                <Button type="button" variant="outline" onClick={() => { setPosition(0); setCorrect(0); }}>
                    <RotateCcwIcon aria-hidden="true" /> Ulangi latihan
                </Button>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
                <span className="text-sm text-muted-foreground">Baris {position + 1} dari {prompts.length}</span>
                <Progress value={((position + Number(resolved)) / prompts.length) * 100} aria-label="Progres latihan lirik" />
            </div>
            <p lang="en" className="wrap-anywhere rounded-lg border bg-muted/35 p-4 text-lg leading-relaxed font-medium whitespace-pre-wrap sm:p-6 sm:text-xl">
                {prompt.before}
                {resolved ? (
                    <strong className="rounded-sm bg-primary/10 px-1 text-primary">{prompt.answer}</strong>
                ) : (
                    <>
                        <span aria-hidden="true" className="inline-block min-w-14 border-b-2 border-dashed border-primary align-baseline">&nbsp;</span>
                        <span className="sr-only">[missing word]</span>
                    </>
                )}
                {prompt.after}
            </p>
            <form onSubmit={checkAnswer} className="flex flex-col gap-3">
                {!resolved && (
                    <div className="flex flex-col gap-2">
                        <Label htmlFor={answerId}>Kata yang hilang</Label>
                        <Input
                            ref={input}
                            id={answerId}
                            lang="en"
                            value={answer}
                            onChange={(event) => { setAnswer(event.target.value); setFeedback(null); }}
                            autoComplete="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            aria-invalid={feedback === 'incorrect'}
                            aria-describedby={`${answerId}-feedback`}
                        />
                    </div>
                )}
                <div id={`${answerId}-feedback`} role="status" className="text-sm">
                    {hint && !resolved && <p>Huruf pertama <strong lang="en">{Array.from(prompt.answer)[0]}</strong>.</p>}
                    {feedback === 'incorrect' && <p className="text-destructive">Belum tepat. Coba lagi atau lihat jawabannya.</p>}
                    {feedback === 'correct' && <p className="font-medium text-primary">Jawaban benar.</p>}
                    {feedback === 'revealed' && <p>Jawabannya <strong lang="en">{prompt.answer}</strong>.</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                    {resolved ? (
                        <Button type="button" onClick={next}>{position + 1 === prompts.length ? 'Lihat hasil' : 'Baris berikutnya'}</Button>
                    ) : (
                        <>
                            <Button type="submit" disabled={!answer.trim()}>Periksa</Button>
                            <Button type="button" variant="outline" onClick={() => setHint(true)} disabled={hint}>Petunjuk</Button>
                            <Button type="button" variant="ghost" onClick={() => setFeedback('revealed')}>Lihat jawaban</Button>
                        </>
                    )}
                </div>
            </form>
        </div>
    );
}

function SongLesson({ song }: { song: Song }) {
    const heading = useRef<HTMLDivElement>(null);
    const [songLyrics, setSongLyrics] = useState<SongLyrics | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [loadAttempt, setLoadAttempt] = useState(0);
    const storageKey = `spanish.song-lyrics.${song.id}`;
    const [customLyrics, setCustomLyrics] = useState(() => {
        try {
            return window.localStorage.getItem(storageKey) ?? '';
        } catch {
            return '';
        }
    });
    const [draft, setDraft] = useState('');
    const [editing, setEditing] = useState(false);
    const [mode, setMode] = useState<'read' | 'practice'>('read');
    const [practiceSource, setPracticeSource] = useState<'song' | 'personal'>('song');
    const [storageUnavailable, setStorageUnavailable] = useState(false);
    const [editorError, setEditorError] = useState('');
    const editorId = useId();
    const lyrics = practiceSource === 'personal'
        ? customLyrics
        : songLyrics?.stanzas.flatMap((stanza) => stanza.map((pair) => pair.english)).join('\n') ?? '';
    const prompts = createLyricPrompts(lyrics);

    useEffect(() => {
        const controller = new AbortController();

        async function loadLyrics() {
            try {
                const response = await fetch(`/assets/lyrics/${song.id}.txt`, { signal: controller.signal });
                if (!response.ok) throw new Error('Lyrics could not be loaded');

                const text = await response.text();
                if (!controller.signal.aborted) setSongLyrics(parseBilingualLyrics(text, song.hasTranslatedTitle));
            } catch {
                if (!controller.signal.aborted) setLoadFailed(true);
            }
        }

        void loadLyrics();
        return () => controller.abort();
    }, [song.id, song.hasTranslatedTitle, loadAttempt]);

    useGSAP(() => {
        const motion = gsap.matchMedia();
        motion.add('(prefers-reduced-motion: no-preference)', () => {
            gsap.from('[data-song-intro]', {
                opacity: 0,
                y: MOTION.distance,
                duration: MOTION.duration,
                ease: MOTION.ease,
                stagger: MOTION.stagger,
            });
        });
        return () => motion.revert();
    }, { scope: heading });

    function editLyrics() {
        setDraft(customLyrics);
        setEditorError('');
        setEditing(true);
    }

    function saveLyrics(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const text = draft.trim();
        if (text && createLyricPrompts(text).length === 0) {
            setEditorError('Masukkan setidaknya satu baris yang berisi kata.');
            return;
        }

        try {
            if (text) window.localStorage.setItem(storageKey, text);
            else window.localStorage.removeItem(storageKey);
            setStorageUnavailable(false);
        } catch {
            setStorageUnavailable(true);
        }

        setCustomLyrics(text);
        setEditing(false);
        setPracticeSource(text ? 'personal' : 'song');
    }

    return (
        <Card className="[--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(7)]">
            <CardHeader ref={heading} className="gap-5 border-b">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-4 sm:gap-6">
                        <div data-song-intro className="group size-24 shrink-0 overflow-hidden rounded-xl bg-muted sm:size-36">
                            <img
                                src={`/assets/lyrics/${song.id}.jpg`}
                                alt={`Sampul ${song.title}`}
                                width={544}
                                height={544}
                                className="size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
                            />
                        </div>
                        <div className="flex min-w-0 flex-col gap-1">
                            <h2 data-song-intro className="font-heading text-2xl font-semibold tracking-tight sm:text-4xl">{song.title}</h2>
                            <p data-song-intro className="text-sm text-muted-foreground">{song.artist}</p>
                            {songLyrics?.translatedTitle && (
                                <p lang="es" className="text-sm text-muted-foreground">{songLyrics.translatedTitle}</p>
                            )}
                        </div>
                    </div>
                    <a
                        href={song.source}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                        Sumber lirik <ArrowUpRightIcon aria-hidden="true" />
                    </a>
                </div>
                {!editing && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div role="group" aria-label="Mode belajar" className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
                            <Button type="button" variant={mode === 'read' ? 'default' : 'ghost'} aria-pressed={mode === 'read'} onClick={() => setMode('read')}>
                                <BookOpenIcon aria-hidden="true" /> Baca lirik
                            </Button>
                            <Button type="button" variant={mode === 'practice' ? 'default' : 'ghost'} aria-pressed={mode === 'practice'} onClick={() => setMode('practice')}>
                                Isi kata
                            </Button>
                        </div>
                        {mode === 'practice' && (
                            <Button type="button" variant="outline" onClick={editLyrics}>
                                <PencilIcon aria-hidden="true" /> {customLyrics ? 'Ubah lirik pribadi' : 'Tempel lirik pribadi'}
                            </Button>
                        )}
                    </div>
                )}
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
                {storageUnavailable && (
                    <p role="status" className="text-sm text-muted-foreground">Penyimpanan browser tidak tersedia. Salin kembali lirik sebelum meninggalkan halaman.</p>
                )}
                {editing ? (
                    <form onSubmit={saveLyrics} className="flex flex-col gap-3">
                        <Label htmlFor={editorId}>Lirik pribadi</Label>
                        <p id={`${editorId}-help`} className="text-sm text-muted-foreground">
                            Tempel satu baris lirik per baris. Teks disimpan di browser ini. Kosongkan teks untuk kembali ke lirik lagu.
                        </p>
                        <textarea
                            id={editorId}
                            lang="en"
                            value={draft}
                            onChange={(event) => { setDraft(event.target.value); setEditorError(''); }}
                            maxLength={16000}
                            rows={8}
                            aria-describedby={`${editorId}-help`}
                            aria-invalid={Boolean(editorError)}
                            className="w-full resize-y rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                        {editorError && <p role="alert" className="text-sm text-destructive">{editorError}</p>}
                        <div className="flex flex-wrap gap-2">
                            <Button type="submit">Simpan lirik</Button>
                            <Button type="button" variant="outline" onClick={() => setEditing(false)}>Batal</Button>
                        </div>
                    </form>
                ) : (
                    <>
                        {mode === 'practice' && customLyrics && (
                            <div role="group" aria-label="Sumber latihan" className="flex flex-wrap gap-2">
                                <Button type="button" variant={practiceSource === 'song' ? 'secondary' : 'outline'} aria-pressed={practiceSource === 'song'} onClick={() => setPracticeSource('song')}>
                                    Lirik lagu
                                </Button>
                                <Button type="button" variant={practiceSource === 'personal' ? 'secondary' : 'outline'} aria-pressed={practiceSource === 'personal'} onClick={() => setPracticeSource('personal')}>
                                    Lirik pribadi
                                </Button>
                            </div>
                        )}
                        {!songLyrics && (mode === 'read' || practiceSource === 'song') && (
                            loadFailed ? (
                                <div className="flex flex-wrap items-center gap-3">
                                    <p role="alert" className="text-sm text-destructive">Lirik gagal dimuat.</p>
                                    <Button type="button" variant="outline" onClick={() => { setLoadFailed(false); setLoadAttempt(loadAttempt + 1); }}>
                                        Coba lagi
                                    </Button>
                                </div>
                            ) : <p role="status" className="text-sm text-muted-foreground">Memuat lirik…</p>
                        )}
                        {mode === 'read' && songLyrics && <BilingualLyrics stanzas={songLyrics.stanzas} />}
                        {prompts.length > 0 && (
                            <div hidden={mode !== 'practice'}>
                                <LyricPractice key={lyrics} prompts={prompts} active={mode === 'practice'} />
                            </div>
                        )}
                    </>
                )}
            </CardContent>
        </Card>
    );
}

export default function Songs() {
    const [song, setSong] = useState<Song>(SONGS[0]);

    return (
        <>
            <Head title="Belajar dari Lagu" />
            <AppLayout title="Belajar dari Lagu">
                <ul aria-label="Pilih lagu" className="grid gap-3 sm:grid-cols-2">
                    {SONGS.map((option) => (
                        <li key={option.id}>
                            <button
                                type="button"
                                aria-pressed={song.id === option.id}
                                onClick={() => setSong(option)}
                                className={cn(
                                    'group flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-4',
                                    song.id === option.id ? 'border-primary ring-1 ring-primary/20' : 'hover:border-primary/50',
                                )}
                            >
                                <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                                    <img
                                        src={`/assets/lyrics/${option.id}.jpg`}
                                        alt=""
                                        width={544}
                                        height={544}
                                        className="size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
                                    />
                                </span>
                                <span className="flex min-w-0 flex-col gap-0.5">
                                    <span className="font-heading font-semibold">{option.title}</span>
                                    <span className="text-sm text-muted-foreground">{option.artist}</span>
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
                <SongLesson key={song.id} song={song} />
            </AppLayout>
        </>
    );
}
