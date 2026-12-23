import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface TableRow {
    name: string;
    hasBread: boolean;
    breadSlug?: string;
    breadId?: number;
    columnCount: number;
}

interface ColumnDetail {
    name: string;
    type: string;
    notnull: boolean;
    autoincrement: boolean;
    index?: string;
    default?: string | null;
}

interface TableDetail {
    name: string;
    columns: ColumnDetail[];
}

interface DatabaseIndexProps {
    prefix: string;
    tables: TableRow[];
}

export default function DatabaseIndex({ prefix, tables }: DatabaseIndexProps) {
    const [search, setSearch] = useState('');
    const [viewTable, setViewTable] = useState<TableDetail | null>(null);
    const [loadingView, setLoadingView] = useState(false);
    const [deleteTableTarget, setDeleteTableTarget] = useState<TableRow | null>(null);
    const [deleteBreadTarget, setDeleteBreadTarget] = useState<TableRow | null>(null);

    const filtered = tables.filter((t) =>
        search.trim() ? t.name.toLowerCase().includes(search.toLowerCase()) : true,
    );

    const openSchemaModal = async (name: string) => {
        setLoadingView(true);
        setViewTable({ name, columns: [] });
        try {
            const res = await fetch(`${prefix}/database/${encodeURIComponent(name)}`, {
                headers: { Accept: 'application/json' },
            });
            if (res.ok) {
                const data = (await res.json()) as TableDetail;
                setViewTable(data);
            }
        } finally {
            setLoadingView(false);
        }
    };

    const confirmDropTable = () => {
        if (!deleteTableTarget) return;
        router.delete(`${prefix}/database/${deleteTableTarget.name}`, {
            onSuccess: () => setDeleteTableTarget(null),
        });
    };

    const confirmDeleteBread = () => {
        if (!deleteBreadTarget?.breadId) return;
        router.delete(`${prefix}/bread/${deleteBreadTarget.breadId}`, {
            onSuccess: () => setDeleteBreadTarget(null),
        });
    };

    return (
        <>
            <Head title="Database Manager — GoPilot" />

            <AdminLayout
                title="Database Manager"
                subtitle="Inspect, create, alter, and attach BREAD to SQLite, PostgreSQL, MySQL, or MariaDB tables."
                actions={
                    <Link href={`${prefix}/database/create`} className="btn-primary py-2 text-xs">
                        + Create New Table
                    </Link>
                }
            >
                <div className="surface overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                        <span className="chip font-mono text-[11px]">{filtered.length} tables</span>
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Filter tables..."
                            className="input-field mt-0 w-52 py-1.5 text-xs"
                        />
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                <tr>
                                    <th className="px-6 py-3.5">Table Name</th>
                                    <th className="px-6 py-3.5">Columns</th>
                                    <th className="px-6 py-3.5">BREAD Actions</th>
                                    <th className="px-6 py-3.5 text-right">Table Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                {filtered.map((t) => (
                                    <tr key={t.name} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]">
                                        <td className="px-6 py-4">
                                            <button
                                                type="button"
                                                onClick={() => void openSchemaModal(t.name)}
                                                className="cursor-pointer font-mono text-xs font-extrabold text-laravel hover:underline"
                                            >
                                                {t.name}
                                            </button>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="chip font-mono text-[11px]">{t.columnCount} cols</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            {t.hasBread ? (
                                                <div className="inline-flex flex-wrap items-center gap-1.5">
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
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteBreadTarget(t)}
                                                        className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1 font-mono text-[11px] font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                                                    >
                                                        Delete BREAD
                                                    </button>
                                                </div>
                                            ) : (
                                                <Link
                                                    href={`${prefix}/bread/${t.name}/edit`}
                                                    className="rounded-full bg-laravel/15 px-3 py-1 font-mono text-[11px] font-bold text-laravel hover:bg-laravel/25"
                                                >
                                                    + Add BREAD to this table
                                                </Link>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => void openSchemaModal(t.name)}
                                                    className="btn-ghost py-1.5 text-xs"
                                                >
                                                    View
                                                </button>
                                                <Link
                                                    href={`${prefix}/database/${t.name}/edit`}
                                                    className="btn-secondary py-1.5 text-xs"
                                                >
                                                    Edit
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteTableTarget(t)}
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

                {/* Voyager-style View Schema Modal */}
                {viewTable && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface max-h-[85vh] w-full max-w-2xl overflow-hidden">
                            <div className="flex items-center justify-between border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                                <div>
                                    <span className="eyebrow">Table Schema</span>
                                    <h3 className="mt-0.5 font-mono text-base font-extrabold text-zinc-900 dark:text-white">
                                        {viewTable.name}
                                    </h3>
                                </div>
                                <div className="flex items-center gap-2">
                                    <a
                                        href={`${prefix}/database/${viewTable.name}/export`}
                                        className="btn-secondary py-1.5 text-xs"
                                    >
                                        Export JSON
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => setViewTable(null)}
                                        className="cursor-pointer text-xs font-bold text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>
                            <div className="max-h-[60vh] overflow-auto">
                                {loadingView ? (
                                    <p className="p-8 text-center text-xs text-zinc-500">Loading schema...</p>
                                ) : (
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-zinc-200/80 bg-zinc-50/80 font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                            <tr>
                                                <th className="px-5 py-3">Column</th>
                                                <th className="px-5 py-3">Type</th>
                                                <th className="px-5 py-3">Not Null</th>
                                                <th className="px-5 py-3">Index</th>
                                                <th className="px-5 py-3">Default</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-zinc-200/70 font-mono dark:divide-white/5">
                                            {viewTable.columns.map((c) => (
                                                <tr key={c.name}>
                                                    <td className="px-5 py-3 font-bold text-zinc-900 dark:text-white">
                                                        {c.name}
                                                        {c.autoincrement && (
                                                            <span className="ml-1.5 rounded bg-gopher/15 px-1.5 py-0.5 text-[10px] text-gopher">
                                                                AI
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3 text-laravel">{c.type}</td>
                                                    <td className="px-5 py-3">{c.notnull ? 'YES' : 'NULL'}</td>
                                                    <td className="px-5 py-3">{c.index || '—'}</td>
                                                    <td className="px-5 py-3 text-zinc-500">{c.default ?? '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                            <div className="flex justify-end gap-2 border-t border-zinc-200/80 px-6 py-3.5 dark:border-white/10">
                                <Link
                                    href={`${prefix}/database/${viewTable.name}/edit`}
                                    className="btn-primary py-1.5 text-xs"
                                >
                                    Edit Table Schema
                                </Link>
                            </div>
                        </div>
                    </div>
                )}

                {/* Delete BREAD Modal */}
                {deleteBreadTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete BREAD for &ldquo;{deleteBreadTarget.name}&rdquo;?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500">
                                This removes the admin CRUD configuration, permissions, and menu link. Your SQL table and its data remain untouched.
                            </p>
                            <div className="mt-6 flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setDeleteBreadTarget(null)}
                                    className="btn-secondary py-2 text-xs"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDeleteBread}
                                    className="cursor-pointer rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Yes, Remove BREAD
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Drop Table Modal */}
                {deleteTableTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Permanently DROP &ldquo;{deleteTableTarget.name}&rdquo;?
                            </h3>
                            {deleteTableTarget.hasBread && (
                                <p className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                                    Warning: This table currently has an active BREAD configuration. Delete its BREAD first or afterwards.
                                </p>
                            )}
                            <p className="mt-2 text-xs text-zinc-500">
                                All rows inside <code className="font-mono">{deleteTableTarget.name}</code> will be permanently lost.
                            </p>
                            <div className="mt-6 flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setDeleteTableTarget(null)}
                                    className="btn-secondary py-2 text-xs"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDropTable}
                                    className="cursor-pointer rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Yes, Drop Table
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
