import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface TableRow {
    name: string;
    hasBread: boolean;
    breadSlug?: string;
    breadId?: number;
    columnCount: number;
}

interface DatabaseIndexProps {
    prefix: string;
    tables: TableRow[];
}

export default function DatabaseIndex({ prefix, tables }: DatabaseIndexProps) {
    const dropTable = (name: string) => {
        if (!confirm(`Permanently DROP table "${name}" and all its data? This cannot be undone.`)) return;
        router.delete(`${prefix}/database/${name}`);
    };

    return (
        <>
            <Head title="Database Manager — GoPilot" />

            <AdminLayout
                title="Database Manager"
                subtitle="Inspect, create, alter, and attach BREAD to SQLite, PostgreSQL, or MySQL tables."
                actions={
                    <Link href={`${prefix}/database/create`} className="btn-primary py-2 text-xs">
                        + Create New Table
                    </Link>
                }
            >
                <div className="surface overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                <tr>
                                    <th className="px-6 py-3.5">Table Name</th>
                                    <th className="px-6 py-3.5">Columns</th>
                                    <th className="px-6 py-3.5">BREAD</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                {tables.map((t) => (
                                    <tr key={t.name} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]">
                                        <td className="px-6 py-4 font-mono text-xs font-bold text-zinc-900 dark:text-white">
                                            {t.name}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="chip font-mono text-[11px]">{t.columnCount} cols</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            {t.hasBread ? (
                                                <div className="inline-flex items-center gap-2">
                                                    <Link
                                                        href={`${prefix}/r/${t.breadSlug}`}
                                                        className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                                                    >
                                                        Browse
                                                    </Link>
                                                    <Link
                                                        href={`${prefix}/bread/${t.name}/edit`}
                                                        className="rounded-full bg-gopher/15 px-3 py-1 font-mono text-[11px] font-bold text-gopher hover:bg-gopher/25"
                                                    >
                                                        Edit BREAD
                                                    </Link>
                                                </div>
                                            ) : (
                                                <Link
                                                    href={`${prefix}/bread/${t.name}/edit`}
                                                    className="rounded-full bg-laravel/15 px-3 py-1 font-mono text-[11px] font-bold text-laravel hover:bg-laravel/25"
                                                >
                                                    + Add BREAD
                                                </Link>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                <Link
                                                    href={`${prefix}/database/${t.name}/edit`}
                                                    className="btn-secondary py-1.5 text-xs"
                                                >
                                                    Edit Table
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => dropTable(t.name)}
                                                    className="cursor-pointer rounded-full bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </AdminLayout>
        </>
    );
}
