import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface BreadTableRow {
    name: string;
    hasBread: boolean;
    breadSlug?: string;
    breadId?: number;
}

interface BreadBuilderIndexProps {
    prefix: string;
    tables: BreadTableRow[];
}

export default function BreadBuilderIndex({ prefix, tables }: BreadBuilderIndexProps) {
    const [search, setSearch] = useState('');
    const [deleteTarget, setDeleteTarget] = useState<BreadTableRow | null>(null);

    const filtered = tables.filter((t) =>
        search.trim() ? t.name.toLowerCase().includes(search.toLowerCase()) : true,
    );

    const confirmDelete = () => {
        if (!deleteTarget?.breadId) return;
        router.delete(`${prefix}/bread/${deleteTarget.breadId}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <Head title="BREAD Builder — GoPilot" />

            <AdminLayout
                title="BREAD Builder"
                subtitle="Turn any database table into a full Browse, Read, Edit, Add, and Delete interface."
                actions={
                    <Link href={`${prefix}/database`} className="btn-secondary py-2 text-xs">
                        Database Manager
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
                                    <th className="px-6 py-3.5">Table</th>
                                    <th className="px-6 py-3.5">BREAD Status</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                {filtered.map((row) => (
                                    <tr key={row.name} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]">
                                        <td className="px-6 py-4 font-mono text-xs font-extrabold text-zinc-900 dark:text-white">
                                            {row.name}
                                        </td>
                                        <td className="px-6 py-4">
                                            {row.hasBread ? (
                                                <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                                    Active ({prefix}/r/{row.breadSlug})
                                                </span>
                                            ) : (
                                                <span className="chip font-mono text-[11px]">No BREAD yet</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                {row.hasBread ? (
                                                    <>
                                                        <Link href={`${prefix}/r/${row.breadSlug}`} className="btn-secondary py-1.5 text-xs">
                                                            Browse
                                                        </Link>
                                                        <Link href={`${prefix}/bread/${row.name}/edit`} className="btn-primary py-1.5 text-xs">
                                                            Edit BREAD
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteTarget(row)}
                                                            className="cursor-pointer rounded-full bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                                                        >
                                                            Delete
                                                        </button>
                                                    </>
                                                ) : (
                                                    <Link href={`${prefix}/bread/${row.name}/edit`} className="btn-primary py-1.5 text-xs">
                                                        + Add BREAD to this table
                                                    </Link>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {deleteTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Remove BREAD for &ldquo;{deleteTarget.name}&rdquo;?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500">
                                The database table and its records will NOT be deleted — only the admin BREAD interface and its permissions.
                            </p>
                            <div className="mt-6 flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setDeleteTarget(null)}
                                    className="btn-secondary py-2 text-xs"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDelete}
                                    className="cursor-pointer rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Remove BREAD
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
