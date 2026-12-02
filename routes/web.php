<?php

use App\Http\Controllers\ConjugationController;
use App\Http\Controllers\DailyLearningController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\LearningController;
use App\Http\Controllers\MatchingGameController;
use App\Http\Controllers\ModuleController;
use App\Http\Controllers\QuizController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\RoleplayController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\StoryController;
use App\Http\Controllers\TypingPracticeController;
use App\Http\Controllers\VocabularyController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/dashboard');

Route::get('/dashboard', [DashboardController::class, 'show'])->name('dashboard');
Route::get('/daily-learning', [DailyLearningController::class, 'show'])->name('daily-learning')->block();
Route::post('/daily-learning/finish', [DailyLearningController::class, 'finish'])->name('daily-learning.finish')->block();
Route::get('/modules', [ModuleController::class, 'index'])->name('modules');
Route::get('/learn', [LearningController::class, 'resume'])->name('learn');
Route::get('/learn/{learningSection}', [LearningController::class, 'show'])->name('learn.section');
Route::post('/sentences/{sentence}/mastered', [LearningController::class, 'markMastered'])->name('sentences.mastered');
Route::post('/sentences/{sentence}/bookmark', [LearningController::class, 'toggleBookmark'])->name('sentences.bookmark');

Route::get('/review', [ReviewController::class, 'show'])->name('review');
Route::post('/review/finish', [ReviewController::class, 'finish'])->name('review.finish');

Route::get('/conjugation', [ConjugationController::class, 'show'])->name('conjugation');
Route::post('/conjugation/finish', [ConjugationController::class, 'finish'])->name('conjugation.finish');

Route::get('/roleplay', [RoleplayController::class, 'show'])->name('roleplay');
Route::post('/roleplay/finish', [RoleplayController::class, 'finish'])->name('roleplay.finish');

Route::get('/stories', [StoryController::class, 'show'])->name('stories');
Route::post('/stories/finish', [StoryController::class, 'finish'])->name('stories.finish');
Route::inertia('/songs', 'songs')->name('songs');

Route::get('/quiz', [QuizController::class, 'show'])->name('quiz');
Route::get('/quiz/{learningSection}', [QuizController::class, 'show'])->name('quiz.section');
Route::post('/quiz/finish', [QuizController::class, 'finish'])->name('quiz.finish');

Route::get('/matching', [MatchingGameController::class, 'show'])->name('matching');
Route::get('/matching/{learningSection}', [MatchingGameController::class, 'show'])->name('matching.section');
Route::post('/matching/finish', [MatchingGameController::class, 'finish'])->name('matching.finish');

Route::get('/typing', [TypingPracticeController::class, 'show'])->name('typing');
Route::get('/typing/{learningSection}', [TypingPracticeController::class, 'show'])->name('typing.section');
Route::post('/typing/finish', [TypingPracticeController::class, 'finish'])->name('typing.finish');

Route::get('/vocabulary', [VocabularyController::class, 'index'])->name('vocabulary');
Route::post('/vocabulary/{wordBreakdown}/mastery', [VocabularyController::class, 'toggleMastery'])->name('vocabulary.mastery');
Route::post('/vocabulary/{wordBreakdown}/bookmark', [VocabularyController::class, 'toggleBookmark'])->name('vocabulary.bookmark');

Route::get('/settings', [SettingsController::class, 'show'])->name('settings');
Route::patch('/settings/profile', [SettingsController::class, 'updateProfile'])->name('settings.profile');
Route::put('/settings/password', [SettingsController::class, 'updatePassword'])->name('settings.password');
Route::post('/settings/preferences', [SettingsController::class, 'updatePreferences'])->name('settings.preferences');
Route::post('/settings/reset-progress', [SettingsController::class, 'resetProgress'])->name('settings.reset-progress');
Route::delete('/settings/account', [SettingsController::class, 'deleteAccount'])->name('settings.account');
