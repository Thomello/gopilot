import { type ReactNode, useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';

import ThemeToggle from '../components/ThemeToggle';
import type { GoPilotSharedProps, MenuNode } from '../types/gopilot';

interface AdminLayoutProps {
    title: string;
    subtitle?: string;
    actions?: ReactNode;
    children: ReactNode;
}

function SidebarIcon({ icon }: { icon?: string | null }) {
    switch (icon) {
        case 'dashboard':
            return (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect width="7" height="9" x="3" y="3" rx="1.5" />
                    <rect width="7" height="5" x="14" y="3" rx="1.5" />
                    <rect width="7" height="9" x="14" y="12" rx="1.5" />
                    <rect width="7" height="5" x="3" y="16" rx="1.5" />
                </svg>
            );
        case 'shield':
            return (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                </svg>
            );
        case 'users':
            return (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
            );
        case 'layers':
            return (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="m12 2 9 4.5-9 4.5-9-4.5L12 2ZM3 12l9 4.5 9-4.5M3 17.5l9 4.5 9-4.5" />
                </svg>
            );
        case 'image':
            return (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <circle cx="9" cy="9" r="2" />
                    <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                </svg>
            );
        case 'menu':
            return (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="4" x2="20" y1="6" y2="6" />
                    <line x1="4" x2="20" y1="12" y2="12" />
                    <line x1="4" x2="20" y1="18" y2="18" />
                </svg>
            );
        case 'compass':
            return (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
                </svg>
            );
        case 'settings':
            return (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09c-.66 0-1.25.4-1.51 1Z" />
                </svg>
            );
        default:
            return (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <ellipse cx="12" cy="5" rx="9" ry="3" />
                    <path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0" />
                </svg>
            );
    }
}

export default function AdminLayout({ title, subtitle, actions, children }: AdminLayoutProps) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const page = usePage();
    const {
        prefix = '/admin',
        version = '0.1.0',
        branding,
        adminMenu = [],
        breadNav = [],
        alerts = [],
        auth,
    } = page.props as unknown as GoPilotSharedProps;

    const appName = branding?.title || 'GoPilot';
    const sidebarBg = branding?.sidebarColor || '#0B0D11';
    const currentPath = page.url.split('?')[0];

    useEffect(() => {
        if (branding?.primaryColor) {
            document.documentElement.style.setProperty('--color-laravel', branding.primaryColor);
            document.documentElement.style.setProperty('--color-primary', branding.primaryColor);
        }
    }, [branding?.primaryColor]);

    const flash = (page as { flash?: { toast?: unknown; status?: unknown } }).flash;
    const toast =
        (typeof flash?.toast === 'string' && flash.toast) ||
        (typeof flash?.status === 'string' && flash.status) ||
        null;

    const isActive = (href: string) =>
        currentPath === href || (href !== prefix && currentPath.startsWith(href + '/'));

    const linkedUrls = new Set(adminMenu.map((m) => m.url));
    const extraBread = breadNav.filter((dt) => !linkedUrls.has(`${prefix}/r/${dt.slug}`));

    const renderMenuItem = (item: MenuNode) => {
        const active = isActive(item.url);
        return (
            <div key={item.id}>
                <Link
                    href={item.url}
                    target={item.target === '_blank' ? '_blank' : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold transition ${
                        active
                            ? 'bg-white/12 text-white shadow-xs'
                            : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                    }`}
                >
                    <SidebarIcon icon={item.icon_class} />
                    <span className="truncate">{item.title}</span>
                </Link>
                {item.children && item.children.length > 0 && (
                    <div className="mt-1 ml-5 space-y-1 border-l border-white/10 pl-3">
                        {item.children.map(renderMenuItem)}
                    </div>
                )}
            </div>
        );
    };

    const sidebarBody = (
        <div className="flex min-h-full flex-col justify-between p-4 text-zinc-300">
            <div>
                <div className="flex items-center justify-between px-2 py-1">
                    <Link href={prefix} className="inline-flex items-center gap-2.5">
                        {branding?.logoUrl ? (
                            <img src={branding.logoUrl} alt={appName} className="h-9 w-9 shrink-0 rounded-xl object-cover" />
                        ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-laravel text-white">
                                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                                </svg>
                            </span>
                        )}
                        <div className="min-w-0">
                            <div className="truncate text-sm font-extrabold tracking-tight text-white">{appName}</div>
                            <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-laravel">
                                GoPilot v{version}
                            </div>
                        </div>
                    </Link>

                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        aria-label="Close sidebar"
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 lg:hidden"
                    >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M18 6 6 18M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <div className="mt-7 space-y-6">
                    <div>
                        <div className="flex items-center justify-between px-3">
                            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">Admin Menu</p>
                            <Link
                                href={`${prefix}/menus`}
                                className="text-[10px] font-semibold text-zinc-500 transition hover:text-white"
                            >
                                Edit
                            </Link>
                        </div>
                        <nav className="mt-2 space-y-1">{adminMenu.map(renderMenuItem)}</nav>
                    </div>

                    {extraBread.length > 0 && (
                        <div>
                            <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                                Resources
                            </p>
                            <nav className="mt-2 space-y-1">
                                {extraBread.map((dt) => {
                                    const href = `${prefix}/r/${dt.slug}`;
                                    return (
                                        <Link
                                            key={dt.id}
                                            href={href}
                                            className={`flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold transition ${
                                                isActive(href)
                                                    ? 'bg-white/12 text-white'
                                                    : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                                            }`}
                                        >
                                            <SidebarIcon icon={dt.icon} />
                                            <span className="truncate">{dt.display_name_plural}</span>
                                        </Link>
                                    );
                                })}
                            </nav>
                        </div>
                    )}
                </div>
            </div>

            <div className="mt-8 border-t border-white/10 pt-4">
                {auth?.user && (
                    <div className="mb-3 px-2">
                        <div className="truncate text-xs font-bold text-white">{auth.user.name}</div>
                        <div className="truncate font-mono text-[11px] text-zinc-400">{auth.user.email}</div>
                    </div>
                )}
                <div className="flex items-center gap-2">
                    <a
                        href="/"
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 rounded-full border border-white/15 px-3 py-1.5 text-center text-xs font-semibold text-zinc-300 transition hover:border-white/30 hover:text-white"
                    >
                        View Site
                    </a>
                    <button
                        type="button"
                        onClick={() => router.post(`${prefix}/logout`)}
                        className="cursor-pointer rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-rose-500/20 hover:text-rose-300"
                    >
                        Logout
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-paper text-zinc-900 dark:bg-night dark:text-zinc-100">
            {/* Desktop Sidebar */}
            <aside
                style={{ backgroundColor: sidebarBg }}
                className="sidebar-scroll-dark fixed inset-y-0 left-0 z-30 hidden w-64 overflow-y-auto border-r border-white/10 lg:block"
            >
                {sidebarBody}
            </aside>

            {/* Mobile Drawer */}
            {sidebarOpen && (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <div className="fixed inset-0 bg-night/70 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
                    <aside
                        style={{ backgroundColor: sidebarBg }}
                        className="sidebar-scroll-dark fixed inset-y-0 left-0 z-50 w-64 overflow-y-auto border-r border-white/10"
                    >
                        {sidebarBody}
                    </aside>
                </div>
            )}

            {/* Main Content */}
            <div className="lg:pl-64">
                <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-paper/90 backdrop-blur-md dark:border-white/10 dark:bg-night/90">
                    <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
                        <div className="flex items-center gap-3 min-w-0">
                            <button
                                type="button"
                                onClick={() => setSidebarOpen(true)}
                                aria-label="Open sidebar"
                                className="rounded-xl border border-zinc-200 p-2 text-zinc-700 lg:hidden dark:border-white/15 dark:text-zinc-200"
                            >
                                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <line x1="4" x2="20" y1="6" y2="6" />
                                    <line x1="4" x2="20" y1="12" y2="12" />
                                    <line x1="4" x2="20" y1="18" y2="18" />
                                </svg>
                            </button>
                            <div className="min-w-0">
                                <h1 className="truncate text-xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                                    {title}
                                </h1>
                                {subtitle && (
                                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                            {actions}
                            <ThemeToggle />
                        </div>
                    </div>
                </header>

                <main className="px-4 py-6 sm:px-6 lg:px-8">
                    {toast && (
                        <div className="mb-5 flex items-center justify-between rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                            <span>{toast}</span>
                        </div>
                    )}

                    {alerts.map((alert) => (
                        <div
                            key={alert.name}
                            className="mb-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
                        >
                            {alert.title && <div className="font-bold">{alert.title}</div>}
                            {alert.text && <p className="mt-0.5 text-xs opacity-90">{alert.text}</p>}
                        </div>
                    ))}

                    {children}
                </main>
            </div>
        </div>
    );
}
