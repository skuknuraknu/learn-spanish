<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('user_sentence_progress', function (Blueprint $table) {
            $table->float('ease_factor')->default(2.5)->after('review_count');
            $table->unsignedInteger('interval_days')->default(0)->after('ease_factor');
            $table->unsignedInteger('repetitions')->default(0)->after('interval_days');
            $table->timestamp('next_review_at')->nullable()->after('last_reviewed_at');

            $table->index(['user_id', 'next_review_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('user_sentence_progress', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'next_review_at']);
            $table->dropColumn(['ease_factor', 'interval_days', 'repetitions', 'next_review_at']);
        });
    }
};
