import { Head, Link } from '@inertiajs/react';

import AdminLayout from '../../layouts/AdminLayout';
import type { DimmerCard } from '../../types/gopilot';

interface DashboardProps {
    prefix: string;
    dimmers: DimmerCard[];
    stats: {
        users: number;
        roles: number;
        bread: number;
    };
}

export default function AdminDashboard({ prefix, dimmers, stats }: DashboardProps) {
    return (
        <>
            <Head title="Dashboard — GoPilot" />

            <AdminLayout
                title="Dashboard"
                subtitle="Voyager-powered dynamic administration for Laravel Go."
                actions={
                    <Link href={`${prefix}/bread`} className="btn-primary py-2 text-xs">
                        + Manage BREAD
                    </Link>
                }
            >
                {/* Voyager-style 3-column Dimmer Cards */}
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {dimmers.map((card) => (
                        <div
                            key={card.id}
                            className="group relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-3xl border border-zinc-200/90 bg-night p-6 text-white shadow-xs dark:border-white/10"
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

                {/* Compact KPI Strip */}
                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    <div className="surface p-5">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">Total Users</div>
                        <div className="mt-2 font-mono text-2xl font-extrabold text-zinc-900 dark:text-white">
                            {stats.users}
                        </div>
                    </div>
                    <div className="surface p-5">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">Active Roles</div>
                        <div className="mt-2 font-mono text-2xl font-extrabold text-zinc-900 dark:text-white">
                            {stats.roles}
                        </div>
                    </div>
                    <div className="surface p-5">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">BREAD Resources</div>
                        <div className="mt-2 font-mono text-2xl font-extrabold text-zinc-900 dark:text-white">
                            {stats.bread}
                        </div>
                    </div>
                </div>
            </AdminLayout>
        </>
    );
}
