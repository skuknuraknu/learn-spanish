<?php

namespace Tests\Feature;

use App\Models\Sentence;
use App\Models\User;
use App\Models\UserSentenceProgress;
use App\Models\WordBreakdown;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MatchingGameTest extends TestCase
{
    use RefreshDatabase;

    public function test_matching_game_page_loads_with_word_pairs(): void
    {
        $user = User::factory()->create();

        $sentence = Sentence::create([
            'spanish_text' => 'Hola amigo mío',
            'translation' => 'Halo temanku',
            'difficulty_level' => 'beginner',
            'category' => 'Greetings',
        ]);

        WordBreakdown::create([
            'sentence_id' => $sentence->id,
            'word' => 'Hola',
            'literal_translation' => 'Halo',
            'part_of_speech' => 'interjection',
            'grammar_notes' => 'Sapaan umum dalam bahasa Spanyol.',
            'order_index' => 1,
        ]);

        WordBreakdown::create([
            'sentence_id' => $sentence->id,
            'word' => 'amigo',
            'literal_translation' => 'teman',
            'part_of_speech' => 'noun',
            'grammar_notes' => 'Kata benda maskulin tunggal.',
            'order_index' => 2,
        ]);

        $response = $this->actingAs($user)->get(route('matching'));

        $response->assertOk()->assertInertia(
            fn (Assert $page) => $page
                ->component('matching-game')
                ->has('pairs', 2)
                ->where('pairs.0.spanish', fn (string $val) => in_array($val, ['Hola', 'amigo'], true)),
        );
    }

    public function test_matching_game_finish_records_sentence_progress(): void
    {
        $user = User::factory()->create();

        $sentence = Sentence::create([
            'spanish_text' => 'Buenos días',
            'translation' => 'Selamat pagi',
            'difficulty_level' => 'beginner',
            'category' => 'Greetings',
        ]);

        $response = $this->actingAs($user)->post(route('matching.finish'), [
            'results' => [
                [
                    'sentence_id' => $sentence->id,
                    'is_correct' => true,
                    'rating' => 'easy',
                ],
            ],
            'score' => 650,
            'accuracy' => 100,
            'time_spent' => 22,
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

