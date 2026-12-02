<?php

namespace App\Http\Controllers;

use App\Models\StudySession;
use App\Models\User;
use Database\Seeders\Support\SpanishCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StoryController extends Controller
{
    public function show(): Response
    {
        $lexicon = $this->mergedStoryLexicon();
        $stories = collect(self::rawStories())->map(function (array $story) use ($lexicon): array {
            $paragraphs = collect($story['paragraphs'])->map(function (array $p) use ($lexicon): array {
                return [
                    'spanish' => $p['spanish'],
                    'translation' => $p['translation'],
                    'tokens' => $this->tokenizeWithGlossary($p['spanish'], $lexicon),
                ];
            })->all();

            return [
                ...$story,
                'paragraphs' => $paragraphs,
            ];
        })->all();

        return Inertia::render('stories', [
            'stories' => $stories,
        ]);
    }

    public function finish(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'story_id' => 'required|string|max:64',
            'score' => 'required|integer|min:0',
            'questions_count' => 'required|integer|min:1',
            'correct_count' => 'required|integer|min:0',
            'accuracy' => 'nullable|integer|min:0|max:100',
        ]);

        $user = $request->user() ?? User::query()->first();
        if (! $user) {
            return redirect()->back();
        }

        $questionsCount = (int) $validated['questions_count'];
        $correctCount = min($questionsCount, (int) $validated['correct_count']);
        $accuracy = isset($validated['accuracy'])
            ? (int) $validated['accuracy']
            : ($questionsCount > 0 ? (int) round(($correctCount / $questionsCount) * 100) : 100);

        StudySession::create([
            'user_id' => $user->id,
            'learning_section_id' => null,
            'mode' => 'stories',
            'score' => (int) $validated['score'],
            'accuracy' => max(0, min(100, $accuracy)),
            'questions_count' => $questionsCount,
            'correct_count' => $correctCount,
            'time_spent_seconds' => null,
        ]);

        return redirect()->back()->with('success', 'Cerita pendek selesai dibaca! XP pemahaman bacaan berhasil ditambahkan.');
    }

    /**
     * Split a Spanish paragraph into clickable word tokens enriched with glossary data.
     *
     * @param  array<string, array{0: string, 1: string, 2: string}>  $lexicon
     * @return array<int, array{text: string, clean: string, translation: string|null, partOfSpeech: string|null, grammarNotes: string|null}>
     */
    private function tokenizeWithGlossary(string $paragraph, array $lexicon): array
    {
        $rawTokens = preg_split('/(\s+)/u', $paragraph, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $result = [];

        foreach ($rawTokens as $token) {
            $clean = mb_strtolower(preg_replace('/^[\s.,;:¡!¿?"\'()]+|[\s.,;:¡!¿?"\'()]+$/u', '', $token) ?? '');
            $entry = $clean !== '' ? ($lexicon[$clean] ?? null) : null;

            $result[] = [
                'text' => $token,
                'clean' => $clean,
                'translation' => $entry[0] ?? null,
                'partOfSpeech' => $entry[1] ?? null,
                'grammarNotes' => $entry[2] ?? null,
            ];
        }

        return $result;
    }

    /**
     * Combine base SpanishCatalog lexicon with story-specific vocabulary.
     *
     * @return array<string, array{0: string, 1: string, 2: string}>
     */
    private function mergedStoryLexicon(): array
    {
        return SpanishCatalog::lexicon() + [
            'domingo' => ['Minggu (Sunday)', 'noun', 'Kata benda maskulin; hari dalam seminggu selalu memakai artikel maskulin (el domingo).'],
            'soleado' => ['cerah (sunny)', 'adjective', 'Adjektiva maskulin tunggal dari kata benda "el sol" (matahari).'],
            'madrid' => ['Madrid (ibu kota Spanyol)', 'noun', 'Nama kota; terletak di jantung Semenanjung Iberia.'],
            'camina' => ['berjalan (walks)', 'verb', 'Akar kata: caminar (-ar). Orang ketiga tunggal Presente.'],
            'parque' => ['taman (park)', 'noun', 'Kata benda maskulin tunggal (el parque).'],
            'retiro' => ['Retiro (taman ikonik di Madrid)', 'noun', 'Parque del Retiro adalah taman bersejarah di pusat kota Madrid.'],
            'entra' => ['masuk (enters)', 'verb', 'Akar kata: entrar (-ar). Orang ketiga tunggal Presente.'],
            'pequeña' => ['kecil (small)', 'adjective', 'Adjektiva feminin tunggal, menyesuaikan dengan "cafetería".'],
            'cafetería' => ['kedai kopi / kafe', 'noun', 'Kata benda feminin tunggal; memiliki aksen tertulis pada -í-.'],
            'pide' => ['memesan / meminta (orders/asks for)', 'verb', 'Akar kata: pedir (-ir). Mengalami perubahan vokal e→i pada Presente.'],
            'churros' => ['churros (kue goreng khas Spanyol)', 'noun', 'Biasa disantap saat sarapan atau sore hari dengan cokelat panas atau kopi.'],
            'camarero' => ['pelayan pria (waiter)', 'noun', 'Kata benda maskulin; bentuk femininnya adalah "camarera".'],
            'sonríe' => ['tersenyum (smiles)', 'verb', 'Akar kata: sonreír (e→í). Orang ketiga tunggal Presente.'],
            'dice' => ['berkata (says)', 'verb', 'Akar kata: decir (irregular). Orang ketiga tunggal Presente.'],
            'tren' => ['kereta api (train)', 'noun', 'Kata benda maskulin tunggal (el tren).'],
            'nocturno' => ['malam (night/nocturnal)', 'adjective', 'Adjektiva maskulin tunggal yang menerangkan "tren".'],
            'llovía' => ['sedang hujan (was raining)', 'verb', 'Akar kata: llover. Pretérito Imperfecto untuk mendeskripsikan suasana latar di masa lalu.'],
            'cuando' => ['ketika (when)', 'conjunction', 'Tanpa aksen berarti kata penghubung "ketika"; dengan aksen (¿cuándo?) untuk kalimat tanya.'],
            'llegó' => ['tiba (arrived)', 'verb', 'Akar kata: llegar. Pretérito Indefinido orang ketiga tunggal untuk aksi yang selesai.'],
            'andén' => ['peron stasiun (platform)', 'noun', 'Kata benda maskulin tunggal (el andén).'],
            'maleta' => ['koper (suitcase)', 'noun', 'Kata benda feminin tunggal (la maleta).'],
            'roja' => ['merah (red)', 'adjective', 'Adjektiva feminin tunggal, menyesuaikan dengan "maleta".'],
            'misteriosa' => ['misterius (mysterious)', 'adjective', 'Adjektiva feminin tunggal.'],
            'carta' => ['surat / menu (letter / menu)', 'noun', 'Dalam konteks cerita perjalanan berarti "surat", sedangkan di restoran berarti "menu".'],
            'antigua' => ['tua / kuno (old/ancient)', 'adjective', 'Adjektiva feminin tunggal.'],
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public static function rawStories(): array
    {
        return [
            [
                'id' => 'domingo-madrid',
                'title' => 'Un Domingo Soleado en Madrid',
                'subtitle' => 'Rutinitas pagi Ana, sarapan di kafe, dan berjalan-jalan di Parque del Retiro.',
                'difficulty' => 'beginner',
                'readingTimeMinutes' => 2,
                'culturalNote' => 'Sarapan tradisional di Madrid sering kali berupa "café con leche" yang ditemani "churros" atau "tostada con tomate" di kedai kopi lingkungan sekitar.',
                'paragraphs' => [
                    [
                        'spanish' => 'Hoy es un domingo soleado en Madrid. Ana se levanta a las ocho en punto y camina por el Parque del Retiro.',
                        'translation' => 'Hari ini adalah hari Minggu yang cerah di Madrid. Ana bangun tepat pukul delapan dan berjalan-jalan melewati Taman Retiro.',
                    ],
                    [
                        'spanish' => 'Después, ella entra en una pequeña cafetería. Tiene hambre y pide un café con leche y dos churros.',
                        'translation' => 'Setelah itu, ia masuk ke sebuah kafe kecil. Ia merasa lapar dan memesan segelas kopi susu serta dua buah churros.',
                    ],
                    [
                        'spanish' => 'El camarero sonríe y dice que todo está muy rico. Ana paga la cuenta con tarjeta y dice muchas gracias.',
                        'translation' => 'Pelayan tersenyum dan berkata bahwa semuanya sangat lezat. Ana membayar tagihan dengan kartu dan mengucapkan terima kasih banyak.',
                    ],
                ],
                'questions' => [
                    [
                        'id' => 1,
                        'question' => '¿A qué hora se levanta Ana el domingo?',
                        'options' => [
                            'A las ocho en punto.',
                            'A las siete y media.',
                            'A las nueve de la mañana.',
                            'A las diez en punto.',
                        ],
                        'correctAnswer' => 'A las ocho en punto.',
                        'explanation' => 'Di paragraf pertama disebutkan: "Ana se levanta a las ocho en punto" (pukul delapan tepat).',
                    ],
                    [
                        'id' => 2,
                        'question' => '¿Qué pide Ana en la pequeña cafetería?',
                        'options' => [
                            'Un café con leche y dos churros.',
                            'Un té verde y una ensalada.',
                            'Una mesa para cuatro personas.',
                            'Solamente un vaso de agua.',
                        ],
                        'correctAnswer' => 'Un café con leche y dos churros.',
                        'explanation' => 'Karena merasa lapar (tiene hambre), Ana memesan "un café con leche y dos churros".',
                    ],
                    [
                        'id' => 3,
                        'question' => '¿Cómo paga Ana la cuenta?',
                        'options' => [
                            'Con tarjeta.',
                            'En efectivo con monedas.',
                            'No paga porque es gratis.',
                            'Su amigo paga la cuenta.',
                        ],
                        'correctAnswer' => 'Con tarjeta.',
                        'explanation' => 'Paragraf terakhir menyebutkan: "Ana paga la cuenta con tarjeta" (membayar dengan kartu).',
                    ],
                ],
            ],
            [
                'id' => 'tren-nocturno-sevilla',
                'title' => 'El Misterio del Tren Nocturno a Sevilla',
                'subtitle' => 'Perjalanan kereta malam yang memadukan Pretérito Imperfecto (suasana) dan Indefinido (kejadian).',
                'difficulty' => 'intermediate',
                'readingTimeMinutes' => 3,
                'culturalNote' => 'Jaringan kereta cepat Spanyol (AVE) menghubungkan Madrid dan Sevilla hanya dalam waktu sekitar 2,5 jam, menjadikannya salah satu transportasi favorit.',
                'paragraphs' => [
                    [
                        'spanish' => 'Llovía mucho en la estación cuando el tren nocturno llegó al andén. Lucas tenía una maleta roja y buscaba su asiento.',
                        'translation' => 'Hujan turun cukup deras di stasiun ketika kereta malam itu tiba di peron. Lucas membawa sebuah koper merah dan sedang mencari kursinya.',
                    ],
                    [
                        'spanish' => 'De repente, encontró una carta antigua sobre la mesa. La carta decía: "Si quieres descubrir el secreto de Sevilla, ve a la plaza a las nueve".',
                        'translation' => 'Tiba-tiba, ia menemukan sepucuk surat tua di atas meja. Surat itu berbunyi: "Jika kamu ingin mengungkap rahasia Sevilla, pergilah ke alun-alun pukul sembilan".',
                    ],
                    [
                        'spanish' => 'Cuando el tren llegó a Sevilla por la mañana, el sol brillaba y Lucas decidió seguir las pistas inmediatamente.',
                        'translation' => 'Ketika kereta tiba di Sevilla pada pagi hari, matahari bersinar cerah dan Lucas memutuskan untuk segera mengikuti petunjuk tersebut.',
                    ],
                ],
                'questions' => [
                    [
                        'id' => 1,
                        'question' => '¿Qué tiempo hacía cuando el tren llegó a la estación?',
                        'options' => [
                            'Llovía mucho.',
                            'Hacía mucho calor y sol.',
                            'Nevaba en toda la ciudad.',
                            'Hacía mucho viento seco.',
                        ],
                        'correctAnswer' => 'Llovía mucho.',
                        'explanation' => 'Kalimat pembuka menggunakan Imperfecto "Llovía mucho" untuk menggambarkan cuaca yang sedang berlangsung saat kereta tiba.',
                    ],
                    [
                        'id' => 2,
                        'question' => '¿Qué encontró Lucas sobre la mesa del tren?',
                        'options' => [
                            'Una carta antigua con una pista.',
                            'Una llave de hotel que no funciona.',
                            'Un café con leche caliente.',
                            'El pasaporte del camarero.',
                        ],
                        'correctAnswer' => 'Una carta antigua con una pista.',
                        'explanation' => 'Di paragraf kedua tertulis: "De repente, encontró una carta antigua sobre la mesa."',
                    ],
                    [
                        'id' => 3,
                        'question' => '¿Por qué el texto usa "llovía" (Imperfecto) y "llegó" (Indefinido) en la primera frase?',
                        'options' => [
                            '"Llovía" beschreibt suasana latar, sedangkan "llegó" adalah aksi tunggal yang terjadi di tengah suasana itu.',
                            'Keduanya dapat ditukar bebas tanpa perubahan nuansa waktu.',
                            '"Llovía" menyatakan masa depan, sedangkan "llegó" menyatakan masa kini.',
                            'Karena kata kerja "llegar" tidak memiliki bentuk Imperfecto.',
                        ],
                        'correctAnswer' => '"Llovía" beschreibt suasana latar, sedangkan "llegó" adalah aksi tunggal yang terjadi di tengah suasana itu.',
                        'explanation' => 'Dalam tata bahasa Spanyol, Pretérito Imperfecto (llovía, tenía) melukiskan latar belakang yang sedang berlangsung, sementara Pretérito Indefinido (llegó, encontró) menandai kejadian spesifik.',
                    ],
                ],
            ],
            [
                'id' => 'debate-cafe-literario',
                'title' => 'El Debate en el Café Literario',
                'subtitle' => 'Diskusi budaya dan penggunaan Presente de Subjuntivo untuk menyampaikan saran & harapan.',
                'difficulty' => 'advanced',
                'readingTimeMinutes' => 3,
                'culturalNote' => 'Tradisi "tertulia" (berkumpul di kafe untuk mendiskusikan sastra, seni, dan isu sosial) telah menjadi bagian penting dari kehidupan intelektual di Spanyol sejak abad ke-19.',
                'paragraphs' => [
                    [
                        'spanish' => 'Todos los viernes nos reunimos en el café literario para practicar idiomas. Mi profesora recomienda que leamos novelas en español y que no tengamos miedo de hablar.',
                        'translation' => 'Setiap hari Jumat kami berkumpul di kafe sastra untuk berlatih bahasa. Dosen saya menyarankan agar kami membaca novel berbahasa Spanyol dan tidak takut berbicara.',
                    ],
                    [
                        'spanish' => 'Aunque al principio sea difícil recordar todas las conjugaciones, es importante que cada estudiante practique con paciencia todos los días.',
                        'translation' => 'Meskipun pada awalnya mungkin sulit mengingat semua konjugasi, sangat penting agar setiap pelajar berlatih dengan sabar setiap hari.',
                    ],
                ],
                'questions' => [
                    [
                        'id' => 1,
                        'question' => '¿Por qué se usan los verbos "leamos", "tengamos" y "practique" en Subjuntivo?',
                        'options' => [
                            'Karena muncul setelah ungkapan rekomendasi ("recomienda que") dan penilaian penting ("es importante que").',
                            'Karena menceritakan kejadian nyata yang sudah selesai kemarin.',
                            'Karena semua kata kerja setelah kata "que" selalu wajib berbentuk lampau.',
                            'Karena subjek kalimatnya tidak diketahui.',
                        ],
                        'correctAnswer' => 'Karena muncul setelah ungkapan rekomendasi ("recomienda que") dan penilaian penting ("es importante que").',
                        'explanation' => 'Klausa setelah "recomendar que" dan "es importante que" dengan perubahan subjek memicu modus Subjuntivo (leamos, tengamos, practique).',
                    ],
                    [
                        'id' => 2,
                        'question' => '¿Cuándo se reúnen los estudiantes en el café literario?',
                        'options' => [
                            'Todos los viernes.',
                            'Los domingos por la mañana.',
                            'Solamente una vez al año.',
                            'Todos los lunes a las siete.',
                        ],
                        'correctAnswer' => 'Todos los viernes.',
                        'explanation' => 'Kalimat pertama menyatakan: "Todos los viernes nos reunimos en el café literario".',
                    ],
                ],
            ],
        ];
    }
}
