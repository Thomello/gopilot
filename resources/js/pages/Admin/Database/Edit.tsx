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

const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/;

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
        if (!columns.some((c) => c.name === 'created_at')) {
            addColumn({ name: 'created_at', type: 'timestamp', notnull: false });
        }
        if (!columns.some((c) => c.name === 'updated_at')) {
            addColumn({ name: 'updated_at', type: 'timestamp', notnull: false });
        }
    };

    const addSoftDeletes = () => {
        if (!columns.some((c) => c.name === 'deleted_at')) {
            addColumn({ name: 'deleted_at', type: 'timestamp', notnull: false });
        }
    };

    const updateCol = (idx: number, patch: Partial<ColumnSpec>) => {
        setColumns((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
    };

    const removeCol = (idx: number) => {
        setColumns((prev) => prev.filter((_, i) => i !== idx));
    };

    // Live schema validation
    const warnings: string[] = [];
    if (name && !IDENT_RE.test(name)) {
        warnings.push(`Table name "${name}" must use letters, numbers, and underscores only.`);
    }
    const seen = new Set<string>();
    for (const c of columns) {
        if (c.name) {
            if (!IDENT_RE.test(c.name)) {
                warnings.push(`Column "${c.name}" contains invalid SQL identifier characters.`);
            }
            const low = c.name.toLowerCase();
            if (seen.has(low)) {
                warnings.push(`Duplicate column name "${c.name}".`);
            }
            seen.add(low);
        }
    }

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (warnings.length > 0) return;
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
                    {warnings.length > 0 && (
                        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-3.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                            <ul className="list-disc pl-4 space-y-1">
                                {warnings.map((w, i) => (
                                    <li key={i}>{w}</li>
                                ))}
                            </ul>
                        </div>
                    )}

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
                            <p className="mt-1 text-[11px] text-zinc-500">
                                Use snake_case plural names (e.g. <code className="font-mono">blog_posts</code>).
                            </p>
                        </div>
                    </div>

                    <div className="surface overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                            <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">
                                Table Columns ({columns.length})
                            </h2>
                            <div className="flex flex-wrap items-center gap-2">
                                <button type="button" onClick={() => addColumn()} className="btn-primary py-1.5 text-xs">
                                    + Add New Column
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
                                        <th className="px-4 py-3 text-right">Action</th>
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
                                                    className="h-4 w-4 rounded border-zinc-300 text-laravel"
                                                />
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={col.autoincrement}
                                                    onChange={(e) => updateCol(idx, { autoincrement: e.target.checked })}
                                                    className="h-4 w-4 rounded border-zinc-300 text-laravel"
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
                        <button type="submit" disabled={saving || warnings.length > 0} className="btn-primary">
                            {saving ? 'Saving...' : mode === 'create' ? 'Create New Table' : 'Update Table'}
                        </button>
                    </div>
                </form>
            </AdminLayout>
        </>
    );
}
