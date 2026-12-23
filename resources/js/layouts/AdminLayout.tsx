import { type ReactNode, useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';

import CommandPalette from '../components/CommandPalette';
import GoPilotIcon from '../components/GoPilotIcon';
import GoPilotLoader from '../components/GoPilotLoader';
import ThemeToggle from '../components/ThemeToggle';
import type { GoPilotSharedProps, MenuNode } from '../types/gopilot';

interface AdminLayoutProps {
    title: string;
    subtitle?: string;
    actions?: ReactNode;
    children: ReactNode;
}

function collectMenuURLs(nodes: MenuNode[], out = new Set<string>()): Set<string> {
    for (const n of nodes) {
        if (n.url) out.add(n.url.replace(/\/+$/, ''));
        if (n.children && n.children.length > 0) {
            collectMenuURLs(n.children, out);
        }
    }
    return out;
}

export default function AdminLayout({ title, subtitle, actions, children }: AdminLayoutProps) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const [navLoading, setNavLoading] = useState(false);
    const [openGroups, setOpenGroups] = useState<Record<number, boolean>>({});
    const [collapsed, setCollapsed] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        return window.localStorage.getItem('gopilot-sidebar-collapsed') === '1';
    });

    const page = usePage();
    const {
        prefix = '/admin',
        version = '0.1.13',
        branding,
        adminMenu = [],
        breadNav = [],
        alerts = [],
        auth,
        profileAvatar,
    } = page.props as unknown as GoPilotSharedProps & { profileAvatar?: string };

    const appName = branding?.title || 'GoPilot';
    const sidebarBg = branding?.sidebarColor || '#0B0D11';
    const currentPath = page.url.split('?')[0].replace(/\/+$/, '') || '/';

    useEffect(() => {
        if (branding?.primaryColor) {
            document.documentElement.style.setProperty('--color-laravel', branding.primaryColor);
            document.documentElement.style.setProperty('--color-primary', branding.primaryColor);
        }
    }, [branding?.primaryColor]);

    // Voyager-style customizable loader during Inertia page transitions (with smooth 220ms minimum display)
    useEffect(() => {
        let hideTimer: ReturnType<typeof setTimeout> | null = null;
        let startedAt = 0;
        const removeStart = router.on('start', () => {
            if (hideTimer) clearTimeout(hideTimer);
            startedAt = Date.now();
            setNavLoading(true);
        });
        const removeFinish = router.on('finish', () => {
            const elapsed = Date.now() - startedAt;
            const remaining = Math.max(0, 220 - elapsed);
            hideTimer = setTimeout(() => setNavLoading(false), remaining);
        });
        return () => {
            if (hideTimer) clearTimeout(hideTimer);
            removeStart();
            removeFinish();
        };
    }, []);

    const toggleCollapse = () => {
        setCollapsed((prev) => {
            const next = !prev;
            window.localStorage.setItem('gopilot-sidebar-collapsed', next ? '1' : '0');
            return next;
        });
    };

    const flash = (page as { flash?: { toast?: unknown; status?: unknown } }).flash;
    const toast =
        (typeof flash?.toast === 'string' && flash.toast) ||
        (typeof flash?.status === 'string' && flash.status) ||
        null;

    const isActive = (href: string) => {
        const clean = href.replace(/\/+$/, '') || '/';
        return currentPath === clean || (clean !== prefix && currentPath.startsWith(clean + '/'));
    };

    // Recursively collect all URLs in adminMenu (including nested children) and avoid duplicating core built-in pages like Users
    const linkedUrls = collectMenuURLs(adminMenu);
    const extraBread = breadNav.filter((dt) => {
        const breadURL = `${prefix}/r/${dt.slug}`;
        const directURL = `${prefix}/${dt.slug}`;
        if (linkedUrls.has(breadURL) || linkedUrls.has(directURL)) return false;
        if (dt.slug === 'users' && linkedUrls.has(`${prefix}/users`)) return false;
        return true;
    });

    const relSegments = currentPath
        .replace(prefix, '')
        .split('/')
        .filter((s) => s && s !== 'r');

    const userInitial = (auth?.user?.name || 'A').slice(0, 1).toUpperCase();

    const renderMenuItem = (item: MenuNode) => {
        const active = isActive(item.url);
        const hasChildren = Boolean(item.children && item.children.length > 0);
        const childActive = hasChildren && item.children!.some((c) => isActive(c.url));
        const isGroupOpen = openGroups[item.id] ?? childActive;

        return (
            <div key={item.id}>
                <div className="flex items-center">
                    <Link
                        href={item.url}
                        target={item.target === '_blank' ? '_blank' : undefined}
                        title={collapsed ? item.title : undefined}
                        onClick={() => setSidebarOpen(false)}
                        className={`group relative flex flex-1 items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold transition ${
                            collapsed ? 'justify-center px-2' : ''
                        } ${
                            active
                                ? 'bg-white/14 text-white shadow-xs'
                                : 'text-zinc-300 hover:bg-white/8 hover:text-white'
                        }`}
                    >
                        {active && !collapsed && (
                            <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-laravel" />
                        )}
                        <GoPilotIcon icon={item.icon_class} />
                        {!collapsed && <span className="truncate">{item.title}</span>}
                    </Link>

                    {hasChildren && !collapsed && (
                        <button
                            type="button"
                            onClick={() =>
                                setOpenGroups((prev) => ({ ...prev, [item.id]: !isGroupOpen }))
                            }
                            aria-label="Toggle submenu"
                            className="ml-1 cursor-pointer rounded-xl p-1.5 text-zinc-500 transition hover:bg-white/10 hover:text-white"
                        >
                            <svg
                                className={`h-3.5 w-3.5 transition-transform ${isGroupOpen ? 'rotate-180' : ''}`}
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.5"
                            >
                                <polyline points="6 9 12 15 18 9" />
                            </svg>
                        </button>
                    )}
                </div>

                {hasChildren && !collapsed && isGroupOpen && (
                    <div className="mt-1 ml-4 space-y-1 border-l border-white/10 pl-3">
                        {item.children!.map(renderMenuItem)}
                    </div>
                )}
            </div>
        );
    };

    const sidebarBody = (
        <div className="flex min-h-full flex-col justify-between text-zinc-300">
            <div>
                {/* Top Brand Bar */}
                <div className={`flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-4'} pt-4 pb-3`}>
                    <Link href={prefix} className="inline-flex items-center gap-2.5 min-w-0">
                        {branding?.logoUrl ? (
                            <img src={branding.logoUrl} alt={appName} className="h-9 w-9 shrink-0 rounded-xl object-cover" />
                        ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-laravel text-white shadow-md shadow-laravel/25">
                                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                                </svg>
                            </span>
                        )}
                        {!collapsed && (
                            <div className="min-w-0">
                                <div className="truncate text-sm font-extrabold tracking-tight text-white">{appName}</div>
                                <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-laravel">
                                    Admin Console
                                </div>
                            </div>
                        )}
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

                {/* Voyager-style Sidebar User Profile Banner */}
                {!collapsed && (
                    <Link
                        href={`${prefix}/profile`}
                        className="bg-grid group relative mx-3 mt-1 block overflow-hidden rounded-2xl border border-white/10 p-3.5 transition hover:border-laravel/50"
                    >
                        {branding?.loginBgUrl && (
                            <img
                                src={branding.loginBgUrl}
                                alt=""
                                className="absolute inset-0 h-full w-full object-cover opacity-25 transition duration-500 group-hover:scale-105"
                            />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-r from-night/90 via-night/75 to-night/50" />
                        <div className="relative z-10 flex items-center gap-3">
                            {profileAvatar ? (
                                <img
                                    src={profileAvatar}
                                    alt={auth?.user?.name || 'Admin'}
                                    className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white/20"
                                />
                            ) : (
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-laravel text-sm font-extrabold text-white ring-2 ring-white/20">
                                    {userInitial}
                                </span>
                            )}
                            <div className="min-w-0">
                                <div className="truncate text-xs font-extrabold text-white">
                                    {auth?.user?.name || 'Administrator'}
                                </div>
                                <div className="truncate font-mono text-[10px] text-zinc-400">
                                    {auth?.user?.email}
                                </div>
                            </div>
                        </div>
                    </Link>
                )}

                {/* Navigation Sections */}
                <div className="mt-5 space-y-5 px-3">
                    <div>
                        {!collapsed && (
                            <div className="flex items-center justify-between px-3">
                                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                                    Navigation
                                </p>
                                <Link
                                    href={`${prefix}/menus`}
                                    className="text-[10px] font-semibold text-zinc-500 transition hover:text-white"
                                >
                                    Edit
                                </Link>
                            </div>
                        )}
                        <nav className="mt-2 space-y-1">{adminMenu.map(renderMenuItem)}</nav>
                    </div>

                    {extraBread.length > 0 && (
                        <div>
                            {!collapsed && (
                                <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                                    Resources
                                </p>
                            )}
                            <nav className="mt-2 space-y-1">
                                {extraBread.map((dt) => {
                                    const href = `${prefix}/r/${dt.slug}`;
                                    const active = isActive(href);
                                    return (
                                        <Link
                                            key={dt.id}
                                            href={href}
                                            title={collapsed ? dt.display_name_plural : undefined}
                                            className={`relative flex items-center gap-3 rounded-2xl px-3 py-2 text-sm font-semibold transition ${
                                                collapsed ? 'justify-center px-2' : ''
                                            } ${
                                                active
                                                    ? 'bg-white/12 text-white'
                                                    : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                                            }`}
                                        >
                                            {active && !collapsed && (
                                                <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-laravel" />
                                            )}
                                            <GoPilotIcon icon={dt.icon} />
                                            {!collapsed && <span className="truncate">{dt.display_name_plural}</span>}
                                        </Link>
                                    );
                                })}
                            </nav>
                        </div>
                    )}
                </div>
            </div>

            {!collapsed && (
                <div className="mt-6 border-t border-white/10 p-4">
                    <div className="flex items-center gap-2">
                        <a
                            href="/"
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 rounded-full border border-white/15 px-3 py-1.5 text-center text-xs font-semibold text-zinc-300 transition hover:border-white/30 hover:text-white"
                        >
                            View Site ↗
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
            )}
        </div>
    );

    return (
        <div className="min-h-screen bg-paper text-zinc-900 dark:bg-night dark:text-zinc-100">
            <GoPilotLoader loaderUrl={branding?.loaderUrl} visible={navLoading} />

            {/* Desktop Sidebar */}
            <aside
                style={{ backgroundColor: sidebarBg }}
                className={`sidebar-scroll-dark gopilot-sidebar-default fixed inset-y-0 left-0 z-30 hidden overflow-y-auto border-r border-white/10 transition-all duration-200 lg:block ${
                    collapsed ? 'w-20' : 'w-64'
                }`}
            >
                {sidebarBody}
            </aside>

            {/* Mobile Drawer */}
            {sidebarOpen && (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <div className="fixed inset-0 bg-night/70 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
                    <aside
                        style={{ backgroundColor: sidebarBg }}
                        className="sidebar-scroll-dark gopilot-sidebar-default fixed inset-y-0 left-0 z-50 w-64 overflow-y-auto border-r border-white/10"
                    >
                        {sidebarBody}
                    </aside>
                </div>
            )}

            {/* Main Content */}
            <div className={`transition-all duration-200 ${collapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
                <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-paper/90 backdrop-blur-xl dark:border-white/[0.08] dark:bg-night/85">
                    <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
                        <div className="flex items-center gap-3 min-w-0">
                            <button
                                type="button"
                                onClick={() => setSidebarOpen(true)}
                                aria-label="Open sidebar"
                                className="rounded-xl border border-zinc-200 bg-white p-2 text-zinc-700 lg:hidden dark:border-white/[0.12] dark:bg-night-800 dark:text-zinc-200"
                            >
                                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <line x1="4" x2="20" y1="6" y2="6" />
                                    <line x1="4" x2="20" y1="12" y2="12" />
                                    <line x1="4" x2="20" y1="18" y2="18" />
                                </svg>
                            </button>

                            <button
                                type="button"
                                onClick={toggleCollapse}
                                aria-label="Toggle sidebar width"
                                className="hidden cursor-pointer rounded-xl border border-zinc-200 bg-white p-2 text-zinc-600 transition hover:border-zinc-400 hover:text-zinc-900 lg:inline-flex dark:border-white/[0.12] dark:bg-night-800 dark:text-zinc-300 dark:hover:border-white/25 dark:hover:bg-night-700 dark:hover:text-white"
                            >
                                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <line x1="4" x2="20" y1="6" y2="6" />
                                    <line x1="4" x2="14" y1="12" y2="12" />
                                    <line x1="4" x2="20" y1="18" y2="18" />
                                </svg>
                            </button>

                            <div className="min-w-0">
                                <nav className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                                    <Link href={prefix} className="font-semibold hover:text-laravel">
                                        Dashboard
                                    </Link>
                                    {relSegments.map((seg, i) => (
                                        <span key={i} className="inline-flex items-center gap-1.5">
                                            <span className="text-zinc-400 dark:text-zinc-600">/</span>
                                            <span className="capitalize text-zinc-700 dark:text-zinc-200">
                                                {decodeURIComponent(seg)}
                                            </span>
                                        </span>
                                    ))}
                                </nav>
                                <h1 className="truncate text-lg font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50">
                                    {title}
                                </h1>
                                {subtitle && (
                                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                            {actions}
                            <CommandPalette prefix={prefix} adminMenu={adminMenu} breadNav={breadNav} />
                            <ThemeToggle />

                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setProfileOpen((o) => !o)}
                                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-zinc-200 bg-white pr-3 pl-1 text-xs font-bold text-zinc-800 transition hover:border-zinc-400 dark:border-white/[0.12] dark:bg-night-800 dark:text-zinc-100 dark:hover:border-white/25 dark:hover:bg-night-700"
                                >
                                    {profileAvatar ? (
                                        <img
                                            src={profileAvatar}
                                            alt={auth?.user?.name || 'Admin'}
                                            className="h-7 w-7 rounded-full object-cover"
                                        />
                                    ) : (
                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-laravel text-xs font-extrabold text-white">
                                            {userInitial}
                                        </span>
                                    )}
                                    <span className="hidden sm:inline">{auth?.user?.name || 'Admin'}</span>
                                </button>

                                {profileOpen && (
                                    <>
                                        <div className="fixed inset-0 z-30" onClick={() => setProfileOpen(false)} />
                                        <div className="surface absolute right-0 z-40 mt-2 w-60 overflow-hidden p-2 shadow-xl dark:border-white/[0.1] dark:shadow-2xl">
                                            <div className="border-b border-zinc-200/80 px-3 py-2.5 dark:border-white/[0.08]">
                                                <div className="truncate text-xs font-extrabold text-zinc-900 dark:text-zinc-50">
                                                    {auth?.user?.name || 'Administrator'}
                                                </div>
                                                <div className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                                                    {auth?.user?.email}
                                                </div>
                                            </div>
                                            <div className="mt-1 space-y-0.5">
                                                <Link
                                                    href={`${prefix}/profile`}
                                                    onClick={() => setProfileOpen(false)}
                                                    className="block rounded-xl px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
                                                >
                                                    My Profile
                                                </Link>
                                                <a
                                                    href="/"
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    onClick={() => setProfileOpen(false)}
                                                    className="block rounded-xl px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
                                                >
                                                    Home (View Site) ↗
                                                </a>
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`${prefix}/logout`)}
                                                    className="w-full cursor-pointer rounded-xl px-3 py-2 text-left text-xs font-bold text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/15"
                                                >
                                                    Logout
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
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
                            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
                        >
                            <div>
                                {alert.title && <div className="font-bold">{alert.title}</div>}
                                {alert.text && <p className="mt-0.5 text-xs opacity-90">{alert.text}</p>}
                            </div>
                            {alert.buttons && alert.buttons.length > 0 && (
                                <div className="flex gap-2">
                                    {alert.buttons.map((b) => (
                                        <a key={b.label} href={b.link} className="btn-primary py-1.5 text-xs">
                                            {b.label}
                                        </a>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}

                    {children}
                </main>
            </div>
        </div>
    );
}
