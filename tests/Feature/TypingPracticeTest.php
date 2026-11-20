<?php

namespace Tests\Feature;

use App\Models\Sentence;
use App\Models\User;
use App\Models\UserSentenceProgress;
use App\Models\WordBreakdown;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TypingPracticeTest extends TestCase
{
    use RefreshDatabase;

    public function test_typing_practice_page_loads_with_cloze_and_full_questions(): void
    {
        $user = User::factory()->create();

        $sentence = Sentence::create([
            'spanish_text' => 'Buenos días amigo',
            'translation' => 'Selamat pagi teman',
            'difficulty_level' => 'beginner',
            'category' => 'Greetings',
        ]);

        WordBreakdown::create([
            'sentence_id' => $sentence->id,
            'word' => 'Buenos',
            'literal_translation' => 'Selamat / baik',
            'part_of_speech' => 'adjective',
            'grammar_notes' => 'Bentuk jamak maskulin.',
            'order_index' => 1,
        ]);

        $response = $this->actingAs($user)->get(route('typing'));

        $response->assertOk()->assertInertia(
            fn (Assert $page) => $page
                ->component('typing-practice')
                ->has('questions', 1)
                ->where('questions.0.spanish_text', 'Buenos días amigo')
                ->where('questions.0.translation', 'Selamat pagi teman')
                ->where('questions.0.cloze_answer', 'Buenos')
                ->where('questions.0.cloze_sentence', '____ días amigo'),
        );
    }

    public function test_typing_practice_finish_updates_user_sentence_progress(): void
    {
        $user = User::factory()->create();

        $sentence = Sentence::create([
            'spanish_text' => 'Muchas gracias',
            'translation' => 'Terima kasih banyak',
            'difficulty_level' => 'beginner',
            'category' => 'Greetings',
        ]);

        $response = $this->actingAs($user)->post(route('typing.finish'), [
            'results' => [
                [
                    'sentence_id' => $sentence->id,
                    'is_correct' => true,
                    'rating' => 'easy',
                ],
            ],
            'score' => 120,
        ]);

        $response->assertRedirect();

        $progress = UserSentenceProgress::where('user_id', $user->id)
            ->where('sentence_id', $sentence->id)
            ->first();

        $this->assertNotNull($progress);
        $this->assertSame('mastered', $progress->status);
        $this->assertSame(1, $progress->review_count);
    }
}

