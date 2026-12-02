import { Link, usePage } from '@inertiajs/react';
import { AlertCircleIcon, BookOpenIcon, BookTextIcon, BrainCircuitIcon, CheckCircle2Icon, Gamepad2Icon, KeyboardIcon, LanguagesIcon, LayoutDashboardIcon, LibraryIcon, MessageSquareTextIcon, Music2Icon, SettingsIcon, SparklesIcon, TablePropertiesIcon } from 'lucide-react';
import { useEffect, type PropsWithChildren } from 'react';

import { MotivationMarquee } from '@/components/motivation-marquee';
import { Badge } from '@/components/ui/badge';
import { quizSound } from '@/lib/quiz-sound';
import type { LearningPreferences } from '@/types/settings';
import { Separator } from '@/components/ui/separator';
import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarRail,
    SidebarTrigger,
} from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';

const NAV = [
    { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboardIcon },
    { title: 'Learning Modules', href: '/modules', icon: BookOpenIcon, match: ['/modules', '/learn'] },
    { title: 'Smart Review (SRS)', href: '/review', icon: BrainCircuitIcon, match: ['/review'], showSrsBadge: true },
    { title: 'Verb Conjugation', href: '/conjugation', icon: TablePropertiesIcon, match: ['/conjugation'] },
    { title: 'Roleplay Dialogues', href: '/roleplay', icon: MessageSquareTextIcon, match: ['/roleplay'] },
    { title: 'Short Stories', href: '/stories', icon: BookTextIcon, match: ['/stories'] },
    { title: 'Learn From Songs', href: '/songs', icon: Music2Icon },
    { title: 'Quiz & Practice', href: '/quiz', icon: SparklesIcon, match: ['/quiz'] },
    { title: 'Matching Game', href: '/matching', icon: Gamepad2Icon, match: ['/matching'] },
    { title: 'Typing Practice', href: '/typing', icon: KeyboardIcon, match: ['/typing'] },
    { title: 'Vocabulary', href: '/vocabulary', icon: LibraryIcon },
    { title: 'Settings', href: '/settings', icon: SettingsIcon },
];

interface AppLayoutProps extends PropsWithChildren {
    title: string;
    description?: string;
}

export default function AppLayout({ title, description, children }: AppLayoutProps) {
    const page = usePage();
    const { url } = page;
    const path = url.split('?')[0];
    const preferences = (page.props as { preferences?: LearningPreferences }).preferences;
    const srsDueCount = (page.props as { srsDueCount?: number }).srsDueCount ?? 0;

    useEffect(() => {
        if (typeof preferences?.soundEffects === 'boolean') {
            quizSound.setEnabled(preferences.soundEffects);
        }
    }, [preferences?.soundEffects]);

    return (
        <TooltipProvider>
            <SidebarProvider>
                <Sidebar collapsible="icon">
                    <SidebarHeader>
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton size="lg" render={<Link href="/dashboard" />} tooltip="Spanish">
                                    <LanguagesIcon aria-hidden="true" />
                                    <span className="font-heading font-semibold">Spanish</span>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarHeader>
                    <SidebarContent>
                        <SidebarGroup>
                            <SidebarGroupLabel>Navigate</SidebarGroupLabel>
                            <SidebarGroupContent>
                                <SidebarMenu>
                                    {NAV.map(({ title: label, href, icon: Icon, match, showSrsBadge }) => (
                                        <SidebarMenuItem key={href}>
                                            <SidebarMenuButton
                                                render={<Link href={href} />}
                                                isActive={(match ?? [href]).some((p) => path === p || path.startsWith(`${p}/`))}
                                                tooltip={label}
                                            >
                                                <Icon aria-hidden="true" />
                                                <span className="flex-1">{label}</span>
                                                {showSrsBadge && srsDueCount > 0 && (
                                                    <Badge variant="default" className="ml-auto h-5 px-1.5 text-[10px] tabular-nums">
                                                        {srsDueCount}
                                                    </Badge>
                                                )}
                                            </SidebarMenuButton>
                                        </SidebarMenuItem>
                                    ))}
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    </SidebarContent>
                    <SidebarRail />
                </Sidebar>
                <SidebarInset className="min-w-0 overflow-x-hidden">
                    <MotivationMarquee />
                    <header className="flex h-14 shrink-0 items-center gap-3 px-4 md:px-6">
                        <SidebarTrigger aria-label="Toggle sidebar" />
                        <Separator orientation="vertical" className="h-5" />
                        <div className="flex flex-col">
                            <h1 className="font-heading text-lg leading-tight font-semibold">{title}</h1>
                            {description && <p className="text-xs text-muted-foreground">{description}</p>}
                        </div>
                    </header>
                    <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-6">
                        {(() => {
                            const flash = (usePage().props as { flash?: { success?: string | null; error?: string | null } }).flash;
                            return (
                                <>
                                    {flash?.error && (
                                        <div className="flex items-center gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                                            <AlertCircleIcon className="size-4 shrink-0" />
                                            <span>{flash.error}</span>
                                        </div>
                                    )}
                                    {flash?.success && (
                                        <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
                                            <CheckCircle2Icon className="size-4 shrink-0" />
                                            <span>{flash.success}</span>
                                        </div>
                                    )}
                                </>
                            );
                        })()}
                        {children}
                    </div>
                </SidebarInset>
            </SidebarProvider>
        </TooltipProvider>
    );
}
