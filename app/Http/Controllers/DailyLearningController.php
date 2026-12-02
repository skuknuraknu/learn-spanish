<?php

namespace App\Http\Controllers;

use App\Models\Sentence;
use App\Services\DailyLearning;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DailyLearningController extends Controller
{
    public function show(Request $request, DailyLearning $dailyLearning): Response
    {
        $user = $dailyLearning->learner($request->user());
        $session = $request->session();
        $today = now()->toDateString();
        $completed = $dailyLearning->completed($user);
        $guestCompleted = ! $user && $session->get('daily_learning.guest.completed.date') === $today;
        $summary = $completed
            ? ['total' => $completed->questions_count, 'correct' => $completed->correct_count, 'score' => $completed->score]
            : ($guestCompleted ? $session->get('daily_learning.guest.completed.summary') : null);

        $plan = null;
        if ($summary === null) {
            $plan = $session->get('daily_learning.plan');

            if (! $plan || $plan['date'] !== $today || $plan['userId'] !== $user?->id || $plan['cards'] === []) {
                $plan = $dailyLearning->plan($user, $session->get('daily_learning.guest.mastered', [])) + [
                    'date' => $today,
                    'userId' => $user?->id,
                    'token' => (string) Str::uuid(),
                    'startedAt' => now()->timestamp,
                ];
                $session->put('daily_learning.plan', $plan);
            }
        }

        return Inertia::render('daily-learning', [
            'cards' => $plan['cards'] ?? [],
            'sectionTitle' => $plan['sectionTitle'] ?? null,
            'token' => $plan['token'] ?? null,
            'summary' => $summary,
            'finishUrl' => route('daily-learning.finish', absolute: false),
        ]);
    }

    public function finish(Request $request, DailyLearning $dailyLearning): RedirectResponse
    {
        $user = $dailyLearning->learner($request->user());
        $session = $request->session();
        $today = now()->toDateString();

        if ($user ? $dailyLearning->completed($user) : $session->get('daily_learning.guest.completed.date') === $today) {
            return to_route('daily-learning');
        }

        $validated = $request->validate([
            'token' => ['required', 'uuid'],
            'answers' => ['required', 'array', 'list', 'max:5'],
            'answers.*.sentence_id' => ['required', 'integer', 'distinct'],
            'answers.*.response' => ['required', 'string', 'max:1000'],
        ]);

        $plan = $session->get('daily_learning.plan');
        if (! $plan || $plan['date'] !== $today || $plan['userId'] !== $user?->id || $plan['token'] !== $validated['token']) {
            return to_route('daily-learning')->withErrors(['token' => 'Sesi belajar sudah berubah. Mulai sesi hari ini kembali.']);
        }

        $answers = collect($validated['answers'])->keyBy('sentence_id');
        $sentenceIds = array_column($plan['cards'], 'sentenceId');
        if ($answers->count() !== count($sentenceIds) || collect($sentenceIds)->diff($answers->keys())->isNotEmpty()) {
            throw ValidationException::withMessages(['answers' => 'Jawab semua kartu dari sesi ini.']);
        }

        if (Sentence::whereKey($sentenceIds)->count() !== count($sentenceIds)) {
            $session->forget('daily_learning.plan');

            return to_route('daily-learning')->withErrors(['token' => 'Materi belajar diperbarui. Mulai sesi hari ini kembali.']);
        }

        $results = [];
        foreach ($plan['cards'] as $card) {
            $response = $answers[$card['sentenceId']]['response'];
            $choices = $card['choices'];

            if (! in_array($response, $choices ?: ['remembered', 'forgotten'], true)) {
                throw ValidationException::withMessages(['answers' => 'Pilih jawaban yang tersedia pada kartu.']);
            }

            $results[] = [
                'sentence_id' => $card['sentenceId'],
                'is_correct' => $response === ($choices ? $card['translation'] : 'remembered'),
                'kind' => $card['kind'],
            ];
        }

        if ($user) {
            $dailyLearning->record($user, $results, $plan['sectionId'], max(0, now()->timestamp - $plan['startedAt']));
        } else {
            $correctIds = array_column(array_filter($results, fn (array $result): bool => $result['is_correct']), 'sentence_id');
            $session->put('daily_learning.guest', [
                'completed' => [
                    'date' => $today,
                    'summary' => ['total' => count($results), 'correct' => count($correctIds), 'score' => 0],
                ],
                'mastered' => array_values(array_unique([...$session->get('daily_learning.guest.mastered', []), ...$correctIds])),
            ]);
        }

        $session->forget('daily_learning.plan');

        return to_route('daily-learning');
    }
}
