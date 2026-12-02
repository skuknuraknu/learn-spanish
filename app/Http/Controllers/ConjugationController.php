<?php

namespace App\Http\Controllers;

use App\Models\StudySession;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ConjugationController extends Controller
{
    private const PRONOUNS = [
        'yo',
        'tú',
        'él/ella/usted',
        'nosotros',
        'vosotros',
        'ellos/ellas/ustedes',
    ];

    private const TENSE_LABELS = [
        'presente' => 'Presente (Sekarang)',
        'preterito' => 'Pretérito Indefinido (Lampau Selesai)',
        'imperfecto' => 'Pretérito Imperfecto (Lampau Kebiasaan)',
        'subjuntivo' => 'Presente de Subjuntivo (Harapan/Saran)',
    ];

    public function show(): Response
    {
        $verbs = self::verbCatalog();
        $drills = $this->buildDrills($verbs);

        return Inertia::render('conjugation', [
            'verbs' => $verbs,
            'pronouns' => self::PRONOUNS,
            'tenseLabels' => self::TENSE_LABELS,
            'drills' => $drills,
        ]);
    }

    public function finish(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'score' => 'required|integer|min:0',
            'questions_count' => 'required|integer|min:1',
            'correct_count' => 'required|integer|min:0',
            'accuracy' => 'nullable|integer|min:0|max:100',
            'time_spent' => 'nullable|integer|min:0',
        ]);

        $user = $request->user() ?? User::query()->first();
        if (! $user) {
            return redirect()->back();
        }

        $questionsCount = (int) $validated['questions_count'];
        $correctCount = min($questionsCount, (int) $validated['correct_count']);
        $accuracy = isset($validated['accuracy'])
            ? (int) $validated['accuracy']
            : ($questionsCount > 0 ? (int) round(($correctCount / $questionsCount) * 100) : 0);

        StudySession::create([
            'user_id' => $user->id,
            'learning_section_id' => null,
            'mode' => 'conjugation',
            'score' => (int) $validated['score'],
            'accuracy' => max(0, min(100, $accuracy)),
            'questions_count' => $questionsCount,
            'correct_count' => $correctCount,
            'time_spent_seconds' => isset($validated['time_spent']) ? (int) $validated['time_spent'] : null,
        ]);

        return redirect()->back()->with('success', 'Latihan konjugasi selesai! XP berhasil ditambahkan.');
    }

    /**
     * @param  array<int, array<string, mixed>>  $verbs
     * @return array<int, array<string, mixed>>
     */
    private function buildDrills(array $verbs): array
    {
        $pool = [];

        foreach ($verbs as $verb) {
            foreach ($verb['tenses'] as $tenseKey => $forms) {
                foreach ($forms as $pronounIndex => $conjugated) {
                    $otherForms = collect($forms)
                        ->filter(fn (string $f): bool => $f !== $conjugated)
                        ->unique()
                        ->shuffle()
                        ->take(3)
                        ->values()
                        ->all();

                    $options = collect([$conjugated, ...$otherForms])->shuffle()->values()->all();

                    $pool[] = [
                        'infinitive' => $verb['infinitive'],
                        'translation' => $verb['translation'],
                        'type' => $verb['type'],
                        'tense' => $tenseKey,
                        'tenseLabel' => self::TENSE_LABELS[$tenseKey] ?? $tenseKey,
                        'pronoun' => self::PRONOUNS[$pronounIndex],
                        'correctAnswer' => $conjugated,
                        'options' => $options,
                        'tip' => $verb['tip'],
                        'example' => $verb['example'],
                    ];
                }
            }
        }

        return collect($pool)
            ->shuffle()
            ->take(12)
            ->values()
            ->map(fn (array $item, int $idx): array => ['id' => $idx + 1] + $item)
            ->all();
    }

    /**
     * Curated Spanish verb conjugation table across 4 essential tenses.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function verbCatalog(): array
    {
        return [
            [
                'infinitive' => 'hablar',
                'translation' => 'berbicara (to speak)',
                'type' => 'Regular -ar',
                'tip' => 'Pola standar verba berakhiran -ar: ganti -ar dengan -o, -as, -a, -amos, -áis, -an pada Presente.',
                'example' => 'Yo hablo español todos los días.',
                'tenses' => [
                    'presente' => ['hablo', 'hablas', 'habla', 'hablamos', 'habláis', 'hablan'],
                    'preterito' => ['hablé', 'hablaste', 'habló', 'hablamos', 'hablasteis', 'hablaron'],
                    'imperfecto' => ['hablaba', 'hablabas', 'hablaba', 'hablábamos', 'hablabais', 'hablaban'],
                    'subjuntivo' => ['hable', 'hables', 'hable', 'hablemos', 'habléis', 'hablen'],
                ],
            ],
            [
                'infinitive' => 'comer',
                'translation' => 'makan (to eat)',
                'type' => 'Regular -er',
                'tip' => 'Pola standar verba berakhiran -er: akhiran Presente memakai vokal -e- (-o, -es, -e, -emos, -éis, -en).',
                'example' => 'Nosotros comemos juntos a las dos.',
                'tenses' => [
                    'presente' => ['como', 'comes', 'come', 'comemos', 'coméis', 'comen'],
                    'preterito' => ['comí', 'comiste', 'comió', 'comimos', 'comisteis', 'comieron'],
                    'imperfecto' => ['comía', 'comías', 'comía', 'comíamos', 'comíais', 'comían'],
                    'subjuntivo' => ['coma', 'comas', 'coma', 'comamos', 'comáis', 'coman'],
                ],
            ],
            [
                'infinitive' => 'vivir',
                'translation' => 'tinggal / hidup (to live)',
                'type' => 'Regular -ir',
                'tip' => 'Pola standar verba berakhiran -ir: mirip -er, kecuali nosotros (-imos) dan vosotros (-ís).',
                'example' => 'Ellos viven cerca de la estación.',
                'tenses' => [
                    'presente' => ['vivo', 'vives', 'vive', 'vivimos', 'vivís', 'viven'],
                    'preterito' => ['viví', 'viviste', 'vivió', 'vivimos', 'vivisteis', 'vivieron'],
                    'imperfecto' => ['vivía', 'vivías', 'vivía', 'vivíamos', 'vivíais', 'vivían'],
                    'subjuntivo' => ['viva', 'vivas', 'viva', 'vivamos', 'viváis', 'vivan'],
                ],
            ],
            [
                'infinitive' => 'ser',
                'translation' => 'adalah — identitas/sifat permanen (to be)',
                'type' => 'Irregular',
                'tip' => 'Digunakan untuk identitas, asal, profesi, waktu, dan sifat dasar (DOCTOR: Description, Occupation, Characteristic, Time, Origin, Relationship).',
                'example' => 'Soy de Indonesia y ella es profesora.',
                'tenses' => [
                    'presente' => ['soy', 'eres', 'es', 'somos', 'sois', 'son'],
                    'preterito' => ['fui', 'fuiste', 'fue', 'fuimos', 'fuisteis', 'fueron'],
                    'imperfecto' => ['era', 'eras', 'era', 'éramos', 'erais', 'eran'],
                    'subjuntivo' => ['sea', 'seas', 'sea', 'seamos', 'seáis', 'sean'],
                ],
            ],
            [
                'infinitive' => 'estar',
                'translation' => 'berada / sedang — lokasi & kondisi (to be)',
                'type' => 'Irregular',
                'tip' => 'Digunakan untuk posisi/lokasi, kondisi sementara, dan emosi (PLACE: Position, Location, Action, Condition, Emotion).',
                'example' => '¿Dónde está la estación? Estoy muy contento.',
                'tenses' => [
                    'presente' => ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están'],
                    'preterito' => ['estuve', 'estuviste', 'estuvo', 'estuvimos', 'estuvisteis', 'estuvieron'],
                    'imperfecto' => ['estaba', 'estabas', 'estaba', 'estábamos', 'estabais', 'estaban'],
                    'subjuntivo' => ['esté', 'estés', 'esté', 'estemos', 'estéis', 'estén'],
                ],
            ],
            [
                'infinitive' => 'tener',
                'translation' => 'memiliki / punya (to have)',
                'type' => 'Irregular (e→ie)',
                'tip' => 'Bentuk "yo" adalah "tengo"; bentuk lain mengalami perubahan vokal e→ie (tienes, tiene, tienen). Juga dipakai untuk usia & rasa lapar (tener hambre).',
                'example' => 'Tengo veinte años y tengo una reserva.',
                'tenses' => [
                    'presente' => ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'],
                    'preterito' => ['tuve', 'tuviste', 'tuvo', 'tuvimos', 'tuvisteis', 'tuvieron'],
                    'imperfecto' => ['tenía', 'tenías', 'tenía', 'teníamos', 'teníais', 'tenían'],
                    'subjuntivo' => ['tenga', 'tengas', 'tenga', 'tengamos', 'tengáis', 'tengan'],
                ],
            ],
            [
                'infinitive' => 'ir',
                'translation' => 'pergi (to go)',
                'type' => 'Irregular',
                'tip' => 'Sangat sering dipakai untuk rencana masa depan dekat dengan pola "ir + a + infinitivo" (Voy a estudiar). Bentuk Pretérito-nya identik dengan "ser".',
                'example' => 'Mañana vamos a visitar el museo.',
                'tenses' => [
                    'presente' => ['voy', 'vas', 'va', 'vamos', 'vais', 'van'],
                    'preterito' => ['fui', 'fuiste', 'fue', 'fuimos', 'fuisteis', 'fueron'],
                    'imperfecto' => ['iba', 'ibas', 'iba', 'íbamos', 'ibais', 'iban'],
                    'subjuntivo' => ['vaya', 'vayas', 'vaya', 'vayamos', 'vayáis', 'vayan'],
                ],
            ],
            [
                'infinitive' => 'hacer',
                'translation' => 'membuat / melakukan (to do / to make)',
                'type' => 'Irregular',
                'tip' => 'Bentuk "yo" pada Presente adalah "hago" (yang menjadi dasar seluruh bentuk Presente de Subjuntivo: haga, hagas...).',
                'example' => '¿Qué haces este fin de semana?',
                'tenses' => [
                    'presente' => ['hago', 'haces', 'hace', 'hacemos', 'hacéis', 'hacen'],
                    'preterito' => ['hice', 'hiciste', 'hizo', 'hicimos', 'hicisteis', 'hicieron'],
                    'imperfecto' => ['hacía', 'hacías', 'hacía', 'hacíamos', 'hacíais', 'hacían'],
                    'subjuntivo' => ['haga', 'hagas', 'haga', 'hagamos', 'hagáis', 'hagan'],
                ],
            ],
            [
                'infinitive' => 'poder',
                'translation' => 'bisa / dapat (can / to be able to)',
                'type' => 'Stem-changing (o→ue)',
                'tip' => 'Vokal akar "o" berubah menjadi "ue" pada semua subjek kecuali nosotros dan vosotros.',
                'example' => '¿Puedo pagar con tarjeta?',
                'tenses' => [
                    'presente' => ['puedo', 'puedes', 'puede', 'podemos', 'podéis', 'pueden'],
                    'preterito' => ['pude', 'pudiste', 'pudo', 'pudimos', 'pudisteis', 'pudieron'],
                    'imperfecto' => ['podía', 'podías', 'podía', 'podíamos', 'podíais', 'podían'],
                    'subjuntivo' => ['pueda', 'puedas', 'pueda', 'podamos', 'podáis', 'puedan'],
                ],
            ],
            [
                'infinitive' => 'querer',
                'translation' => 'ingin / mencintai (to want / to love)',
                'type' => 'Stem-changing (e→ie)',
                'tip' => 'Vokal akar "e" berubah menjadi "ie" pada Presente (kecuali nosotros & vosotros). Pada Pretérito akar katanya berubah menjadi "quis-".',
                'example' => 'Quiero un café con leche, por favor.',
                'tenses' => [
                    'presente' => ['quiero', 'quieres', 'quiere', 'queremos', 'queréis', 'quieren'],
                    'preterito' => ['quise', 'quisiste', 'quiso', 'quisimos', 'quisisteis', 'quisieron'],
                    'imperfecto' => ['quería', 'querías', 'quería', 'queríamos', 'queríais', 'querían'],
                    'subjuntivo' => ['quiera', 'quieras', 'quiera', 'queramos', 'queráis', 'quieran'],
                ],
            ],
        ];
    }
}
