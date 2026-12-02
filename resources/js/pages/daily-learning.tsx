import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeftIcon, CheckCircle2Icon, Volume2Icon } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { speak } from '@/components/learning/sentence-card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import AppLayout from '@/layouts/app-layout';

type DailyCard = {
    sentenceId: number;
    kind: 'review' | 'practice' | 'retry';
    spanish: string;
    translation: string;
    choices: string[];
};

type Answer = { sentence_id: number; response: string };

type DailyLearningProps = {
    cards: DailyCard[];
    sectionTitle: string | null;
    token: string | null;
    summary: { total: number; correct: number; score: number } | null;
    finishUrl: string;
    errors?: Record<string, string>;
};

const cardLabels = {
    review: 'Ulasan terjadwal',
    practice: 'Latihan modul',
    retry: 'Ulangi kesalahan sebelumnya',
};

function DailySession({
    cards,
    sectionTitle,
    token,
    finishUrl,
}: Pick<DailyLearningProps, 'cards' | 'sectionTitle' | 'finishUrl'> & { token: string }) {
    const { data, setData, post, processing, errors } = useForm({ token, answers: [] as Answer[] });
    const [revealed, setRevealed] = useState(false);
    const [selected, setSelected] = useState<string | null>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const card = cards[data.answers.length];
    const hasChoices = Boolean(card?.choices.length);
    const step = data.answers.length;

    useEffect(() => {
        heading.current?.focus();
    }, [step]);

    function advance(response: string) {
        setData('answers', [...data.answers, { sentence_id: card.sentenceId, response }]);
        setRevealed(false);
        setSelected(null);
    }

    function finish(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!processing) {
            post(finishUrl);
        }
    }

    return (
        <Card>
            <CardHeader className="gap-3">
                <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                    <span>{card ? cardLabels[card.kind] : 'Semua kartu sudah dijawab'}</span>
                    <span className="shrink-0 tabular-nums">{Math.min(step + 1, cards.length)} / {cards.length}</span>
                </div>
                <Progress value={(step / cards.length) * 100} aria-label="Progres sesi harian" />
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
                {card ? (
                    <>
                        <div className="flex flex-col gap-2">
                            {card.kind === 'practice' && sectionTitle && <p className="text-sm text-muted-foreground">{sectionTitle}</p>}
                            <h2 ref={heading} tabIndex={-1} lang="es" className="text-2xl font-semibold text-balance focus:outline-none">
                                {card.spanish}
                            </h2>
                            <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => speak(card.spanish)}>
                                <Volume2Icon aria-hidden="true" /> Dengarkan
                            </Button>
                        </div>

                        {hasChoices ? (
                            <div className="flex flex-col gap-2">
                                <p className="text-sm text-muted-foreground">Pilih terjemahan yang tepat.</p>
                                {card.choices.map((choice) => (
                                    <Button
                                        key={choice}
                                        type="button"
                                        variant={selected === choice ? 'secondary' : 'outline'}
                                        aria-pressed={selected === choice}
                                        aria-disabled={selected !== null}
                                        onClick={() => {
                                            if (selected === null) setSelected(choice);
                                        }}
                                        className="h-auto justify-start py-2 text-left whitespace-normal"
                                    >
                                        {choice}
                                    </Button>
                                ))}
                                {selected !== null && (
                                    <div className="flex flex-col gap-3 pt-1">
                                        <p role="status" className="text-sm">
                                            {selected === card.translation ? 'Jawaban benar.' : <>Jawaban yang tepat adalah <strong>{card.translation}</strong>.</>}
                                        </p>
                                        <Button type="button" className="self-start" onClick={() => advance(selected)}>Lanjut</Button>
                                    </div>
                                )}
                            </div>
                        ) : revealed ? (
                            <div className="flex flex-col gap-3">
                                <p role="status" className="rounded-lg bg-muted p-4">{card.translation}</p>
                                <p className="text-sm text-muted-foreground">Apakah kamu mengingat artinya?</p>
                                <div className="flex flex-wrap gap-2">
                                    <Button type="button" variant="outline" onClick={() => advance('forgotten')}>Belum ingat</Button>
                                    <Button type="button" onClick={() => advance('remembered')}>Ingat</Button>
                                </div>
                            </div>
                        ) : (
                            <Button type="button" className="self-start" onClick={() => setRevealed(true)}>Lihat terjemahan</Button>
                        )}
                    </>
                ) : (
                    <form onSubmit={finish} className="flex flex-col gap-3">
                        <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold focus:outline-none">Siap menyelesaikan sesi?</h2>
                        {Object.values(errors).map((error, index) => (
                            <p key={index} role="alert" className="text-sm text-destructive">{error}</p>
                        ))}
                        <Button type="submit" className="self-start" disabled={processing}>{processing ? 'Menyimpan…' : 'Simpan hasil'}</Button>
                    </form>
                )}
            </CardContent>
        </Card>
    );
}

export default function DailyLearning({ cards, sectionTitle, token, summary, finishUrl, errors }: DailyLearningProps) {
    return (
        <>
            <Head title="Belajar Hari Ini" />
            <AppLayout title="Belajar Hari Ini">
                <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
                    <Link href="/dashboard" className={buttonVariants({ variant: 'ghost', className: 'self-start' })}>
                        <ArrowLeftIcon aria-hidden="true" /> Kembali ke dashboard
                    </Link>
                    {errors?.token && <p role="alert" className="text-sm text-destructive">{errors.token}</p>}
                    {summary ? (
                        <Card>
                            <CardHeader>
                                <CheckCircle2Icon className="size-7 text-primary" aria-hidden="true" />
                                <CardTitle>Sesi hari ini selesai</CardTitle>
                                <CardDescription>
                                    {summary.correct} dari {summary.total} kartu berhasil dijawab.
                                    {summary.score > 0 && ` Kamu mendapat ${summary.score} XP.`}
                                </CardDescription>
                            </CardHeader>
                        </Card>
                    ) : token && cards.length > 0 ? (
                        <DailySession key={token} {...{ cards, sectionTitle, token, finishUrl }} />
                    ) : (
                        <Card>
                            <CardHeader>
                                <CardTitle>Belum ada kartu hari ini</CardTitle>
                                <CardDescription>Kamu bisa membuka modul untuk belajar atau kembali saat kartu berikutnya jatuh tempo.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Link href="/modules" className={buttonVariants({ variant: 'outline' })}>Lihat modul</Link>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </AppLayout>
        </>
    );
}
