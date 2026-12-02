<?php

namespace App\Http\Middleware;

use App\Models\MotivationalQuote;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Inertia\Middleware;
use Throwable;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'appName' => config('app.name'),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'auth' => [
                'user' => $request->user(),
            ],
            'preferences' => fn () => $this->resolvePreferences($request),
            'quotes' => fn () => $this->resolveQuotes(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function resolvePreferences(Request $request): array
    {
        try {
            $user = $request->user() ?? (Schema::hasTable('users') ? User::query()->first() : null);

            return $user ? $user->learningPreferences() : User::defaultPreferences();
        } catch (Throwable) {
            return User::defaultPreferences();
        }
    }

    /**
     * @return array<int, array{id: int, es: string, en: string, author: string|null}>
     */
    private function resolveQuotes(): array
    {
        try {
            if (! Schema::hasTable('motivational_quotes')) {
                return [];
            }

            return MotivationalQuote::query()
                ->where('is_active', true)
                ->orderBy('id')
                ->get(['id', 'quote_spanish', 'quote_translation', 'author'])
                ->map(fn (MotivationalQuote $quote): array => [
                    'id' => $quote->id,
                    'es' => $quote->quote_spanish,
                    'en' => $quote->quote_translation,
                    'author' => $quote->author,
                ])
                ->all();
        } catch (Throwable) {
            return [];
        }
    }
}
