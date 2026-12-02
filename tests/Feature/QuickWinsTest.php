<?php

namespace Tests\Feature;

use App\Models\LearningModule;
use App\Models\LearningSection;
use App\Models\MotivationalQuote;
use App\Models\QuizQuestion;
use App\Models\Sentence;
use App\Models\StudySession;
use App\Models\User;
use App\Models\UserSentenceProgress;
use App\Models\WordBreakdown;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class QuickWinsTest extends TestCase
{
    use RefreshDatabase;

    public function test_quiz_page_loads_curated_grammar_drill_questions(): void
    {
        $user = User::factory()->create();
        $module = LearningModule::factory()->create(['order_index' => 1]);
        $section = LearningSection::factory()->for($module, 'module')->create(['order_index' => 1]);
        $sentence = Sentence::create([
            'learning_section_id' => $section->id,
            'spanish_text' => 'Me levanto a las siete.',
            'translation' => 'I get up at seven.',
            'difficulty_level' => 'beginner',
            'category' => 'Rutina diaria',
            'order_index' => 1,
        ]);

        QuizQuestion::create([
            'learning_section_id' => $section->id,
            'sentence_id' => $sentence->id,
            'prompt' => 'I get up at seven.',
            'question_text' => 'Yo ___ a las siete.',
            'choices' => ['me levanto', 'me levantas', 'se levanta', 'te levanto'],
            'correct_answer' => 'me levanto',
            'explanation' => 'Subjek "yo" memakai pronomina refleksif "me" dan verba bentuk yo.',
            'order_index' => 1,
        ]);

        $response = $this->actingAs($user)->get(route('quiz.section', $section));

        $response->assertOk()->assertInertia(
            fn (Assert $page) => $page
                ->component('quiz')
                ->has('grammarQuestions', 1)
                ->where('grammarQuestions.0.is_grammar_drill', true)
                ->where('grammarQuestions.0.spanish_text', 'Yo ___ a las siete.')
                ->where('grammarQuestions.0.correct_answer', 'me levanto')
                ->where('grammarQuestions.0.explanation', 'Subjek "yo" memakai pronomina refleksif "me" dan verba bentuk yo.'),
        );
    }

    public function test_settings_preferences_persist_to_database_and_support_partial_updates(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post(route('settings.preferences'), [
            'dailyGoalMinutes' => 30,
            'dailyWordsGoal' => 20,
            'reminderEnabled' => false,
            'reminderTime' => '20:30',
            'soundEffects' => true,
            'weeklyReport' => false,
        ])->assertRedirect();

        $this->actingAs($user)->post(route('settings.preferences'), [
            'fontSize' => 'large',
            'soundEffects' => false,
        ])->assertRedirect();

        $user->refresh();
        $prefs = $user->learningPreferences();

        $this->assertSame(30, $prefs['dailyGoalMinutes']);
        $this->assertSame(20, $prefs['dailyWordsGoal']);
        $this->assertFalse($prefs['reminderEnabled']);
        $this->assertSame('large', $prefs['fontSize']);
        $this->assertFalse($prefs['soundEffects']);

        $this->actingAs($user)->get(route('settings'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('settings')
                    ->where('preferences.dailyWordsGoal', 20)
                    ->where('preferences.fontSize', 'large')
                    ->where('preferences.soundEffects', false),
            );
    }

    public function test_active_motivational_quotes_are_shared_from_database(): void
    {
        $user = User::factory()->create();

        MotivationalQuote::factory()->create([
            'quote_spanish' => 'Querer es poder.',
            'quote_translation' => 'Where there is a will, there is a way.',
            'author' => 'Proverbio',
            'is_active' => true,
        ]);

        MotivationalQuote::factory()->create([
            'quote_spanish' => 'Inactive quote.',
            'quote_translation' => 'Should not be shared.',
            'is_active' => false,
        ]);

        $this->actingAs($user)->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->has('quotes', 1)
                    ->where('quotes.0.es', 'Querer es poder.')
                    ->where('quotes.0.author', 'Proverbio'),
            );
    }

    public function test_finishing_practice_records_study_sessions_and_updates_dashboard_xp_and_daily_goal(): void
    {
        $user = User::factory()->create([
            'preferences' => [
                'dailyWordsGoal' => 2,
                'dailyGoalMinutes' => 15,
            ],
        ]);

        $module = LearningModule::factory()->create(['order_index' => 1]);
        $section = LearningSection::factory()->for($module, 'module')->create([
            'title' => 'Section 1: Salam',
            'order_index' => 1,
        ]);

        $sentence = Sentence::create([
            'learning_section_id' => $section->id,
            'spanish_text' => 'Buenos días',
            'translation' => 'Good morning',
            'difficulty_level' => 'beginner',
            'category' => 'Saludos',
            'order_index' => 1,
        ]);

        WordBreakdown::create([
            'sentence_id' => $sentence->id,
            'word' => 'Buenos',
            'literal_translation' => 'good',
            'part_of_speech' => 'adjective',
            'order_index' => 1,
        ]);

        WordBreakdown::create([
            'sentence_id' => $sentence->id,
            'word' => 'días',
            'literal_translation' => 'days',
            'part_of_speech' => 'noun',
            'order_index' => 2,
        ]);

        $this->actingAs($user)->post(route('quiz.finish'), [
            'results' => [
                ['sentence_id' => $sentence->id, 'is_correct' => true, 'rating' => 'easy'],
            ],
            'score' => 150,
            'mode' => 'grammar',
            'learning_section_id' => $section->id,
        ])->assertRedirect();

        $this->actingAs($user)->post(route('matching.finish'), [
            'results' => [
                ['sentence_id' => $sentence->id, 'is_correct' => true, 'rating' => 'easy'],
            ],
            'score' => 300,
            'accuracy' => 100,
            'time_spent' => 18,
            'learning_section_id' => $section->id,
        ])->assertRedirect();

        $this->assertSame(2, StudySession::where('user_id', $user->id)->count());

        $this->actingAs($user)->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('dashboard')
                    ->where('stats.totalXp', 450)
                    ->where('dailyGoal.wordsToday', 2)
                    ->where('dailyGoal.wordsGoal', 2)
                    ->where('dailyGoal.isMet', true)
                    ->where('dailyGoal.sessionsToday', 2)
                    ->has('recentSessions', 2),
            );

        // Reset progress should also clear study_sessions
        $this->actingAs($user)->post(route('settings.reset-progress'))->assertRedirect();
        $this->assertSame(0, StudySession::where('user_id', $user->id)->count());
        $this->assertSame(0, UserSentenceProgress::where('user_id', $user->id)->count());
    }
}
