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
    const deleteBread = (row: BreadTableRow) => {
        if (!row.breadId) return;
        if (!confirm(`Remove BREAD configuration for "${row.name}"? (The database table itself is NOT dropped.)`)) return;
        router.delete(`${prefix}/bread/${row.breadId}`);
    };

    return (
        <>
            <Head title="BREAD Builder — GoPilot" />

            <AdminLayout
                title="BREAD Builder"
                subtitle="Configure Browse, Read, Edit, Add, and Delete interfaces for any database table."
                actions={
                    <Link href={`${prefix}/database`} className="btn-secondary py-2 text-xs">
                        Database Manager
                    </Link>
                }
            >
                <div className="surface overflow-hidden">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                            <tr>
                                <th className="px-6 py-3.5">Table</th>
                                <th className="px-6 py-3.5">Status</th>
                                <th className="px-6 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                            {tables.map((row) => (
                                <tr key={row.name} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]">
                                    <td className="px-6 py-4 font-mono text-xs font-bold text-zinc-900 dark:text-white">
                                        {row.name}
                                    </td>
                                    <td className="px-6 py-4">
                                        {row.hasBread ? (
                                            <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                                Active (/r/{row.breadSlug})
                                            </span>
                                        ) : (
                                            <span className="chip font-mono text-[11px]">No BREAD</span>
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
                                                        onClick={() => deleteBread(row)}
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
            </AdminLayout>
        </>
    );
}
