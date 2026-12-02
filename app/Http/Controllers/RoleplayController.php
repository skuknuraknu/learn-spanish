<?php

namespace App\Http\Controllers;

use App\Models\StudySession;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class RoleplayController extends Controller
{
    public function show(): Response
    {
        return Inertia::render('roleplay', [
            'scenarios' => self::scenariosCatalog(),
        ]);
    }

    public function finish(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'scenario_id' => 'required|string|max:64',
            'score' => 'required|integer|min:0',
            'turns_count' => 'required|integer|min:1',
            'optimal_count' => 'required|integer|min:0',
            'accuracy' => 'nullable|integer|min:0|max:100',
            'time_spent' => 'nullable|integer|min:0',
        ]);

        $user = $request->user() ?? User::query()->first();
        if (! $user) {
            return redirect()->back();
        }

        $turnsCount = (int) $validated['turns_count'];
        $optimalCount = min($turnsCount, (int) $validated['optimal_count']);
        $accuracy = isset($validated['accuracy'])
            ? (int) $validated['accuracy']
            : ($turnsCount > 0 ? (int) round(($optimalCount / $turnsCount) * 100) : 100);

        StudySession::create([
            'user_id' => $user->id,
            'learning_section_id' => null,
            'mode' => 'roleplay',
            'score' => (int) $validated['score'],
            'accuracy' => max(0, min(100, $accuracy)),
            'questions_count' => $turnsCount,
            'correct_count' => $optimalCount,
            'time_spent_seconds' => isset($validated['time_spent']) ? (int) $validated['time_spent'] : null,
        ]);

        return redirect()->back()->with('success', 'Simulasi percakapan selesai! XP Roleplay berhasil ditambahkan.');
    }

    /**
     * Curated interactive branching roleplay scenarios.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function scenariosCatalog(): array
    {
        return [
            [
                'id' => 'restaurante-madrid',
                'title' => 'En el Restaurante en Madrid',
                'subtitle' => 'Memesan meja, meminta rekomendasi menu, dan membayar tagihan.',
                'difficulty' => 'beginner',
                'location' => 'Restaurante Casa Lucio, Madrid',
                'npcName' => 'Carlos',
                'npcRole' => 'Camarero (Pelayan Restoran)',
                'culturalNote' => 'Di Spanyol, pelayan restoran tidak langsung membawa tagihan (la cuenta) kecuali Anda memintanya secara eksplisit dengan "La cuenta, por favor", karena waktu makan dianggap momen bersantai.',
                'turns' => [
                    [
                        'id' => 1,
                        'npcSpanish' => '¡Buenas tardes! Bienvenido a Casa Lucio. ¿Tiene una reserva o busca una mesa?',
                        'npcTranslation' => 'Selamat siang! Selamat datang di Casa Lucio. Apakah Anda punya reservasi atau sedang mencari meja?',
                        'promptHint' => 'Katakan dengan sopan bahwa Anda menginginkan meja untuk dua orang.',
                        'expectedKeywords' => ['quisiera', 'quiero', 'mesa', 'dos'],
                        'sampleAnswer' => 'Buenas tardes, quisiera una mesa para dos, por favor.',
                        'options' => [
                            [
                                'id' => 'a',
                                'spanish' => 'Buenas tardes, quisiera una mesa para dos, por favor.',
                                'translation' => 'Selamat siang, saya ingin meja untuk dua orang, tolong.',
                                'quality' => 'optimal',
                                'points' => 25,
                                'npcReply' => '¡Por supuesto! Sígame por aquí, esta mesa junto a la ventana está libre.',
                                'feedback' => 'Sangat sopan! Menggunakan "quisiera" (I would like) adalah cara paling alami dan santun untuk memesan di restoran.',
                            ],
                            [
                                'id' => 'b',
                                'spanish' => 'Hola, necesito una mesa de dos personas ahora.',
                                'translation' => 'Halo, saya butuh meja dari dua orang sekarang.',
                                'quality' => 'acceptable',
                                'points' => 15,
                                'npcReply' => 'Claro, pase por aquí. Aquí tiene una mesa para dos.',
                                'feedback' => 'Dapat dipahami, tetapi preposisi untuk tujuan/kapasitas meja adalah "para dos" (bukan "de dos"), dan "quisiera" terdengar lebih halus daripada "necesito ahora".',
                            ],
                            [
                                'id' => 'c',
                                'spanish' => 'Soy hambre, dame la mesa por dos.',
                                'translation' => '(Salah grammar) Saya adalah kelaparan, beri saya meja oleh dua.',
                                'quality' => 'trap',
                                'points' => 5,
                                'npcReply' => 'Ah, tiene hambre. No se preocupe, pase a esta mesa para dos.',
                                'feedback' => 'Hati-hati! Rasa lapar dalam bahasa Spanyol memakai verba tener: "Tengo hambre" (bukan "Soy hambre"), dan "untuk dua orang" memakai "para dos" (bukan "por dos").',
                            ],
                        ],
                    ],
                    [
                        'id' => 2,
                        'npcSpanish' => 'Aquí tiene la carta. ¿Sabe ya qué desea pedir o prefiere una recomendación?',
                        'npcTranslation' => 'Ini menunya. Apakah Anda sudah tahu apa yang ingin dipesan atau lebih suka rekomendasi?',
                        'promptHint' => 'Tanyakan apa yang ia rekomendasikan dan pesan kopi susu.',
                        'expectedKeywords' => ['recomienda', 'quiero', 'café', 'leche'],
                        'sampleAnswer' => '¿Qué me recomienda? Y para beber, quiero un café con leche.',
                        'options' => [
                            [
                                'id' => 'a',
                                'spanish' => '¿Qué me recomienda hoy? Y quiero un café con leche, por favor.',
                                'translation' => 'Apa yang Anda rekomendasikan hari ini? Dan saya ingin kopi susu, tolong.',
                                'quality' => 'optimal',
                                'points' => 25,
                                'npcReply' => 'Le recomiendo nuestra paella de mariscos. ¡Enseguida le traigo su café con leche!',
                                'feedback' => 'Tepat sekali! "¿Qué me recomienda?" memakai konjugasi orang ketiga tunggal untuk menyapa pelayan secara formal (usted).',
                            ],
                            [
                                'id' => 'b',
                                'spanish' => 'Quiero comer todo y un café sin vaso.',
                                'translation' => 'Saya ingin makan semuanya dan kopi tanpa gelas.',
                                'quality' => 'trap',
                                'points' => 5,
                                'npcReply' => '¿Perdón?Bueno, le traeré nuestro plato del día y un café con leche.',
                                'feedback' => 'Kurang tepat dalam konteks restoran. Gunakan "¿Qué me recomienda?" untuk meminta saran menu spesial hari ini.',
                            ],
                            [
                                'id' => 'c',
                                'spanish' => 'Un café con leche, por favor. ¿Cuál es el plato especial?',
                                'translation' => 'Kopi susu satu, tolong. Apa hidangan spesialnya?',
                                'quality' => 'acceptable',
                                'points' => 20,
                                'npcReply' => 'Hoy tenemos paella valenciana recién hecha. ¡Ahora mismo le sirvo el café!',
                                'feedback' => 'Bagus dan jelas! Struktur pertanyaan "¿Cuál es el plato especial?" sangat alami.',
                            ],
                        ],
                    ],
                    [
                        'id' => 3,
                        'npcSpanish' => '¿Qué tal estuvo la comida? ¿Le gustaría algo más?',
                        'npcTranslation' => 'Bagaimana makanannya tadi? Apakah Anda ingin sesuatu yang lain?',
                        'promptHint' => 'Puji makanannya yang lezat, minta tagihan, dan tanyakan apakah bisa bayar pakai kartu.',
                        'expectedKeywords' => ['delicioso', 'rico', 'cuenta', 'pagar', 'tarjeta'],
                        'sampleAnswer' => 'Todo estuvo delicioso. La cuenta, por favor. ¿Puedo pagar con tarjeta?',
                        'options' => [
                            [
                                'id' => 'a',
                                'spanish' => 'Todo estuvo delicioso. La cuenta, por favor. ¿Puedo pagar con tarjeta?',
                                'translation' => 'Semuanya tadi sangat lezat. Minta tagihannya, tolong. Apakah saya bisa membayar dengan kartu?',
                                'quality' => 'optimal',
                                'points' => 25,
                                'npcReply' => '¡Me alegro mucho! Sí, claro, aceptamos tarjeta. Aquí tiene el datáfono.',
                                'feedback' => 'Sempurna! Menggunakan pretérito "estuvo delicioso" tepat untuk menilai makanan yang baru saja selesai disantap.',
                            ],
                            [
                                'id' => 'b',
                                'spanish' => 'Gracias, está muy rico. ¿Cuánto cuesta todo?',
                                'translation' => 'Terima kasih, rasanya sangat enak. Berapa harga semuanya?',
                                'quality' => 'acceptable',
                                'points' => 20,
                                'npcReply' => 'Muchas gracias. Son veinticuatro euros en total.',
                                'feedback' => 'Sangat baik! "¿Cuánto cuesta?" adalah ungkapan standar untuk menanyakan total harga.',
                            ],
                            [
                                'id' => 'c',
                                'spanish' => 'La carta por favor, puedo pagar en tarjeta.',
                                'translation' => '(Salah kosakata) Menunya tolong, saya bisa bayar di dalam kartu.',
                                'quality' => 'trap',
                                'points' => 5,
                                'npcReply' => 'Ah, ¿quiere decir "la cuenta"? Sí, puede pagar con tarjeta.',
                                'feedback' => 'Jangan tertukar! "La carta" artinya daftar menu, sedangkan tagihan/bon adalah "la cuenta". Selain itu gunakan "pagar CON tarjeta" (bukan "en tarjeta").',
                            ],
                        ],
                    ],
                ],
            ],
            [
                'id' => 'hotel-barcelona',
                'title' => 'Check-in en el Hotel de Barcelona',
                'subtitle' => 'Konfirmasi reservasi kamar, menanyakan fasilitas, dan mengatasi kunci yang rusak.',
                'difficulty' => 'intermediate',
                'location' => 'Hotel Miramar, Barcelona',
                'npcName' => 'Elena',
                'npcRole' => 'Recepcionista (Resepsionis Hotel)',
                'culturalNote' => 'Di Spanyol, lantai dasar disebut "planta baja", sehingga "primer piso" (lantai satu) sebenarnya berada satu tingkat di atas lantai dasar.',
                'turns' => [
                    [
                        'id' => 1,
                        'npcSpanish' => '¡Hola, buenos días! Bienvenido al Hotel Miramar. ¿En qué puedo ayudarle?',
                        'npcTranslation' => 'Halo, selamat pagi! Selamat datang di Hotel Miramar. Ada yang bisa saya bantu?',
                        'promptHint' => 'Sebutkan nama Anda dan katakan bahwa Anda punya reservasi kamar.',
                        'expectedKeywords' => ['tengo', 'reserva', 'llamo', 'habitación'],
                        'sampleAnswer' => 'Buenos días, tengo una reserva a mi nombre.',
                        'options' => [
                            [
                                'id' => 'a',
                                'spanish' => 'Buenos días. Tengo una reserva para dos noches. Me llamo Ana.',
                                'translation' => 'Selamat pagi. Saya punya reservasi untuk dua malam. Nama saya Ana.',
                                'quality' => 'optimal',
                                'points' => 25,
                                'npcReply' => 'Perfecto, señora Ana. Aquí veo su reserva de habitación doble con vista al mar.',
                                'feedback' => 'Tepat! "Tengo una reserva" dan "Me llamo..." adalah kombinasi paling natural saat check-in.',
                            ],
                            [
                                'id' => 'b',
                                'spanish' => 'Hola, necesito una habitación para dormir hoy.',
                                'translation' => 'Halo, saya butuh satu kamar untuk tidur hari ini.',
                                'quality' => 'acceptable',
                                'points' => 15,
                                'npcReply' => 'Déjeme revisar si tenemos disponibilidad... ¡Sí, nos queda una habitación libre!',
                                'feedback' => 'Kalimatnya benar secara tata bahasa jika Anda belum memesan kamar sebelumnya (walk-in).',
                            ],
                            [
                                'id' => 'c',
                                'spanish' => 'Soy una reserva en este hotel.',
                                'translation' => '(Salah verba) Saya adalah sebuah reservasi di hotel ini.',
                                'quality' => 'trap',
                                'points' => 5,
                                'npcReply' => '¿Tiene una reserva? Entiendo, ¿a qué nombre está?',
                                'feedback' => 'Gunakan "Tengo una reserva" (Saya punya reservasi), bukan "Soy una reserva" (Saya adalah reservasi).',
                            ],
                        ],
                    ],
                    [
                        'id' => 2,
                        'npcSpanish' => 'Su habitación es la trescientos cuatro. ¿Tiene alguna pregunta sobre los servicios del hotel?',
                        'npcTranslation' => 'Kamar Anda nomor 304. Apakah Anda punya pertanyaan tentang layanan hotel?',
                        'promptHint' => 'Tanyakan jam berapa sarapan disajikan dan apakah ada Wi-Fi gratis.',
                        'expectedKeywords' => ['hora', 'desayuno', 'hay', 'wifi', 'gratis'],
                        'sampleAnswer' => '¿A qué hora es el desayuno? ¿Y hay wifi gratis?',
                        'options' => [
                            [
                                'id' => 'a',
                                'spanish' => 'Sí, ¿a qué hora es el desayuno y hay wifi gratis en la habitación?',
                                'translation' => 'Ya, jam berapa sarapannya dan apakah ada Wi-Fi gratis di kamar?',
                                'quality' => 'optimal',
                                'points' => 25,
                                'npcReply' => 'El desayuno se sirve desde las siete hasta las diez, y el wifi es gratis en todo el hotel.',
                                'feedback' => 'Luar biasa! Anda memadukan "¿A qué hora es...?" (menanyakan jadwal acara) dan "¿Hay...?" (menanyakan keberadaan fasilitas).',
                            ],
                            [
                                'id' => 'b',
                                'spanish' => '¿Qué hora es el desayuno? ¿Dónde es el wifi?',
                                'translation' => 'Pukul berapa sekarang sarapan? Di mana adalah Wi-Fi?',
                                'quality' => 'trap',
                                'points' => 5,
                                'npcReply' => 'El desayuno empieza a las siete, y la contraseña del wifi está en su tarjeta.',
                                'feedback' => 'Untuk menanyakan "pada jam berapa" suatu acara berlangsung, wajib gunakan preposisi "A": "¿A qué hora es el desayuno?". Untuk menanyakan ketersediaan fasilitas, gunakan "¿Hay wifi gratis?".',
                            ],
                            [
                                'id' => 'c',
                                'spanish' => '¿Cuándo empieza el desayuno por la mañana?',
                                'translation' => 'Kapan sarapan dimulai pada pagi hari?',
                                'quality' => 'acceptable',
                                'points' => 20,
                                'npcReply' => 'Empieza a las siete en punto en el comedor de la planta baja.',
                                'feedback' => 'Benar dan alami! Verba "empezar" mengalami perubahan e→ie menjadi "empieza".',
                            ],
                        ],
                    ],
                    [
                        'id' => 3,
                        'npcSpanish' => '(Unos minutos después...) ¡Hola de nuevo! ¿Todo está bien con su habitación?',
                        'npcTranslation' => '(Beberapa menit kemudian...) Halo lagi! Apakah semuanya baik-baik saja dengan kamar Anda?',
                        'promptHint' => 'Laporkan dengan sopan bahwa kunci kamar Anda tidak berfungsi.',
                        'expectedKeywords' => ['llave', 'no', 'funciona', 'tarjeta', 'abrir'],
                        'sampleAnswer' => 'Disculpe, mi llave no funciona.',
                        'options' => [
                            [
                                'id' => 'a',
                                'spanish' => 'Disculpe, tengo un problema: mi llave no funciona y no puedo abrir la puerta.',
                                'translation' => 'Permisi, saya punya masalah: kunci saya tidak berfungsi dan saya tidak bisa membuka pintu.',
                                'quality' => 'optimal',
                                'points' => 25,
                                'npcReply' => '¡Oh, lo siento mucho! Voy a activarle una tarjeta nueva ahora mismo.',
                                'feedback' => 'Sangat jelas dan sopan! "Mi llave no funciona" adalah frasa kunci saat kartu/kunci hotel bermasalah.',
                            ],
                            [
                                'id' => 'b',
                                'spanish' => 'Mi llave no funciona, por favor ayúdame.',
                                'translation' => 'Kunci saya tidak berfungsi, tolong bantu saya.',
                                'quality' => 'acceptable',
                                'points' => 20,
                                'npcReply' => 'No se preocupe, le doy otra llave inmediatamente.',
                                'feedback' => 'Bagus! Pesan tersampaikan dengan tepat.',
                            ],
                            [
                                'id' => 'c',
                                'spanish' => 'Mi habitación no es trabaja.',
                                'translation' => '(Terjemahan harfiah keliru) Kamar saya tidak adalah bekerja.',
                                'quality' => 'trap',
                                'points' => 5,
                                'npcReply' => '¿La llave no abre? Ahora mismo se la cambio.',
                                'feedback' => 'Dalam bahasa Spanyol, benda/mesin yang "tidak berfungsi" memakai verba "no funciona" (bukan "no trabaja" seperti "doesn\'t work" dalam bahasa Inggris).',
                            ],
                        ],
                    ],
                ],
            ],
            [
                'id' => 'nuevo-amigo-sevilla',
                'title' => 'Conociendo a un Nuevo Amigo en Sevilla',
                'subtitle' => 'Berkenalan secara akrab (tú), menceritakan asal, usia, dan rutinitas harian.',
                'difficulty' => 'upper beginner',
                'location' => 'Plaza de España, Sevilla',
                'npcName' => 'Mateo',
                'npcRole' => 'Estudiante Universitario',
                'culturalNote' => 'Di kalangan anak muda Spanyol, sapaan langsung menggunakan bentuk akrab "tú" (bukan "usted"), misalnya "¿Cómo te llamas?" dan "¿De dónde eres?".',
                'turns' => [
                    [
                        'id' => 1,
                        'npcSpanish' => '¡Hola! Soy Mateo. Qué bonito día en Sevilla, ¿verdad? ¿Cómo te llamas y de dónde eres?',
                        'npcTranslation' => 'Halo! Aku Mateo. Hari yang indah di Sevilla, kan? Siapa namamu dan dari mana asalmu?',
                        'promptHint' => 'Perkenalkan nama Anda, katakan Anda berasal dari Indonesia, dan ucapkan senang bertemu dengannya.',
                        'expectedKeywords' => ['llamo', 'soy', 'indonesia', 'gusto', 'encantado', 'encantada'],
                        'sampleAnswer' => '¡Hola Mateo! Me llamo Budi y soy de Indonesia. ¡Mucho gusto en conocerte!',
                        'options' => [
                            [
                                'id' => 'a',
                                'spanish' => '¡Hola, Mateo! Me llamo Sari y soy de Indonesia. ¡Mucho gusto en conocerte!',
                                'translation' => 'Halo, Mateo! Namaku Sari dan aku berasal dari Indonesia. Senang bertemu denganmu!',
                                'quality' => 'optimal',
                                'points' => 25,
                                'npcReply' => '¡De Indonesia! ¡Qué genial! Encantado de conocerte también.',
                                'feedback' => 'Sangat alami! Karena Mateo menyapa dengan "tú" (te llamas, eres), membalas dengan "conocerte" (informal) sangat tepat.',
                            ],
                            [
                                'id' => 'b',
                                'spanish' => 'Hola, estoy de Indonesia y me llama Sari.',
                                'translation' => '(Salah verba) Halo, saya sedang berada dari Indonesia dan dia memanggil saya Sari.',
                                'quality' => 'trap',
                                'points' => 5,
                                'npcReply' => '¡Ah, eres de Indonesia! ¡Bienvenida a España!',
                                'feedback' => 'Asal negara selalu menggunakan verba SER ("Soy de Indonesia", bukan "Estoy de Indonesia"), dan untuk "namaku" gunakan bentuk yo: "Me llamo...".',
                            ],
                            [
                                'id' => 'c',
                                'spanish' => 'Soy de Indonesia. Es un placer conocerle, señor.',
                                'translation' => 'Saya dari Indonesia. Suatu kehormatan bertemu Anda (sangat formal), Tuan.',
                                'quality' => 'acceptable',
                                'points' => 15,
                                'npcReply' => '¡Jaja, no me llames señor! Puedes tutearme. ¡Bienvenido!',
                                'feedback' => 'Kalimatnya benar secara grammar, tetapi terlalu kaku (usted/conocerle) untuk percakapan santai sesama teman sebaya.',
                            ],
                        ],
                    ],
                    [
                        'id' => 2,
                        'npcSpanish' => 'Yo estudio arquitectura aquí y tengo veintiún años. ¿Cuántos años tienes tú y a qué hora empieza tu clase de español?',
                        'npcTranslation' => 'Aku kuliah arsitektur di sini dan umurku 21 tahun. Berapa umurmu dan jam berapa kelas bahasa Spanyolmu mulai?',
                        'promptHint' => 'Sebutkan usia Anda dengan verba "tener" dan katakan kelas mulai pukul delapan tepat.',
                        'expectedKeywords' => ['tengo', 'años', 'empieza', 'ocho', 'punto'],
                        'sampleAnswer' => 'Tengo veinte años y mi clase empieza a las ocho en punto.',
                        'options' => [
                            [
                                'id' => 'a',
                                'spanish' => 'Tengo veinte años. Mi clase empieza a las ocho en punto por la mañana.',
                                'translation' => 'Umurku 20 tahun. Kelasku mulai pukul delapan tepat di pagi hari.',
                                'quality' => 'optimal',
                                'points' => 25,
                                'npcReply' => '¡Qué temprano! Yo también me levanto a las siete todos los días.',
                                'feedback' => 'Tepat sekali! Usia memakai "Tengo ... años" dan jam dimulainya kegiatan memakai preposisi "a las ... en punto".',
                            ],
                            [
                                'id' => 'b',
                                'spanish' => 'Tengo veinte años y me levanto a las siete para ir a clase.',
                                'translation' => 'Umurku 20 tahun dan aku bangun jam tujuh untuk pergi ke kelas.',
                                'quality' => 'acceptable',
                                'points' => 20,
                                'npcReply' => '¡Muy bien! Madrugar es bueno para aprovechar el día.',
                                'feedback' => 'Bagus! Penggunaan verba refleksif "me levanto" dan preposisi tujuan "para ir" sudah tepat.',
                            ],
                            [
                                'id' => 'c',
                                'spanish' => 'Soy veinte años y la clase empieza en las ocho.',
                                'translation' => '(Salah verba & preposisi) Saya adalah 20 tahun dan kelas mulai di dalam jam delapan.',
                                'quality' => 'trap',
                                'points' => 5,
                                'npcReply' => 'Ah, tienes veinte años y empiezas a las ocho. ¡Qué bien!',
                                'feedback' => 'Ingat dua aturan emas ini: usia memakai TENER ("Tengo veinte años", bukan "Soy"), dan jam memakai preposisi A ("a las ocho", bukan "en las ocho").',
                            ],
                        ],
                    ],
                ],
            ],
        ];
    }
}
