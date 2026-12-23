import { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import GoPilotIcon from '../../../components/GoPilotIcon';
import AdminLayout from '../../../layouts/AdminLayout';

interface DataRowInput {
    id?: number;
    field: string;
    type: string;
    display_name: string;
    required: boolean;
    browse: boolean;
    read: boolean;
    edit: boolean;
    add: boolean;
    delete: boolean;
    details: string;
    order: number;
}

interface FormFieldMeta {
    codename: string;
    name: string;
    category: string;
}

interface BreadBuilderEditProps {
    prefix: string;
    mode: 'create' | 'edit';
    dataType: {
        name: string;
        slug: string;
        display_name_singular: string;
        display_name_plural: string;
        icon?: string | null;
        description?: string | null;
        generate_permissions: boolean;
        server_side: boolean;
    };
    dataTypeDetails: {
        order_column?: string;
        order_display_column?: string;
        order_direction?: string;
        default_search_key?: string;
    };
    rows: Array<Omit<DataRowInput, 'details'> & { details?: string | null }>;
    formFields: FormFieldMeta[];
    allTables: string[];
}

function isValidJSON(raw: string): boolean {
    if (!raw.trim()) return true;
    try {
        JSON.parse(raw);
        return true;
    } catch {
        return false;
    }
}

export default function BreadBuilderEdit({
    prefix,
    mode,
    dataType,
    dataTypeDetails,
    rows: initialRows,
    formFields,
    allTables,
}: BreadBuilderEditProps) {
    const [slug, setSlug] = useState(dataType.slug);
    const [singular, setSingular] = useState(dataType.display_name_singular);
    const [plural, setPlural] = useState(dataType.display_name_plural);
    const [icon, setIcon] = useState(dataType.icon || 'layers');
    const [description, setDescription] = useState(dataType.description || '');
    const [generatePermissions, setGeneratePermissions] = useState(dataType.generate_permissions);
    const [serverSide, setServerSide] = useState(dataType.server_side);
    const [orderColumn, setOrderColumn] = useState(dataTypeDetails?.order_column || '');
    const [orderDirection, setOrderDirection] = useState(dataTypeDetails?.order_direction || 'desc');
    const [rows, setRows] = useState<DataRowInput[]>(
        initialRows.map((r, i) => ({ ...r, details: r.details || '', order: r.order || i + 1 })),
    );
    const [dragIdx, setDragIdx] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);

    // Voyager-style Relationship Modal with live target-table column fetching
    const [showRelModal, setShowRelModal] = useState(false);
    const [relType, setRelType] = useState<'belongsTo' | 'hasOne' | 'hasMany' | 'belongsToMany'>('belongsTo');
    const [relTable, setRelTable] = useState(allTables[0] || '');
    const [relTargetCols, setRelTargetCols] = useState<string[]>(['id', 'name']);
    const [relColumn, setRelColumn] = useState(initialRows[0]?.field || 'id');
    const [relKey, setRelKey] = useState('id');
    const [relLabel, setRelLabel] = useState('name');
    const [relPivot, setRelPivot] = useState(allTables[0] || '');
    const [relDisplay, setRelDisplay] = useState('');

    useEffect(() => {
        if (!showRelModal || !relTable) return;
        void (async () => {
            try {
                const res = await fetch(`${prefix}/database/${encodeURIComponent(relTable)}`, {
                    headers: { Accept: 'application/json' },
                });
                if (res.ok) {
                    const data = (await res.json()) as { columns?: Array<{ name: string }> };
                    const cols = (data.columns || []).map((c) => c.name);
                    if (cols.length > 0) {
                        setRelTargetCols(cols);
                        setRelKey(cols.includes('id') ? 'id' : cols[0]);
                        setRelLabel(cols.find((c) => ['name', 'title', 'email', 'slug'].includes(c)) || cols[0]);
                    }
                }
            } catch {
                // fallback to default column options
            }
        })();
    }, [showRelModal, relTable, prefix]);

    const updateRow = (idx: number, patch: Partial<DataRowInput>) => {
        setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
    };

    const moveRow = (idx: number, delta: number) => {
        const nextIdx = idx + delta;
        if (nextIdx < 0 || nextIdx >= rows.length) return;
        const copy = [...rows];
        const [moved] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, moved);
        setRows(copy);
    };

    const dropRowOn = (targetIdx: number) => {
        if (dragIdx === null || dragIdx === targetIdx) {
            setDragIdx(null);
            return;
        }
        const copy = [...rows];
        const [moved] = copy.splice(dragIdx, 1);
        copy.splice(targetIdx, 0, moved);
        setDragIdx(null);
        setRows(copy);
    };

    const removeRelationshipRow = (idx: number) => {
        setRows((prev) => prev.filter((_, i) => i !== idx));
    };

    const addRelationship = () => {
        const fieldName = `${dataType.name}_${relType}_${relTable}_relationship`;
        const detailsObj: Record<string, string> = {
            type: relType,
            table: relTable,
            column: relColumn,
            key: relKey,
            label: relLabel,
        };
        if (relType === 'belongsToMany') {
            detailsObj.pivot_table = relPivot;
        }
        setRows((prev) => [
            ...prev,
            {
                field: fieldName,
                type: 'relationship',
                display_name: relDisplay || relTable,
                required: false,
                browse: true,
                read: true,
                edit: true,
                add: true,
                delete: false,
                details: JSON.stringify(detailsObj, null, 2),
                order: prev.length + 1,
            },
        ]);
        setShowRelModal(false);
    };

    const hasInvalidJSON = rows.some((r) => !isValidJSON(r.details));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (hasInvalidJSON) return;
        setSaving(true);
        router.post(
            `${prefix}/bread/${dataType.name}`,
            {
                name: dataType.name,
                slug,
                display_name_singular: singular,
                display_name_plural: plural,
                icon,
                description,
                generate_permissions: generatePermissions,
                server_side: serverSide,
                details: { order_column: orderColumn, order_direction: orderDirection },
                rows: rows.map((r, idx) => ({ ...r, order: idx + 1 })),
            },
            { onFinish: () => setSaving(false) },
        );
    };

    const tableCols = rows.filter((r) => r.type !== 'relationship').map((r) => r.field);

    return (
        <>
            <Head title={`${mode === 'create' ? 'Add' : 'Edit'} BREAD — ${dataType.name}`} />

            <AdminLayout
                title={`${mode === 'create' ? 'Add' : 'Edit'} BREAD for ${dataType.name}`}
                subtitle="Drag rows to reorder fields, configure visibility & input types, and attach relationships."
                actions={
                    <Link href={`${prefix}/bread`} className="btn-secondary py-2 text-xs">
                        Back to BREAD
                    </Link>
                }
            >
                <form onSubmit={submit} className="space-y-6">
                    {/* DataType Meta Card */}
                    <div className="surface grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                            <label className="input-label">URL Slug</label>
                            <input type="text" required value={slug} onChange={(e) => setSlug(e.target.value)} className="input-field font-mono" />
                        </div>
                        <div>
                            <label className="input-label">Display Name (Singular)</label>
                            <input type="text" required value={singular} onChange={(e) => setSingular(e.target.value)} className="input-field" />
                        </div>
                        <div>
                            <label className="input-label">Display Name (Plural)</label>
                            <input type="text" required value={plural} onChange={(e) => setPlural(e.target.value)} className="input-field" />
                        </div>
                        <div>
                            <div className="flex items-center justify-between">
                                <label className="input-label">Sidebar Icon</label>
                                <a
                                    href={`${prefix}/compass#icons`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[11px] font-bold text-laravel hover:underline"
                                >
                                    Use a GoPilot Icon ↗
                                </a>
                            </div>
                            <div className="mt-1.5 flex items-center gap-2">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-50 text-laravel dark:border-white/10 dark:bg-night-700">
                                    <GoPilotIcon icon={icon} className="h-5 w-5" />
                                </span>
                                <input type="text" value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="e.g. file-text" className="input-field mt-0 font-mono" />
                            </div>
                        </div>
                        <div>
                            <label className="input-label">Order Column</label>
                            <select value={orderColumn} onChange={(e) => setOrderColumn(e.target.value)} className="input-field font-mono">
                                <option value="">Default (id)</option>
                                {tableCols.map((c) => (
                                    <option key={c} value={c}>
                                        {c}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="input-label">Order Direction</label>
                            <select value={orderDirection} onChange={(e) => setOrderDirection(e.target.value)} className="input-field">
                                <option value="desc">Descending</option>
                                <option value="asc">Ascending</option>
                            </select>
                        </div>
                        <div className="sm:col-span-2 lg:col-span-3">
                            <label className="input-label">Description</label>
                            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className="input-field" />
                        </div>
                        <div className="flex flex-wrap items-center gap-6 sm:col-span-2 lg:col-span-3">
                            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                                <input type="checkbox" checked={generatePermissions} onChange={(e) => setGeneratePermissions(e.target.checked)} className="h-4 w-4 rounded text-laravel" />
                                Generate Permissions (browse/read/edit/add/delete)
                            </label>
                            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                                <input type="checkbox" checked={serverSide} onChange={(e) => setServerSide(e.target.checked)} className="h-4 w-4 rounded text-laravel" />
                                Server-Side Pagination
                            </label>
                        </div>
                    </div>

                    {/* Drag-and-Drop DataRows Editor */}
                    <div className="surface overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                            <div>
                                <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">
                                    Edit the rows for the {dataType.name} table
                                </h2>
                                <p className="text-[11px] text-zinc-500">
                                    Drag rows via ⋮⋮ (or use ↑/↓) to control field order in Browse, Read, and Forms.
                                </p>
                            </div>
                            <button type="button" onClick={() => setShowRelModal(true)} className="btn-primary py-1.5 text-xs">
                                + Create a Relationship
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-zinc-200/80 bg-zinc-50/80 font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                    <tr>
                                        <th className="w-14 px-3 py-3">Order</th>
                                        <th className="px-4 py-3">Field</th>
                                        <th className="px-4 py-3">Visibility</th>
                                        <th className="px-4 py-3">Input Type</th>
                                        <th className="px-4 py-3">Display Name</th>
                                        <th className="px-4 py-3">Optional Details (JSON)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                    {rows.map((row, idx) => {
                                        const validJson = isValidJSON(row.details);
                                        return (
                                            <tr
                                                key={row.field}
                                                draggable
                                                onDragStart={() => setDragIdx(idx)}
                                                onDragOver={(e) => e.preventDefault()}
                                                onDrop={() => dropRowOn(idx)}
                                                className={`align-top ${dragIdx === idx ? 'opacity-50' : ''}`}
                                            >
                                                <td className="px-3 py-3">
                                                    <div className="flex flex-col items-center gap-1">
                                                        <span className="cursor-grab text-zinc-400 select-none">⋮⋮</span>
                                                        <div className="flex gap-0.5">
                                                            <button
                                                                type="button"
                                                                disabled={idx === 0}
                                                                onClick={() => moveRow(idx, -1)}
                                                                className="cursor-pointer rounded px-1 text-[10px] text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-white/10"
                                                            >
                                                                ↑
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={idx === rows.length - 1}
                                                                onClick={() => moveRow(idx, 1)}
                                                                className="cursor-pointer rounded px-1 text-[10px] text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-white/10"
                                                            >
                                                                ↓
                                                            </button>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="font-mono font-bold text-zinc-900 dark:text-white">
                                                        {row.field}
                                                    </div>
                                                    <label className="mt-2 flex cursor-pointer items-center gap-1.5 font-sans text-[11px] font-medium text-zinc-500">
                                                        <input
                                                            type="checkbox"
                                                            checked={row.required}
                                                            onChange={(e) => updateRow(idx, { required: e.target.checked })}
                                                            className="rounded text-laravel"
                                                        />
                                                        Required
                                                    </label>
                                                    {row.type === 'relationship' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => removeRelationshipRow(idx)}
                                                            className="mt-2 cursor-pointer text-[11px] font-bold text-rose-500 hover:underline"
                                                        >
                                                            Remove relation
                                                        </button>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="grid grid-cols-2 gap-1.5">
                                                        {(['browse', 'read', 'edit', 'add', 'delete'] as const).map((flag) => (
                                                            <label key={flag} className="flex cursor-pointer items-center gap-1.5 capitalize text-zinc-700 dark:text-zinc-300">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={row[flag]}
                                                                    onChange={(e) => updateRow(idx, { [flag]: e.target.checked })}
                                                                    className="rounded text-laravel"
                                                                />
                                                                {flag}
                                                            </label>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <select
                                                        value={row.type}
                                                        onChange={(e) => updateRow(idx, { type: e.target.value })}
                                                        className="input-field mt-0 py-1.5 text-xs"
                                                    >
                                                        {formFields.map((ff) => (
                                                            <option key={ff.codename} value={ff.codename}>
                                                                {ff.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <input
                                                        type="text"
                                                        value={row.display_name}
                                                        onChange={(e) => updateRow(idx, { display_name: e.target.value })}
                                                        className="input-field mt-0 py-1.5 text-xs"
                                                    />
                                                </td>
                                                <td className="px-4 py-3">
                                                    <textarea
                                                        rows={2}
                                                        value={row.details}
                                                        onChange={(e) => updateRow(idx, { details: e.target.value })}
                                                        placeholder='{"default": ""}'
                                                        className={`input-field mt-0 py-1.5 font-mono text-[11px] ${
                                                            !validJson ? 'border-rose-500 focus:border-rose-500' : ''
                                                        }`}
                                                    />
                                                    {row.details.trim() !== '' && (
                                                        <span
                                                            className={`mt-1 inline-block font-mono text-[10px] font-bold ${
                                                                validJson ? 'text-emerald-600' : 'text-rose-600'
                                                            }`}
                                                        >
                                                            {validJson ? 'Valid JSON ✓' : 'Invalid JSON syntax'}
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button type="submit" disabled={saving || hasInvalidJSON} className="btn-primary">
                            {saving ? 'Saving BREAD...' : 'Submit BREAD'}
                        </button>
                    </div>
                </form>

                {/* Voyager-style Smart Relationship Modal */}
                {showRelModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Create a Relationship for {dataType.name}
                            </h3>
                            <p className="mt-1 rounded-xl bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-700 dark:bg-night-700 dark:text-zinc-300">
                                <strong>{dataType.name}</strong> <span className="text-laravel">{relType}</span>{' '}
                                <strong>{relTable}</strong>
                            </p>

                            <div className="mt-4 space-y-3.5">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="input-label">Relationship Type</label>
                                        <select
                                            value={relType}
                                            onChange={(e) => setRelType(e.target.value as typeof relType)}
                                            className="input-field"
                                        >
                                            <option value="belongsTo">belongsTo</option>
                                            <option value="hasOne">hasOne</option>
                                            <option value="hasMany">hasMany</option>
                                            <option value="belongsToMany">belongsToMany</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="input-label">Target Table</label>
                                        <select
                                            value={relTable}
                                            onChange={(e) => setRelTable(e.target.value)}
                                            className="input-field font-mono"
                                        >
                                            {allTables.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {relType === 'belongsToMany' ? (
                                    <div>
                                        <label className="input-label">Pivot Table</label>
                                        <select
                                            value={relPivot}
                                            onChange={(e) => setRelPivot(e.target.value)}
                                            className="input-field font-mono"
                                        >
                                            {allTables.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                ) : (
                                    <div>
                                        <label className="input-label">
                                            Foreign Key Column on {relType === 'belongsTo' ? dataType.name : relTable}
                                        </label>
                                        <select
                                            value={relColumn}
                                            onChange={(e) => setRelColumn(e.target.value)}
                                            className="input-field font-mono"
                                        >
                                            {(relType === 'belongsTo' ? tableCols : relTargetCols).map((c) => (
                                                <option key={c} value={c}>
                                                    {c}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="input-label">Display Column ({relTable})</label>
                                        <select
                                            value={relLabel}
                                            onChange={(e) => setRelLabel(e.target.value)}
                                            className="input-field font-mono"
                                        >
                                            {relTargetCols.map((c) => (
                                                <option key={c} value={c}>
                                                    {c}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="input-label">Store Key ({relTable})</label>
                                        <select
                                            value={relKey}
                                            onChange={(e) => setRelKey(e.target.value)}
                                            className="input-field font-mono"
                                        >
                                            {relTargetCols.map((c) => (
                                                <option key={c} value={c}>
                                                    {c}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="input-label">Field Display Name</label>
                                    <input
                                        type="text"
                                        value={relDisplay}
                                        onChange={(e) => setRelDisplay(e.target.value)}
                                        placeholder={`e.g. ${relTable}`}
                                        className="input-field"
                                    />
                                </div>
                            </div>

                            <div className="mt-6 flex justify-end gap-2">
                                <button type="button" onClick={() => setShowRelModal(false)} className="btn-secondary py-2 text-xs">
                                    Cancel
                                </button>
                                <button type="button" onClick={addRelationship} className="btn-primary py-2 text-xs">
                                    + Add Relationship
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
