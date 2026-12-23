import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface ColumnSpec {
    name: string;
    oldName?: string;
    type: string;
    notnull: boolean;
    unsigned: boolean;
    autoincrement: boolean;
    index?: string;
    default?: string | null;
}

interface TableSpec {
    name: string;
    oldName?: string;
    columns: ColumnSpec[];
}

interface TypeGroup {
    group: string;
    types: string[];
}

interface DatabaseEditProps {
    prefix: string;
    mode: 'create' | 'edit';
    table: TableSpec;
    typeGroups: TypeGroup[];
}

export default function DatabaseEdit({ prefix, mode, table, typeGroups }: DatabaseEditProps) {
    const [name, setName] = useState(table.name || '');
    const [columns, setColumns] = useState<ColumnSpec[]>(table.columns || []);
    const [saving, setSaving] = useState(false);

    const addColumn = (col?: Partial<ColumnSpec>) => {
        setColumns((prev) => [
            ...prev,
            {
                name: col?.name || '',
                type: col?.type || 'string',
                notnull: col?.notnull ?? false,
                unsigned: col?.unsigned ?? false,
                autoincrement: col?.autoincrement ?? false,
                index: col?.index || '',
                default: col?.default ?? '',
            },
        ]);
    };

    const addTimestamps = () => {
        addColumn({ name: 'created_at', type: 'timestamp', notnull: false });
        addColumn({ name: 'updated_at', type: 'timestamp', notnull: false });
    };

    const addSoftDeletes = () => {
        addColumn({ name: 'deleted_at', type: 'timestamp', notnull: false });
    };

    const updateCol = (idx: number, patch: Partial<ColumnSpec>) => {
        setColumns((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
    };

    const removeCol = (idx: number) => {
        setColumns((prev) => prev.filter((_, i) => i !== idx));
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        const payload = { name, oldName: table.oldName, columns };
        const onFinish = () => setSaving(false);

        if (mode === 'create') {
            router.post(`${prefix}/database`, payload, { onFinish });
        } else {
            router.put(`${prefix}/database/${table.name}`, payload, { onFinish });
        }
    };

    return (
        <>
            <Head title={`${mode === 'create' ? 'Create' : 'Edit'} Table — GoPilot`} />

            <AdminLayout
                title={mode === 'create' ? 'Create Database Table' : `Edit Table: ${table.name}`}
                subtitle="Visual cross-dialect SQL schema editor."
                actions={
                    <Link href={`${prefix}/database`} className="btn-secondary py-2 text-xs">
                        Back to Database
                    </Link>
                }
            >
                <form onSubmit={submit} className="space-y-6">
                    <div className="surface p-6">
                        <div className="max-w-md">
                            <label className="input-label">Table Name</label>
                            <input
                                type="text"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. products"
                                className="input-field font-mono"
                            />
                        </div>
                    </div>

                    <div className="surface overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                            <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">Table Columns</h2>
                            <div className="flex flex-wrap items-center gap-2">
                                <button type="button" onClick={() => addColumn()} className="btn-secondary py-1.5 text-xs">
                                    + Add Column
                                </button>
                                <button type="button" onClick={addTimestamps} className="btn-secondary py-1.5 text-xs">
                                    + Add Timestamps
                                </button>
                                <button type="button" onClick={addSoftDeletes} className="btn-secondary py-1.5 text-xs">
                                    + Add Soft Deletes
                                </button>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-zinc-200/80 bg-zinc-50/80 font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                    <tr>
                                        <th className="px-4 py-3">Name</th>
                                        <th className="px-4 py-3">Type</th>
                                        <th className="px-4 py-3 text-center">Not Null</th>
                                        <th className="px-4 py-3 text-center">Auto Inc</th>
                                        <th className="px-4 py-3">Index</th>
                                        <th className="px-4 py-3">Default</th>
                                        <th className="px-4 py-3 text-right">Remove</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                    {columns.map((col, idx) => (
                                        <tr key={idx}>
                                            <td className="px-4 py-3">
                                                <input
                                                    type="text"
                                                    required
                                                    value={col.name}
                                                    onChange={(e) => updateCol(idx, { name: e.target.value })}
                                                    placeholder="column_name"
                                                    className="input-field mt-0 py-1.5 font-mono text-xs"
                                                />
                                            </td>
                                            <td className="px-4 py-3">
                                                <select
                                                    value={col.type}
                                                    onChange={(e) => updateCol(idx, { type: e.target.value })}
                                                    className="input-field mt-0 py-1.5 font-mono text-xs"
                                                >
                                                    {typeGroups.map((g) => (
                                                        <optgroup key={g.group} label={g.group}>
                                                            {g.types.map((t) => (
                                                                <option key={t} value={t}>
                                                                    {t}
                                                                </option>
                                                            ))}
                                                        </optgroup>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={col.notnull}
                                                    onChange={(e) => updateCol(idx, { notnull: e.target.checked })}
                                                    className="rounded border-zinc-300 text-laravel"
                                                />
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={col.autoincrement}
                                                    onChange={(e) => updateCol(idx, { autoincrement: e.target.checked })}
                                                    className="rounded border-zinc-300 text-laravel"
                                                />
                                            </td>
                                            <td className="px-4 py-3">
                                                <select
                                                    value={col.index || ''}
                                                    onChange={(e) => updateCol(idx, { index: e.target.value })}
                                                    className="input-field mt-0 py-1.5 font-mono text-xs"
                                                >
                                                    <option value="">None</option>
                                                    <option value="PRIMARY">PRIMARY</option>
                                                    <option value="UNIQUE">UNIQUE</option>
                                                    <option value="INDEX">INDEX</option>
                                                </select>
                                            </td>
                                            <td className="px-4 py-3">
                                                <input
                                                    type="text"
                                                    value={col.default ?? ''}
                                                    onChange={(e) => updateCol(idx, { default: e.target.value })}
                                                    placeholder="NULL"
                                                    className="input-field mt-0 py-1.5 font-mono text-xs"
                                                />
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => removeCol(idx)}
                                                    className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1 font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                                                >
                                                    Remove
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button type="submit" disabled={saving} className="btn-primary">
                            {saving ? 'Saving...' : mode === 'create' ? 'Create Table' : 'Update Table'}
                        </button>
                    </div>
                </form>
            </AdminLayout>
        </>
    );
}
