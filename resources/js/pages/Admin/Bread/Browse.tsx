import { useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface DataRow {
    id: number;
    field: string;
    type: string;
    display_name: string;
    browse: boolean;
}

interface BrowseProps {
    prefix: string;
    dataType: {
        name: string;
        slug: string;
        display_name_singular: string;
        display_name_plural: string;
        description?: string | null;
    };
    dataRows: DataRow[];
    result: {
        rows: Record<string, unknown>[];
        total: number;
        page: number;
        perPage: number;
        lastPage: number;
        usesSoftDeletes: boolean;
    };
    search: string;
    showSoftDeleted: boolean;
    can: { add: boolean; read: boolean; edit: boolean; delete: boolean };
}

export default function BreadBrowse({
    prefix,
    dataType,
    dataRows,
    result,
    search,
    showSoftDeleted,
    can,
}: BrowseProps) {
    const [q, setQ] = useState(search || '');
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const browseRows = dataRows.filter((r) => r.browse);
    const records = result.rows || [];

    const submitSearch = (e: FormEvent) => {
        e.preventDefault();
        router.get(
            `${prefix}/r/${dataType.slug}`,
            { q: q.trim() || undefined, showSoftDeleted: showSoftDeleted ? '1' : undefined },
            { preserveState: true, replace: true },
        );
    };

    const toggleSelect = (id: string) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const bulkDelete = () => {
        if (selectedIds.length === 0) return;
        if (!confirm(`Delete ${selectedIds.length} selected ${dataType.display_name_plural.toLowerCase()}?`)) return;
        router.post(
            `${prefix}/r/${dataType.slug}/action`,
            { action: 'delete', ids: selectedIds },
            { onSuccess: () => setSelectedIds([]) },
        );
    };

    const deleteSingle = (id: unknown) => {
        if (!confirm(`Delete ${dataType.display_name_singular} #${String(id)}?`)) return;
        router.delete(`${prefix}/r/${dataType.slug}/${String(id)}`);
    };

    const renderCell = (row: DataRow, rec: Record<string, unknown>) => {
        if (row.type === 'relationship') {
            const label = rec[`_rel_${row.field}`];
            return <span className="chip font-mono text-[11px]">{String(label ?? '—')}</span>;
        }
        const val = rec[row.field];
        if (val === null || val === undefined || val === '') {
            return <span className="text-zinc-400">—</span>;
        }
        if (row.field === 'id') {
            return <span className="font-mono text-xs font-bold text-zinc-500">#{String(val)}</span>;
        }
        if (row.type === 'checkbox') {
            const truthy = val === true || val === 1 || val === '1';
            return (
                <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                        truthy
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-zinc-200/80 text-zinc-600 dark:bg-white/10 dark:text-zinc-400'
                    }`}
                >
                    {truthy ? 'Yes' : 'No'}
                </span>
            );
        }
        return <span className="text-zinc-900 dark:text-zinc-100">{String(val)}</span>;
    };

    return (
        <>
            <Head title={`${dataType.display_name_plural} — GoPilot`} />

            <AdminLayout
                title={dataType.display_name_plural}
                subtitle={dataType.description || undefined}
                actions={
                    <div className="flex items-center gap-2">
                        {can.delete && selectedIds.length > 0 && (
                            <button
                                type="button"
                                onClick={bulkDelete}
                                className="cursor-pointer rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                            >
                                Delete Selected ({selectedIds.length})
                            </button>
                        )}
                        {can.add && (
                            <Link href={`${prefix}/r/${dataType.slug}/create`} className="btn-primary py-2 text-xs">
                                + Add {dataType.display_name_singular}
                            </Link>
                        )}
                    </div>
                }
            >
                <div className="surface overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                        <div className="flex items-center gap-2">
                            <span className="chip font-mono text-[11px]">
                                {records.length} of {result.total} records
                            </span>
                            {result.usesSoftDeletes && (
                                <Link
                                    href={`${prefix}/r/${dataType.slug}?showSoftDeleted=${showSoftDeleted ? '0' : '1'}`}
                                    className="chip text-xs hover:border-laravel"
                                >
                                    {showSoftDeleted ? 'Hide Trash' : 'Show Soft Deleted'}
                                </Link>
                            )}
                        </div>

                        <form onSubmit={submitSearch} className="flex items-center gap-2">
                            <input
                                type="search"
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder={`Search ${dataType.display_name_plural.toLowerCase()}...`}
                                className="input-field mt-0 w-56 py-1.5 text-xs"
                            />
                            <button type="submit" className="btn-secondary py-1.5 text-xs">
                                Search
                            </button>
                        </form>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                <tr>
                                    {can.delete && <th className="w-10 px-4 py-3.5" />}
                                    {browseRows.map((row) => (
                                        <th key={row.id} className="px-5 py-3.5">
                                            {row.display_name}
                                        </th>
                                    ))}
                                    <th className="px-5 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                {records.map((rec) => {
                                    const idStr = String(rec.id ?? '');
                                    const isTrashed = rec.deleted_at !== null && rec.deleted_at !== undefined;
                                    return (
                                        <tr key={idStr} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]">
                                            {can.delete && (
                                                <td className="px-4 py-3.5">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedIds.includes(idStr)}
                                                        onChange={() => toggleSelect(idStr)}
                                                        className="rounded border-zinc-300 text-laravel"
                                                    />
                                                </td>
                                            )}
                                            {browseRows.map((row) => (
                                                <td key={row.id} className="px-5 py-3.5 text-xs">
                                                    {renderCell(row, rec)}
                                                </td>
                                            ))}
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    {can.read && (
                                                        <Link
                                                            href={`${prefix}/r/${dataType.slug}/${idStr}`}
                                                            className="btn-ghost py-1 text-xs"
                                                        >
                                                            View
                                                        </Link>
                                                    )}
                                                    {can.edit && !isTrashed && (
                                                        <Link
                                                            href={`${prefix}/r/${dataType.slug}/${idStr}/edit`}
                                                            className="btn-secondary py-1 text-xs"
                                                        >
                                                            Edit
                                                        </Link>
                                                    )}
                                                    {can.delete && isTrashed && (
                                                        <button
                                                            type="button"
                                                            onClick={() => router.post(`${prefix}/r/${dataType.slug}/${idStr}/restore`)}
                                                            className="cursor-pointer rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300"
                                                        >
                                                            Restore
                                                        </button>
                                                    )}
                                                    {can.delete && (
                                                        <button
                                                            type="button"
                                                            onClick={() => deleteSingle(idStr)}
                                                            className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1 text-xs font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                                                        >
                                                            Delete
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {result.lastPage > 1 && (
                        <div className="flex items-center justify-between border-t border-zinc-200/80 px-6 py-3.5 text-xs dark:border-white/10">
                            <span className="font-mono text-zinc-500">
                                Page {result.page} of {result.lastPage}
                            </span>
                            <div className="flex items-center gap-2">
                                {result.page > 1 && (
                                    <Link
                                        href={`${prefix}/r/${dataType.slug}?page=${result.page - 1}`}
                                        className="btn-secondary py-1 text-xs"
                                    >
                                        Previous
                                    </Link>
                                )}
                                {result.page < result.lastPage && (
                                    <Link
                                        href={`${prefix}/r/${dataType.slug}?page=${result.page + 1}`}
                                        className="btn-secondary py-1 text-xs"
                                    >
                                        Next
                                    </Link>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </AdminLayout>
        </>
    );
}
