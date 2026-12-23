import { useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import FormFieldRenderer from '../../../components/FormFields/FormFieldRenderer';
import AdminLayout from '../../../layouts/AdminLayout';

interface DataRow {
    id: number;
    field: string;
    type: string;
    display_name: string;
    required: boolean;
    add: boolean;
    edit: boolean;
    details?: string | null;
}

interface FormProps {
    prefix: string;
    mode: 'create' | 'edit';
    dataType: {
        slug: string;
        display_name_singular: string;
        display_name_plural: string;
    };
    dataRows: DataRow[];
    record: Record<string, unknown>;
    relationOptions?: Record<string, Array<{ id: string | number; label: string }>>;
}

export default function BreadForm({
    prefix,
    mode,
    dataType,
    dataRows,
    record,
    relationOptions = {},
}: FormProps) {
    const visibleRows = dataRows.filter((r) => (mode === 'create' ? r.add : r.edit));
    const [values, setValues] = useState<Record<string, unknown>>(() => {
        const init: Record<string, unknown> = {};
        for (const row of visibleRows) {
            init[row.field] = record[row.field] ?? '';
        }
        return init;
    });
    const [saving, setSaving] = useState(false);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        const onFinish = () => setSaving(false);
        if (mode === 'create') {
            router.post(`${prefix}/r/${dataType.slug}`, values, { onFinish });
        } else {
            router.put(`${prefix}/r/${dataType.slug}/${String(record.id)}`, values, { onFinish });
        }
    };

    return (
        <>
            <Head title={`${mode === 'create' ? 'Add' : 'Edit'} ${dataType.display_name_singular} — GoPilot`} />

            <AdminLayout
                title={`${mode === 'create' ? 'Add' : 'Edit'} ${dataType.display_name_singular}`}
                actions={
                    <Link href={`${prefix}/r/${dataType.slug}`} className="btn-secondary py-2 text-xs">
                        Back to {dataType.display_name_plural}
                    </Link>
                }
            >
                <form onSubmit={submit} className="surface space-y-5 p-6">
                    <div className="grid gap-5 md:grid-cols-2">
                        {visibleRows.map((row) => (
                            <div
                                key={row.id}
                                className={
                                    ['text_area', 'rich_text_box', 'markdown_editor', 'code_editor'].includes(row.type)
                                        ? 'md:col-span-2'
                                        : ''
                                }
                            >
                                <FormFieldRenderer
                                    prefix={prefix}
                                    row={row}
                                    value={values[row.field]}
                                    onChange={(val) => setValues((prev) => ({ ...prev, [row.field]: val }))}
                                    relationOptions={relationOptions[row.field] || []}
                                />
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-end border-t border-zinc-200/80 pt-5 dark:border-white/10">
                        <button type="submit" disabled={saving} className="btn-primary">
                            {saving ? 'Saving...' : mode === 'create' ? `Create ${dataType.display_name_singular}` : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </AdminLayout>
        </>
    );
}
