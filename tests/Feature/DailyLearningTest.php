<?php

namespace Tests\Feature;

use App\Models\LearningModule;
use App\Models\LearningSection;
use App\Models\Sentence;
use App\Models\User;
use App\Models\UserSentenceProgress;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DailyLearningTest extends TestCase
{
    use RefreshDatabase;

    public function test_daily_session_uses_due_reviews_active_module_and_a_past_mistake(): void
    {
        $this->travelTo(now()->startOfDay()->addHours(10));
        $user = User::factory()->create();
        $module = LearningModule::factory()->create(['order_index' => 1]);
        $section = LearningSection::factory()->for($module, 'module')->create();
        $practice = Sentence::factory()->for($section, 'section')->create([
            'spanish_text' => 'Quiero un café.',
            'translation' => 'Saya mau kopi.',
        ]);
        $distractor = Sentence::factory()->for($section, 'section')->create(['translation' => 'Saya mau teh.']);
        $review = Sentence::factory()->count(4)->create();
        $retry = Sentence::factory()->create();

        foreach ($review as $index => $sentence) {
            UserSentenceProgress::create([
                'user_id' => $user->id,
                'sentence_id' => $sentence->id,
                'status' => 'mastered',
                'repetitions' => 2,
                'review_count' => 2,
                'next_review_at' => now()->subHours(4 - $index),
            ]);
        }

        UserSentenceProgress::create([
            'user_id' => $user->id,
            'sentence_id' => $retry->id,
            'status' => 'learning',
            'repetitions' => 0,
            'review_count' => 3,
            'last_reviewed_at' => now()->subDay(),
            'next_review_at' => now()->subHour(),
        ]);

        $this->actingAs($user)->get(route('daily-learning'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('daily-learning')
                ->where('sectionTitle', $section->title)
                ->has('cards', 5)
                ->where('cards.0.sentenceId', $review[0]->id)
                ->where('cards.2.sentenceId', $review[2]->id)
                ->where('cards.3.sentenceId', $practice->id)
                ->where('cards.3.kind', 'practice')
                ->where('cards.4.sentenceId', $retry->id)
                ->where('cards.4.kind', 'retry'));

        $payload = [
            'token' => session('daily_learning.plan.token'),
            'answers' => [
                ['sentence_id' => $review[0]->id, 'response' => 'remembered'],
                ['sentence_id' => $review[1]->id, 'response' => 'remembered'],
                ['sentence_id' => $review[2]->id, 'response' => 'remembered'],
                ['sentence_id' => $practice->id, 'response' => $distractor->translation],
                ['sentence_id' => $retry->id, 'response' => 'remembered'],
            ],
        ];

        $this->post(route('daily-learning.finish'), $payload)->assertRedirectToRoute('daily-learning');
        $this->post(route('daily-learning.finish'), $payload)->assertRedirectToRoute('daily-learning');

        $this->assertDatabaseCount('study_sessions', 1);
        $this->assertDatabaseHas('study_sessions', [
            'user_id' => $user->id,
            'learning_section_id' => $section->id,
            'mode' => 'daily_learning',
            'questions_count' => 5,
            'correct_count' => 4,
            'accuracy' => 80,
            'score' => 40,
        ]);
        $this->assertDatabaseHas('user_sentence_progress', ['sentence_id' => $retry->id, 'review_count' => 4]);
        $this->assertDatabaseHas('user_sentence_progress', ['sentence_id' => $practice->id, 'status' => 'learning']);

        $this->get(route('daily-learning'))->assertInertia(fn (Assert $page) => $page
            ->has('cards', 0)
            ->where('summary', ['total' => 5, 'correct' => 4, 'score' => 40]));
        $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
            ->where('dailyLearning.completed', true)
            ->where('recentSessions.0.mode', 'daily_learning'));
        $this->travel(1)->day();
        $this->get(route('daily-learning'))->assertInertia(fn (Assert $page) => $page->where('summary', null));
    }

    public function test_a_guest_finish_is_scoped_to_the_browser_and_rejects_sentences_outside_its_plan(): void
    {
        User::factory()->create();
        $section = LearningSection::factory()->for(LearningModule::factory(), 'module')->create();
        $practice = Sentence::factory()->for($section, 'section')->create();
        $unplanned = Sentence::factory()->create();

        $this->get(route('daily-learning'))->assertInertia(fn (Assert $page) => $page
            ->has('cards', 1)
            ->where('cards.0.sentenceId', $practice->id)
            ->where('cards.0.choices', []));

        $token = session('daily_learning.plan.token');
        $this->from(route('daily-learning'))->post(route('daily-learning.finish'), [
            'token' => $token,
            'answers' => [['sentence_id' => $unplanned->id, 'response' => 'remembered']],
        ])->assertSessionHasErrors('answers');

        $this->post(route('daily-learning.finish'), [
            'token' => $token,
            'answers' => [['sentence_id' => $practice->id, 'response' => 'remembered']],
        ])->assertRedirectToRoute('daily-learning');

        $this->assertDatabaseEmpty('study_sessions');
        $this->assertDatabaseEmpty('user_sentence_progress');
        $this->get(route('daily-learning'))->assertInertia(fn (Assert $page) => $page
            ->where('summary', ['total' => 1, 'correct' => 1, 'score' => 0]));
    }

    public function test_daily_session_handles_an_empty_catalog(): void
    {
        $this->get(route('daily-learning'))->assertInertia(fn (Assert $page) => $page
            ->component('daily-learning')
            ->has('cards', 0)
            ->where('summary', null));
    }
}
