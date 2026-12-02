import { Head } from '@inertiajs/react';
import { useRef } from 'react';

import {
    ContinueLearningCard,
    DailyGoalCard,
    DailyLearningCard,
    LeaderboardCard,
    ModulesGrid,
    RecentSessionsCard,
    SmartReviewCard,
    WelcomeHeader,
    WowFactorHighlightsCard,
} from '@/components/dashboard/dashboard-sections';
import { useDashboardMotion } from '@/hooks/use-dashboard-motion';
import AppLayout from '@/layouts/app-layout';
import type { DashboardPageProps } from '@/types/dashboard';

export default function Dashboard({
    userName,
    stats,
    dailyGoal,
    dailyLearning,
    srs,
    leaderboard = [],
    recentSessions,
    current,
    modules,
}: DashboardPageProps) {
    const container = useRef<HTMLDivElement>(null);

    // Re-run (reverting first) only if the number of module cards changes.
    useDashboardMotion(container, [modules.length]);

    return (
        <>
            <Head title="Dashboard" />
            <AppLayout title="Dashboard" description="Your progress at a glance.">
                <div ref={container} className="flex flex-col gap-6">
                    <WelcomeHeader userName={userName} stats={stats} />
                    <DailyLearningCard {...dailyLearning} />
                    <DailyGoalCard dailyGoal={dailyGoal} />
                    <SmartReviewCard srs={srs} />
                    <WowFactorHighlightsCard srs={srs} />
                    <ContinueLearningCard current={current} />
                    <LeaderboardCard leaderboard={leaderboard} />
                    <RecentSessionsCard sessions={recentSessions} />
                    <ModulesGrid modules={modules} />
                </div>
            </AppLayout>
        </>
    );
}
