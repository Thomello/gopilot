import { useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface DataRow {
    id: number;
    field: string;
    type: string;
    display_name: string;
    browse: boolean;
    details?: string | null;
}

interface BrowseProps {
    prefix: string;
    dataType: {
        name: string;
        slug: string;
        display_name_singular: string;
        display_name_plural: string;
        description?: string | null;
        order_column?: string | null;
        order_display_column?: string | null;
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
    filters?: Record<string, string>;
    orderBy?: string;
    sortOrder?: string;
    showSoftDeleted: boolean;
    can: { add: boolean; read: boolean; edit: boolean; delete: boolean };
}

function getXSRFToken(): string {
    if (typeof document === 'undefined') return '';
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export default function BreadBrowse({
    prefix,
    dataType,
    dataRows,
    result,
    search,
    filters = {},
    orderBy = '',
    sortOrder = '',
    showSoftDeleted,
    can,
}: BrowseProps) {
    const [q, setQ] = useState(search || '');
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
    const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

    // Drag-and-drop Record Ordering modal state
    const [orderOpen, setOrderOpen] = useState(false);
    const [orderItems, setOrderItems] = useState<Record<string, unknown>[]>([]);
    const [dragIdx, setDragIdx] = useState<number | null>(null);
    const [savingOrder, setSavingOrder] = useState(false);

    const browseRows = dataRows.filter((r) => r.browse);
    const filterableRows = browseRows.filter((r) => r.type === 'checkbox' || r.type === 'select_dropdown');
    const records = result.rows || [];

    const navigateWith = (overrides: Record<string, string | number | undefined>) => {
        const filterParams: Record<string, string | undefined> = {};
        for (const [k, v] of Object.entries(filters)) {
            if (v) filterParams[`filter_${k}`] = v;
        }
        router.get(
            `${prefix}/r/${dataType.slug}`,
            {
                q: q.trim() || undefined,
                order_by: orderBy || undefined,
                sort_order: sortOrder || undefined,
                showSoftDeleted: showSoftDeleted ? '1' : undefined,
                ...filterParams,
                ...overrides,
            },
            { preserveState: true, replace: true },
        );
    };

    const submitSearch = (e: FormEvent) => {
        e.preventDefault();
        navigateWith({ page: 1 });
    };

    const toggleSort = (field: string) => {
        const nextDir = orderBy === field && sortOrder === 'asc' ? 'desc' : 'asc';
        navigateWith({ order_by: field, sort_order: nextDir, page: 1 });
    };

    const toggleSelect = (id: string) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const executeBulkDelete = () => {
        if (selectedIds.length === 0) return;
        router.post(
            `${prefix}/r/${dataType.slug}/action`,
            { action: 'delete', ids: selectedIds },
            {
                onSuccess: () => {
                    setSelectedIds([]);
                    setConfirmBulkDelete(false);
                },
            },
        );
    };

    const executeSingleDelete = () => {
        if (!deleteTarget) return;
        router.delete(`${prefix}/r/${dataType.slug}/${deleteTarget}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    };

    const openOrderModal = () => {
        setOrderItems([...records]);
        setOrderOpen(true);
    };

    const dropOrderOn = (targetIdx: number) => {
        if (dragIdx === null || dragIdx === targetIdx) return;
        const copy = [...orderItems];
        const [moved] = copy.splice(dragIdx, 1);
        copy.splice(targetIdx, 0, moved);
        setOrderItems(copy);
        setDragIdx(null);
    };

    const saveRecordOrder = async () => {
        setSavingOrder(true);
        try {
            const ids = orderItems.map((r) => Number(r.id)).filter((n) => !Number.isNaN(n));
            const token = getXSRFToken();
            const res = await fetch(`${prefix}/r/${dataType.slug}/order`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { 'X-XSRF-TOKEN': token } : {}),
                },
                body: JSON.stringify({ order: ids }),
            });
            if (res.ok) {
                setOrderOpen(false);
                router.reload();
            }
        } finally {
            setSavingOrder(false);
        }
    };

    const exportHref = `${prefix}/r/${dataType.slug}/export?${new URLSearchParams({
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(orderBy ? { order_by: orderBy } : {}),
        ...(sortOrder ? { sort_order: sortOrder } : {}),
        ...(showSoftDeleted ? { showSoftDeleted: '1' } : {}),
    }).toString()}`;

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
            return <span className="font-mono text-xs font-bold text-zinc-500 dark:text-zinc-400">#{String(val)}</span>;
        }
        if (row.type === 'image' || row.type === 'media_picker') {
            return (
                <img
                    src={String(val)}
                    alt=""
                    className="h-9 w-9 rounded-xl border border-zinc-200 object-cover dark:border-white/10"
                />
            );
        }
        if (row.type === 'color') {
            const hex = String(val);
            return (
                <span className="inline-flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full border border-zinc-300 dark:border-white/20" style={{ backgroundColor: hex }} />
                    <span className="font-mono text-[11px]">{hex}</span>
                </span>
            );
        }
        if (row.type === 'checkbox') {
            const truthy = val === true || val === 1 || val === '1' || val === 'true';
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
        const str = String(val);
        return <span className="text-zinc-900 dark:text-zinc-100">{str.length > 90 ? `${str.slice(0, 90)}…` : str}</span>;
    };

    const orderLabelField = dataType.order_display_column || browseRows[1]?.field || browseRows[0]?.field || 'id';

    return (
        <>
            <Head title={`${dataType.display_name_plural} — GoPilot`} />

            <AdminLayout
                title={dataType.display_name_plural}
                subtitle={dataType.description || undefined}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {can.delete && selectedIds.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setConfirmBulkDelete(true)}
                                className="cursor-pointer rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                            >
                                Delete Selected ({selectedIds.length})
                            </button>
                        )}
                        <a href={exportHref} className="btn-secondary py-2 text-xs">
                            Export CSV
                        </a>
                        {can.edit && dataType.order_column && records.length > 1 && (
                            <button type="button" onClick={openOrderModal} className="btn-secondary py-2 text-xs">
                                Order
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
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/[0.08]">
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

                        <form onSubmit={submitSearch} className="flex flex-wrap items-center gap-2">
                            {filterableRows.map((row) => {
                                let opts: Record<string, string> = {};
                                if (row.type === 'checkbox') {
                                    opts = { '1': 'Yes', '0': 'No' };
                                } else if (row.details) {
                                    try {
                                        const parsed = JSON.parse(row.details) as { options?: Record<string, string> };
                                        opts = parsed.options || {};
                                    } catch {
                                        opts = {};
                                    }
                                }
                                return (
                                    <select
                                        key={row.id}
                                        value={filters[row.field] || ''}
                                        onChange={(e) =>
                                            navigateWith({
                                                [`filter_${row.field}`]: e.target.value || undefined,
                                                page: 1,
                                            })
                                        }
                                        className="input-field mt-0 w-auto py-1.5 text-xs"
                                    >
                                        <option value="">All {row.display_name}</option>
                                        {Object.entries(opts).map(([k, lbl]) => (
                                            <option key={k} value={k}>
                                                {lbl}
                                            </option>
                                        ))}
                                    </select>
                                );
                            })}
                            <input
                                type="search"
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder={`Search ${dataType.display_name_plural.toLowerCase()}...`}
                                className="input-field mt-0 w-52 py-1.5 text-xs"
                            />
                            <button type="submit" className="btn-secondary py-1.5 text-xs">
                                Search
                            </button>
                        </form>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-white/[0.08]">
                                <tr>
                                    {can.delete && <th className="w-10 px-4 py-3.5" />}
                                    {browseRows.map((row) => {
                                        const sortable = row.type !== 'relationship';
                                        const activeSort = orderBy === row.field;
                                        return (
                                            <th key={row.id} className="px-5 py-3.5">
                                                {sortable ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSort(row.field)}
                                                        className="inline-flex cursor-pointer items-center gap-1.5 uppercase tracking-wider transition hover:text-laravel"
                                                    >
                                                        <span>{row.display_name}</span>
                                                        <span className={`font-mono text-[10px] ${activeSort ? 'text-laravel' : 'opacity-35'}`}>
                                                            {activeSort ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                                                        </span>
                                                    </button>
                                                ) : (
                                                    row.display_name
                                                )}
                                            </th>
                                        );
                                    })}
                                    <th className="px-5 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                                {records.map((rec) => {
                                    const idStr = String(rec.id ?? '');
                                    const isTrashed = rec.deleted_at !== null && rec.deleted_at !== undefined;
                                    return (
                                        <tr key={idStr} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.025]">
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
                                                    {can.add && !isTrashed && (
                                                        <button
                                                            type="button"
                                                            onClick={() => router.post(`${prefix}/r/${dataType.slug}/${idStr}/duplicate`)}
                                                            className="btn-ghost py-1 text-xs"
                                                            title="Duplicate record"
                                                        >
                                                            Copy
                                                        </button>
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
                                                            onClick={() => setDeleteTarget(idStr)}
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

                                {records.length === 0 && (
                                    <tr>
                                        <td colSpan={browseRows.length + 2} className="px-6 py-12 text-center text-xs text-zinc-400">
                                            No {dataType.display_name_plural.toLowerCase()} found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {result.lastPage > 1 && (
                        <div className="flex items-center justify-between border-t border-zinc-200/80 px-6 py-3.5 text-xs dark:border-white/[0.08]">
                            <span className="font-mono text-zinc-500 dark:text-zinc-400">
                                Page {result.page} of {result.lastPage}
                            </span>
                            <div className="flex items-center gap-2">
                                {result.page > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => navigateWith({ page: result.page - 1 })}
                                        className="btn-secondary py-1 text-xs"
                                    >
                                        ← Previous
                                    </button>
                                )}
                                {result.page < result.lastPage && (
                                    <button
                                        type="button"
                                        onClick={() => navigateWith({ page: result.page + 1 })}
                                        className="btn-secondary py-1 text-xs"
                                    >
                                        Next →
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Drag-and-Drop Record Ordering Modal */}
                {orderOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
                        <div className="surface max-h-[85vh] w-full max-w-lg overflow-hidden">
                            <div className="flex items-center justify-between border-b border-zinc-200/80 px-6 py-4 dark:border-white/[0.08]">
                                <div>
                                    <span className="eyebrow">Drag & Drop</span>
                                    <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                        Order {dataType.display_name_plural}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setOrderOpen(false)}
                                    className="cursor-pointer text-xs font-bold text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                                >
                                    Close
                                </button>
                            </div>
                            <div className="max-h-[55vh] space-y-2 overflow-y-auto p-5">
                                {orderItems.map((item, idx) => (
                                    <div
                                        key={String(item.id)}
                                        draggable
                                        onDragStart={() => setDragIdx(idx)}
                                        onDragOver={(e) => e.preventDefault()}
                                        onDrop={() => dropOrderOn(idx)}
                                        className={`flex cursor-grab items-center justify-between rounded-2xl border border-zinc-200/90 bg-white px-4 py-2.5 text-xs font-semibold dark:border-white/10 dark:bg-night-700 ${
                                            dragIdx === idx ? 'opacity-50' : ''
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="text-zinc-400 select-none">⋮⋮</span>
                                            <span className="font-mono text-zinc-400">#{idx + 1}</span>
                                            <span className="text-zinc-900 dark:text-white">
                                                {String(item[orderLabelField] ?? `#${String(item.id)}`)}
                                            </span>
                                        </div>
                                        <span className="font-mono text-[11px] text-zinc-400">ID {String(item.id)}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-end gap-2 border-t border-zinc-200/80 px-6 py-4 dark:border-white/[0.08]">
                                <button type="button" onClick={() => setOrderOpen(false)} className="btn-secondary py-2 text-xs">
                                    Cancel
                                </button>
                                <button type="button" disabled={savingOrder} onClick={() => void saveRecordOrder()} className="btn-primary py-2 text-xs">
                                    {savingOrder ? 'Saving...' : 'Save Order'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Single Delete Confirm Modal */}
                {deleteTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete {dataType.display_name_singular} #{deleteTarget}?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                                This action cannot be undone unless soft deletes are enabled on this table.
                            </p>
                            <div className="mt-5 flex justify-end gap-2">
                                <button type="button" onClick={() => setDeleteTarget(null)} className="btn-secondary py-2 text-xs">
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={executeSingleDelete}
                                    className="cursor-pointer rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Bulk Delete Confirm Modal */}
                {confirmBulkDelete && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete {selectedIds.length} Selected {dataType.display_name_plural}?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                                All {selectedIds.length} selected records will be removed.
                            </p>
                            <div className="mt-5 flex justify-end gap-2">
                                <button type="button" onClick={() => setConfirmBulkDelete(false)} className="btn-secondary py-2 text-xs">
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={executeBulkDelete}
                                    className="cursor-pointer rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Delete Selected
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
