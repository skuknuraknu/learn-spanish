<?php

namespace Tests\Feature;

use App\Models\LearningModule;
use App\Models\LearningSection;
use App\Models\Sentence;
use App\Models\StudySession;
use App\Models\User;
use App\Models\UserSentenceProgress;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CoreLearningFeaturesTest extends TestCase
{
    use RefreshDatabase;

    public function test_sm2_spaced_repetition_queue_and_interval_progression(): void
    {
        $user = User::factory()->create();

        $dueSentence = Sentence::create([
            'spanish_text' => 'Quisiera una mesa para dos.',
            'translation' => 'I would like a table for two.',
            'difficulty_level' => 'beginner',
            'category' => 'Restaurante',
        ]);

        $futureSentence = Sentence::create([
            'spanish_text' => 'La cuenta, por favor.',
            'translation' => 'The check, please.',
            'difficulty_level' => 'beginner',
            'category' => 'Pagos',
        ]);

        UserSentenceProgress::create([
            'user_id' => $user->id,
            'sentence_id' => $dueSentence->id,
            'status' => 'learning',
            'review_count' => 1,
            'ease_factor' => 2.5,
            'interval_days' => 1,
            'repetitions' => 1,
            'last_reviewed_at' => now()->subDays(2),
            'next_review_at' => now()->subHour(),
        ]);

        UserSentenceProgress::create([
            'user_id' => $user->id,
            'sentence_id' => $futureSentence->id,
            'status' => 'mastered',
            'review_count' => 3,
            'ease_factor' => 2.6,
            'interval_days' => 6,
            'repetitions' => 2,
            'last_reviewed_at' => now(),
            'next_review_at' => now()->addDays(6),
        ]);

        // 1. Check SRS Review page shows only the due sentence in dueCards
        $this->actingAs($user)->get(route('review'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('review')
                    ->has('dueCards', 1)
                    ->where('dueCards.0.sentence_id', $dueSentence->id)
                    ->where('stats.dueCount', 1)
                    ->where('srsDueCount', 1),
            );

        // 2. Finish SRS Review with 'easy' rating -> repetitions becomes 2, interval becomes 6 days, ease_factor increases to 2.6
        $this->actingAs($user)->post(route('review.finish'), [
            'results' => [
                [
                    'sentence_id' => $dueSentence->id,
                    'is_correct' => true,
                    'rating' => 'easy',
                ],
            ],
            'score' => 20,
            'accuracy' => 100,
        ])->assertRedirect();

        $updated = UserSentenceProgress::where('user_id', $user->id)
            ->where('sentence_id', $dueSentence->id)
            ->firstOrFail();

        $this->assertSame('mastered', $updated->status);
        $this->assertSame(2, $updated->repetitions);
        $this->assertSame(6, $updated->interval_days);
        $this->assertEqualsWithDelta(2.6, $updated->ease_factor, 0.01);
        $this->assertTrue($updated->next_review_at->isFuture());

        // 3. No more due cards now
        $this->assertSame(0, UserSentenceProgress::dueForReview($user->id)->count());
        $this->assertSame(1, StudySession::where('user_id', $user->id)->where('mode', 'srs')->count());
    }

    public function test_quiz_page_provides_sentence_builder_questions_and_records_session(): void
    {
        $user = User::factory()->create();
        $module = LearningModule::factory()->create(['order_index' => 1]);
        $section = LearningSection::factory()->for($module, 'module')->create(['order_index' => 1]);

        $sentence = Sentence::create([
            'learning_section_id' => $section->id,
            'spanish_text' => 'Quiero un café con leche.',
            'translation' => 'I want a coffee with milk.',
            'difficulty_level' => 'beginner',
            'category' => 'Restaurante',
            'order_index' => 1,
        ]);

        $this->actingAs($user)->get(route('quiz.section', $section))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('quiz')
                    ->has('sentenceBuilderQuestions', 1)
                    ->where('sentenceBuilderQuestions.0.sentence_id', $sentence->id)
                    ->where('sentenceBuilderQuestions.0.tokens', ['Quiero', 'un', 'café', 'con', 'leche']),
            );

        $this->actingAs($user)->post(route('quiz.finish'), [
            'results' => [
                ['sentence_id' => $sentence->id, 'is_correct' => true, 'rating' => 'easy'],
            ],
            'score' => 20,
            'mode' => 'sentence_builder',
            'accuracy' => 100,
            'learning_section_id' => $section->id,
        ])->assertRedirect();

        $this->assertDatabaseHas('study_sessions', [
            'user_id' => $user->id,
            'mode' => 'sentence_builder',
            'score' => 20,
        ]);
    }

    public function test_verb_conjugation_trainer_loads_catalog_and_records_drill_session(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get(route('conjugation'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('conjugation')
                    ->has('verbs', 10)
                    ->has('pronouns', 6)
                    ->has('drills', 12),
            );

        $this->actingAs($user)->post(route('conjugation.finish'), [
            'score' => 180,
            'questions_count' => 12,
            'correct_count' => 11,
            'accuracy' => 92,
        ])->assertRedirect();

        $this->assertDatabaseHas('study_sessions', [
            'user_id' => $user->id,
            'mode' => 'conjugation',
            'score' => 180,
            'accuracy' => 92,
        ]);
    }

    public function test_dictation_mode_and_speech_accent_preference_persist_correctly(): void
    {
        $user = User::factory()->create();

        $sentence = Sentence::create([
            'spanish_text' => '¿Dónde está la estación?',
            'translation' => 'Where is the station?',
            'difficulty_level' => 'intermediate',
            'category' => 'Direcciones',
        ]);

        // Save Mexican Spanish accent preference
        $this->actingAs($user)->post(route('settings.preferences'), [
            'speechAccent' => 'es-MX',
        ])->assertRedirect();

        $user->refresh();
        $this->assertSame('es-MX', $user->learningPreferences()['speechAccent']);

        // Finish a Dictation session via TypingPracticeController
        $this->actingAs($user)->post(route('typing.finish'), [
            'results' => [
                ['sentence_id' => $sentence->id, 'is_correct' => true, 'rating' => 'easy'],
            ],
            'score' => 25,
            'accuracy' => 100,
            'mode' => 'dictation',
        ])->assertRedirect();

        $this->assertDatabaseHas('study_sessions', [
            'user_id' => $user->id,
            'mode' => 'dictation',
            'score' => 25,
        ]);
    }
}
