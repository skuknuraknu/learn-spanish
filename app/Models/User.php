<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'email', 'password', 'preferences'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Default learning and appearance preferences.
     *
     * @return array{
     *     dailyGoalMinutes: int,
     *     dailyWordsGoal: int,
     *     reminderEnabled: bool,
     *     reminderTime: string,
     *     soundEffects: bool,
     *     weeklyReport: bool,
     *     fontSize: string,
     *     speechAccent: string
     * }
     */
    public static function defaultPreferences(): array
    {
        return [
            'dailyGoalMinutes' => 15,
            'dailyWordsGoal' => 10,
            'reminderEnabled' => true,
            'reminderTime' => '19:00',
            'soundEffects' => true,
            'weeklyReport' => true,
            'fontSize' => 'normal',
            'speechAccent' => 'es-ES',
        ];
    }

    /**
     * Get the user's learning preferences merged with defaults.
     *
     * @return array{
     *     dailyGoalMinutes: int,
     *     dailyWordsGoal: int,
     *     reminderEnabled: bool,
     *     reminderTime: string,
     *     soundEffects: bool,
     *     weeklyReport: bool,
     *     fontSize: string,
     *     speechAccent: string
     * }
     */
    public function learningPreferences(): array
    {
        return array_merge(
            self::defaultPreferences(),
            is_array($this->preferences) ? $this->preferences : [],
        );
    }

    public function studySessions(): HasMany
    {
        return $this->hasMany(StudySession::class);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'preferences' => 'array',
        ];
    }
}
