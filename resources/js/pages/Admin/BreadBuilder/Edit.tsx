import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';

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
    const [saving, setSaving] = useState(false);

    // Quick Relationship Builder state
    const [showRelModal, setShowRelModal] = useState(false);
    const [relType, setRelType] = useState<'belongsTo' | 'hasOne' | 'hasMany' | 'belongsToMany'>('belongsTo');
    const [relTable, setRelTable] = useState(allTables[0] || '');
    const [relColumn, setRelColumn] = useState('');
    const [relLabel, setRelLabel] = useState('name');
    const [relDisplay, setRelDisplay] = useState('');

    const updateRow = (idx: number, patch: Partial<DataRowInput>) => {
        setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
    };

    const addRelationship = () => {
        const fieldName = `${dataType.name}_${relType}_${relTable}_relationship`;
        const details = JSON.stringify(
            { type: relType, table: relTable, column: relColumn, key: 'id', label: relLabel },
            null,
            2,
        );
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
                details,
                order: prev.length + 1,
            },
        ]);
        setShowRelModal(false);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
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

    return (
        <>
            <Head title={`${mode === 'create' ? 'Add' : 'Edit'} BREAD — ${dataType.name}`} />

            <AdminLayout
                title={`${mode === 'create' ? 'Add' : 'Edit'} BREAD for ${dataType.name}`}
                subtitle="Configure fields, visibility, input types, and relationships."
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
                            <label className="input-label">Sidebar Icon</label>
                            <input type="text" value={icon} onChange={(e) => setIcon(e.target.value)} className="input-field font-mono" />
                        </div>
                        <div>
                            <label className="input-label">Order Column</label>
                            <input type="text" value={orderColumn} onChange={(e) => setOrderColumn(e.target.value)} placeholder="id" className="input-field font-mono" />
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
                            <label className="flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                                <input type="checkbox" checked={generatePermissions} onChange={(e) => setGeneratePermissions(e.target.checked)} className="rounded text-laravel" />
                                Generate Permissions (browse/read/edit/add/delete)
                            </label>
                            <label className="flex items-center gap-2 text-xs font-bold text-zinc-700 dark:text-zinc-300">
                                <input type="checkbox" checked={serverSide} onChange={(e) => setServerSide(e.target.checked)} className="rounded text-laravel" />
                                Server-Side Pagination
                            </label>
                        </div>
                    </div>

                    {/* DataRows Table */}
                    <div className="surface overflow-hidden">
                        <div className="flex items-center justify-between border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                            <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">
                                Edit the rows for the {dataType.name} table
                            </h2>
                            <button type="button" onClick={() => setShowRelModal(true)} className="btn-secondary py-1.5 text-xs">
                                + Create a Relationship
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-zinc-200/80 bg-zinc-50/80 font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                    <tr>
                                        <th className="px-4 py-3">Field</th>
                                        <th className="px-4 py-3">Visibility</th>
                                        <th className="px-4 py-3">Input Type</th>
                                        <th className="px-4 py-3">Display Name</th>
                                        <th className="px-4 py-3">Optional Details (JSON)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                    {rows.map((row, idx) => (
                                        <tr key={row.field} className="align-top">
                                            <td className="px-4 py-3 font-mono font-bold text-zinc-900 dark:text-white">
                                                {row.field}
                                                <label className="mt-2 flex items-center gap-1.5 font-sans text-[11px] font-medium text-zinc-500">
                                                    <input
                                                        type="checkbox"
                                                        checked={row.required}
                                                        onChange={(e) => updateRow(idx, { required: e.target.checked })}
                                                        className="rounded text-laravel"
                                                    />
                                                    Required
                                                </label>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="grid grid-cols-2 gap-1.5">
                                                    {(['browse', 'read', 'edit', 'add', 'delete'] as const).map((flag) => (
                                                        <label key={flag} className="flex items-center gap-1.5 capitalize text-zinc-700 dark:text-zinc-300">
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
                                                    className="input-field mt-0 py-1.5 font-mono text-[11px]"
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button type="submit" disabled={saving} className="btn-primary">
                            {saving ? 'Saving BREAD...' : 'Submit BREAD'}
                        </button>
                    </div>
                </form>

                {/* Relationship Modal */}
                {showRelModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-lg p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">Create Relationship</h3>
                            <div className="mt-4 space-y-3">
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
                                    <select value={relTable} onChange={(e) => setRelTable(e.target.value)} className="input-field font-mono">
                                        {allTables.map((t) => (
                                            <option key={t} value={t}>
                                                {t}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="input-label">Foreign Key Column</label>
                                    <input
                                        type="text"
                                        value={relColumn}
                                        onChange={(e) => setRelColumn(e.target.value)}
                                        placeholder="e.g. category_id"
                                        className="input-field font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="input-label">Display Label Column</label>
                                    <input
                                        type="text"
                                        value={relLabel}
                                        onChange={(e) => setRelLabel(e.target.value)}
                                        placeholder="name"
                                        className="input-field font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="input-label">Field Display Name</label>
                                    <input
                                        type="text"
                                        value={relDisplay}
                                        onChange={(e) => setRelDisplay(e.target.value)}
                                        placeholder="Category"
                                        className="input-field"
                                    />
                                </div>
                            </div>
                            <div className="mt-6 flex justify-end gap-2">
                                <button type="button" onClick={() => setShowRelModal(false)} className="btn-secondary py-2 text-xs">
                                    Cancel
                                </button>
                                <button type="button" onClick={addRelationship} className="btn-primary py-2 text-xs">
                                    Add Relationship
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
