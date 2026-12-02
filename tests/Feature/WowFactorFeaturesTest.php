<?php

namespace Tests\Feature;

use App\Models\Sentence;
use App\Models\User;
use App\Models\UserSentenceProgress;
use App\Models\WordBreakdown;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WowFactorFeaturesTest extends TestCase
{
    use RefreshDatabase;

    public function test_multibyte_accented_words_ending_in_a_acute_do_not_corrupt_utf8_in_matching_typing_or_quiz(): void
    {
        $user = User::factory()->create();

        $sentence = Sentence::create([
            'spanish_text' => '¿Dónde está mi papá?',
            'translation' => 'Where is my dad?',
            'difficulty_level' => 'beginner',
            'category' => 'Familia',
        ]);

        WordBreakdown::create([
            'sentence_id' => $sentence->id,
            'word' => 'está',
            'literal_translation' => 'is (located)',
            'part_of_speech' => 'verb',
            'grammar_notes' => '3rd person singular of estar.',
            'order_index' => 1,
        ]);

        WordBreakdown::create([
            'sentence_id' => $sentence->id,
            'word' => 'papá?',
            'literal_translation' => 'dad',
            'part_of_speech' => 'noun',
            'grammar_notes' => 'Masculine singular.',
            'order_index' => 2,
        ]);

        // Matching Game must preserve valid UTF-8 for "está" and "papá"
        $this->actingAs($user)->get(route('matching'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('matching-game')
                    ->has('pairs', 2),
            );

        // Typing Practice must preserve valid UTF-8 for "está" and "papá"
        $this->actingAs($user)->get(route('typing'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('typing-practice')
                    ->has('questions', 1),
            );

        // Quiz (which builds both matching pairs and typing questions) must also encode cleanly
        $this->actingAs($user)->get(route('quiz'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('quiz')
                    ->has('questions', 1),
            );
    }

    public function test_roleplay_scenarios_load_and_finish_records_study_session(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get(route('roleplay'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('roleplay')
                    ->has('scenarios', 3)
                    ->where('scenarios.0.id', 'restaurante-madrid'),
            );

        $this->actingAs($user)->post(route('roleplay.finish'), [
            'scenario_id' => 'restaurante-madrid',
            'score' => 75,
            'turns_count' => 3,
            'optimal_count' => 3,
            'accuracy' => 100,
        ])->assertRedirect();

        $this->assertDatabaseHas('study_sessions', [
            'user_id' => $user->id,
            'mode' => 'roleplay',
            'score' => 75,
            'accuracy' => 100,
        ]);
    }

    public function test_interactive_stories_load_with_tokenized_glossary_and_record_comprehension_session(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get(route('stories'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('stories')
                    ->has('stories', 3)
                    ->where('stories.0.id', 'domingo-madrid'),
            );

        $this->actingAs($user)->post(route('stories.finish'), [
            'story_id' => 'domingo-madrid',
            'score' => 95,
            'questions_count' => 3,
            'correct_count' => 3,
            'accuracy' => 100,
        ])->assertRedirect();

        $this->assertDatabaseHas('study_sessions', [
            'user_id' => $user->id,
            'mode' => 'stories',
            'score' => 95,
            'accuracy' => 100,
        ]);
    }

    public function test_bookmarking_sentences_and_words_enables_custom_bookmark_deck_and_dashboard_leaderboard(): void
    {
        $user = User::factory()->create();

        $bookmarkedSentence = Sentence::create([
            'spanish_text' => 'Mi llave no funciona.',
            'translation' => 'My key does not work.',
            'difficulty_level' => 'intermediate',
            'category' => 'Hotel',
        ]);

        $otherSentence = Sentence::create([
            'spanish_text' => 'Hola, buenos días.',
            'translation' => 'Hello, good morning.',
            'difficulty_level' => 'beginner',
            'category' => 'Saludos',
        ]);

        $word = WordBreakdown::create([
            'sentence_id' => $bookmarkedSentence->id,
            'word' => 'llave',
            'literal_translation' => 'key',
            'part_of_speech' => 'noun',
            'order_index' => 1,
        ]);

        WordBreakdown::create([
            'sentence_id' => $otherSentence->id,
            'word' => 'Hola',
            'literal_translation' => 'Hello',
            'part_of_speech' => 'interjection',
            'order_index' => 1,
        ]);

        // Toggle bookmark via vocabulary endpoint
        $this->actingAs($user)->post(route('vocabulary.bookmark', $word))->assertRedirect();

        $progress = UserSentenceProgress::where('user_id', $user->id)
            ->where('sentence_id', $bookmarkedSentence->id)
            ->firstOrFail();

        $this->assertTrue($progress->is_bookmarked);

        // Filter vocabulary by status=bookmarked
        $this->actingAs($user)->get(route('vocabulary', ['status' => 'bookmarked']))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('vocabulary')
                    ->has('items.data', 1)
                    ->where('items.data.0.word', 'llave')
                    ->where('stats.bookmarkedWords', 1),
            );

        // Launch custom bookmark deck in Quiz
        $this->actingAs($user)->get(route('quiz', ['bookmarked' => 1]))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('quiz')
                    ->where('isBookmarkedDeck', true)
                    ->where('bookmarkedCount', 1)
                    ->has('questions', 1)
                    ->where('questions.0.sentence_id', $bookmarkedSentence->id),
            );

        // Dashboard shows leaderboard and bookmarkedCount
        $this->actingAs($user)->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('dashboard')
                    ->where('srs.bookmarkedCount', 1)
                    ->has('leaderboard', 5),
            );
    }
}
