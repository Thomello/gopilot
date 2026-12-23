import { useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import ImageUploadField from '../../components/ImageUploadField';
import AdminLayout from '../../layouts/AdminLayout';
import type { DimmerCard } from '../../types/gopilot';

interface DashboardProps {
    prefix: string;
    dimmers: Array<DimmerCard & { removable?: boolean }>;
    stats: {
        users: number;
        roles: number;
        bread: number;
        tables: number;
    };
    recentUsers?: Array<{ id: number; name: string; email: string; created_at: string }>;
    recentAudit?: Array<{ id: number; action: string; resource: string; created_at: string }>;
    activityChart?: Array<{ label: string; date: string; count: number }>;
}

export default function AdminDashboard({
    prefix,
    dimmers,
    stats,
    recentUsers = [],
    recentAudit = [],
    activityChart = [],
}: DashboardProps) {
    const [showAddCard, setShowAddCard] = useState(false);
    const [removeTarget, setRemoveTarget] = useState<DimmerCard | null>(null);
    const [title, setTitle] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [buttonLabel, setButtonLabel] = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [metricTable, setMetricTable] = useState('');
    const [description, setDescription] = useState('');

    const addWidget = (e: FormEvent) => {
        e.preventDefault();
        router.post(
            `${prefix}/widgets`,
            {
                title,
                link_url: linkUrl,
                button_label: buttonLabel,
                image_url: imageUrl,
                metric_table: metricTable,
                description,
            },
            {
                onSuccess: () => {
                    setShowAddCard(false);
                    setTitle('');
                    setLinkUrl('');
                    setButtonLabel('');
                    setImageUrl('');
                    setMetricTable('');
                    setDescription('');
                },
            },
        );
    };

    const confirmRemoveWidget = () => {
        if (!removeTarget) return;
        router.delete(`${prefix}/widgets/${removeTarget.id}`, {
            preserveScroll: true,
            onSuccess: () => setRemoveTarget(null),
        });
    };

    const quickLinks = [
        { label: 'New DB Table', href: `${prefix}/database/create`, badge: 'SQL' },
        { label: 'BREAD Builder', href: `${prefix}/bread`, badge: 'CRUD' },
        { label: 'Media Library', href: `${prefix}/media`, badge: 'FILES' },
        { label: 'Menu Builder', href: `${prefix}/menus`, badge: 'NAV' },
        { label: 'Roles & RBAC', href: `${prefix}/roles`, badge: 'AUTH' },
        { label: 'Branding & Settings', href: `${prefix}/settings`, badge: 'CFG' },
    ];

    return (
        <>
            <Head title="Dashboard — GoPilot" />

            <AdminLayout
                title="Dashboard"
                subtitle="Voyager-powered dynamic administration for Laravel Go."
                actions={
                    <button
                        type="button"
                        onClick={() => setShowAddCard((o) => !o)}
                        className="btn-primary py-2 text-xs"
                    >
                        {showAddCard ? 'Close Form' : '+ Add Image Card'}
                    </button>
                }
            >
                {/* Collapsible "+ Add Image Card" Drawer */}
                {showAddCard && (
                    <form onSubmit={addWidget} className="surface mb-6 p-6">
                        <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">
                            Add Dashboard Dimmer Card
                        </h2>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            Pin any BREAD resource or custom link as a visual card with an optional live table count.
                        </p>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            <div>
                                <label className="input-label">Card Title</label>
                                <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Blog Posts" className="input-field text-xs" />
                            </div>
                            <div>
                                <label className="input-label">Link URL</label>
                                <input type="text" required value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder={`${prefix}/r/posts`} className="input-field font-mono text-xs" />
                            </div>
                            <div>
                                <label className="input-label">Button Label</label>
                                <input type="text" value={buttonLabel} onChange={(e) => setButtonLabel(e.target.value)} placeholder="View all posts" className="input-field text-xs" />
                            </div>
                            <div>
                                <label className="input-label">Live Count Table (Optional)</label>
                                <input type="text" value={metricTable} onChange={(e) => setMetricTable(e.target.value)} placeholder="e.g. posts" className="input-field font-mono text-xs" />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="input-label">Short Description</label>
                                <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Manage articles and drafts..." className="input-field text-xs" />
                            </div>
                            <div className="sm:col-span-2 lg:col-span-3">
                                <label className="input-label mb-1.5">Background Image</label>
                                <ImageUploadField
                                    prefix={prefix}
                                    value={imageUrl}
                                    onChange={(url) => setImageUrl(url)}
                                    folder="widgets"
                                    accept="image/*"
                                    placeholder="/storage/widgets/card.jpg or https://..."
                                />
                            </div>
                        </div>
                        <div className="mt-4 flex justify-end gap-2">
                            <button type="button" onClick={() => setShowAddCard(false)} className="btn-secondary py-2 text-xs">
                                Cancel
                            </button>
                            <button type="submit" className="btn-primary py-2 text-xs">
                                Pin Card
                            </button>
                        </div>
                    </form>
                )}

                {/* Voyager-style 3-Column Visual Dimmer Cards */}
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {dimmers.map((card) => (
                        <div
                            key={card.id}
                            className="group relative flex min-h-[225px] flex-col justify-between overflow-hidden rounded-3xl border border-zinc-200/90 bg-night-800 p-6 text-white shadow-sm dark:border-white/[0.1] dark:shadow-[0_18px_40px_-20px_rgba(0,0,0,0.85)]"
                        >
                            {card.imageUrl && (
                                <img
                                    src={card.imageUrl}
                                    alt={card.title}
                                    className="absolute inset-0 h-full w-full object-cover opacity-40 transition duration-500 group-hover:scale-105"
                                />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-night/95 via-night/65 to-night/35" />

                            <div className="relative z-10 flex items-start justify-between">
                                <span className="inline-flex rounded-full bg-laravel px-3 py-1 font-mono text-xs font-bold text-white">
                                    {card.count}
                                </span>
                                {card.removable && (
                                    <button
                                        type="button"
                                        onClick={() => setRemoveTarget(card)}
                                        title="Remove card"
                                        className="cursor-pointer rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-bold text-zinc-300 opacity-0 transition group-hover:opacity-100 hover:bg-rose-600 hover:text-white"
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>

                            <div className="relative z-10 mt-6">
                                <h2 className="text-lg font-extrabold tracking-tight text-white">{card.title}</h2>
                                <p className="mt-1 text-xs leading-relaxed text-zinc-300">{card.description}</p>
                                <Link href={card.linkUrl} className="btn-primary mt-4 py-2 text-xs">
                                    {card.buttonLabel}
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>

                {/* KPI Strip */}
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                        ['Total Users', stats.users, 'text-laravel'],
                        ['Active Roles', stats.roles, 'text-gopher'],
                        ['BREAD Resources', stats.bread, 'text-emerald-600 dark:text-emerald-400'],
                        ['Database Tables', stats.tables, 'text-zinc-900 dark:text-white'],
                    ].map(([label, val, accent]) => (
                        <div key={String(label)} className="surface p-5">
                            <div className="input-label">{label}</div>
                            <div className={`mt-2 font-mono text-2xl font-extrabold ${accent}`}>{val}</div>
                        </div>
                    ))}
                </div>

                {/* Quick Actions Strip */}
                <div className="mt-6 flex flex-wrap items-center gap-2">
                    {quickLinks.map((ql) => (
                        <Link
                            key={ql.href}
                            href={ql.href}
                            className="chip py-1.5 transition hover:border-laravel hover:text-laravel"
                        >
                            <span className="font-mono text-[10px] font-bold text-laravel">{ql.badge}</span>
                            <span>{ql.label}</span>
                        </Link>
                    ))}
                </div>

                {/* 7-Day Admin Activity Trend Chart (Lightweight Inline SVG) */}
                {activityChart.length > 0 && (
                    <div className="surface mt-6 p-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-50">
                                    7-Day Admin Activity
                                </h3>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                    Recorded actions across BREAD, Users, Roles, Settings, and Compass.
                                </p>
                            </div>
                            <span className="chip font-mono text-[11px]">
                                {activityChart.reduce((sum, p) => sum + p.count, 0)} events
                            </span>
                        </div>
                        <div className="mt-5 grid grid-cols-7 items-end gap-3 pt-2" style={{ height: '132px' }}>
                            {(() => {
                                const maxVal = Math.max(1, ...activityChart.map((p) => p.count));
                                return activityChart.map((pt) => {
                                    const pct = Math.max(8, Math.round((pt.count / maxVal) * 100));
                                    return (
                                        <div key={pt.date} className="group flex h-full flex-col items-center justify-end gap-1.5">
                                            <span className="font-mono text-[10px] font-bold text-zinc-400 transition group-hover:text-laravel">
                                                {pt.count}
                                            </span>
                                            <div className="flex w-full max-w-[44px] flex-1 items-end">
                                                <div
                                                    style={{ height: `${pct}%` }}
                                                    title={`${pt.date}: ${pt.count} event(s)`}
                                                    className={`w-full rounded-t-xl transition-all duration-300 ${
                                                        pt.count > 0
                                                            ? 'bg-gradient-to-t from-laravel to-laravel/70 group-hover:brightness-110'
                                                            : 'bg-zinc-200/80 dark:bg-white/[0.07]'
                                                    }`}
                                                />
                                            </div>
                                            <span className="font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                                                {pt.label}
                                            </span>
                                        </div>
                                    );
                                });
                            })()}
                        </div>
                    </div>
                )}

                {/* Two-Column Live Overview: Recent Users + Recent Audit Activity */}
                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                    <div className="surface overflow-hidden">
                        <div className="flex items-center justify-between border-b border-zinc-200/80 px-6 py-4 dark:border-white/[0.08]">
                            <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-50">Recent Users</h3>
                            <Link href={`${prefix}/users`} className="text-xs font-bold text-laravel hover:underline">
                                View all →
                            </Link>
                        </div>
                        <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                            {recentUsers.length === 0 ? (
                                <p className="px-6 py-6 text-xs text-zinc-400">No users yet.</p>
                            ) : (
                                recentUsers.map((u) => (
                                    <div key={u.id} className="flex items-center justify-between px-6 py-3.5 text-xs transition hover:bg-zinc-50/70 dark:hover:bg-white/[0.025]">
                                        <div>
                                            <div className="font-bold text-zinc-900 dark:text-zinc-100">{u.name}</div>
                                            <div className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{u.email}</div>
                                        </div>
                                        <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">#{u.id}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    <div className="surface overflow-hidden">
                        <div className="flex items-center justify-between border-b border-zinc-200/80 px-6 py-4 dark:border-white/[0.08]">
                            <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-50">Recent Admin Activity</h3>
                            <Link href={`${prefix}/compass`} className="text-xs font-bold text-laravel hover:underline">
                                Open Compass →
                            </Link>
                        </div>
                        <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                            {recentAudit.length === 0 ? (
                                <p className="px-6 py-6 text-xs text-zinc-400">
                                    No admin audit events recorded yet. Actions you take appear here automatically.
                                </p>
                            ) : (
                                recentAudit.map((a) => (
                                    <div key={a.id} className="flex items-center justify-between px-6 py-3.5 text-xs transition hover:bg-zinc-50/70 dark:hover:bg-white/[0.025]">
                                        <div className="flex items-center gap-2">
                                            <span className="rounded-full bg-laravel/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-laravel">
                                                {a.action}
                                            </span>
                                            <span className="font-mono text-zinc-700 dark:text-zinc-300">{a.resource}</span>
                                        </div>
                                        <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500">{a.created_at}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
                {removeTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Remove &ldquo;{removeTarget.title}&rdquo; card?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                                This only unpins the card from your Dashboard. Your underlying data is untouched.
                            </p>
                            <div className="mt-5 flex justify-end gap-2">
                                <button type="button" onClick={() => setRemoveTarget(null)} className="btn-secondary py-2 text-xs">
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmRemoveWidget}
                                    className="cursor-pointer rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Remove Card
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
