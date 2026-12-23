import { useState, type FormEvent } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';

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
    multilingual?: {
        enabled: boolean;
        defaultLocale: string;
        locales: string[];
        translations: Record<string, Record<string, string>>;
    };
}

function slugify(input: string): string {
    return input
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export default function BreadForm({
    prefix,
    mode,
    dataType,
    dataRows,
    record,
    relationOptions = {},
    multilingual,
}: FormProps) {
    const pageErrors = (usePage().props.errors as Record<string, string> | undefined) || {};
    const visibleRows = dataRows.filter((r) => (mode === 'create' ? r.add : r.edit));
    const hasSlugField = visibleRows.some((r) => r.field === 'slug');
    const [slugTouched, setSlugTouched] = useState(mode === 'edit');

    const [values, setValues] = useState<Record<string, unknown>>(() => {
        const init: Record<string, unknown> = {};
        for (const row of visibleRows) {
            init[row.field] = record[row.field] ?? '';
        }
        return init;
    });

    const defaultLocale = multilingual?.defaultLocale || 'en';
    const [activeLocale, setActiveLocale] = useState(defaultLocale);
    const [translations, setTranslations] = useState<Record<string, Record<string, string>>>(
        multilingual?.translations || {},
    );
    const [saving, setSaving] = useState(false);

    const isDefaultLocale = activeLocale === defaultLocale;

    const getFieldValue = (field: string): unknown => {
        if (isDefaultLocale) return values[field];
        return translations[activeLocale]?.[field] ?? '';
    };

    const setFieldValue = (field: string, val: unknown) => {
        if (!isDefaultLocale) {
            setTranslations((prev) => ({
                ...prev,
                [activeLocale]: {
                    ...(prev[activeLocale] || {}),
                    [field]: String(val ?? ''),
                },
            }));
            return;
        }
        setValues((prev) => {
            const next = { ...prev, [field]: val };
            if (field === 'slug') {
                setSlugTouched(true);
            } else if (
                mode === 'create' &&
                hasSlugField &&
                !slugTouched &&
                (field === 'title' || field === 'name') &&
                typeof val === 'string'
            ) {
                next.slug = slugify(val);
            }
            return next;
        });
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        const payload: Record<string, unknown> = { ...values };
        if (multilingual?.enabled) {
            payload._translations = translations;
        }
        const onFinish = () => setSaving(false);
        if (mode === 'create') {
            router.post(`${prefix}/r/${dataType.slug}`, payload, { onFinish });
        } else {
            router.put(`${prefix}/r/${dataType.slug}/${String(record.id)}`, payload, { onFinish });
        }
    };

    const errorList = Object.entries(pageErrors).filter(([, msg]) => Boolean(msg));

    return (
        <>
            <Head title={`${mode === 'create' ? 'Add' : 'Edit'} ${dataType.display_name_singular} — GoPilot`} />

            <AdminLayout
                title={`${mode === 'create' ? 'Add' : 'Edit'} ${dataType.display_name_singular}`}
                actions={
                    <div className="flex items-center gap-2">
                        {multilingual?.enabled && multilingual.locales.length > 1 && (
                            <div className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white p-1 dark:border-white/[0.12] dark:bg-night-800">
                                {multilingual.locales.map((loc) => (
                                    <button
                                        key={loc}
                                        type="button"
                                        onClick={() => setActiveLocale(loc)}
                                        className={`cursor-pointer rounded-full px-2.5 py-1 font-mono text-[11px] font-bold uppercase transition ${
                                            activeLocale === loc
                                                ? 'bg-laravel text-white'
                                                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                        }`}
                                    >
                                        {loc}
                                    </button>
                                ))}
                            </div>
                        )}
                        <Link href={`${prefix}/r/${dataType.slug}`} className="btn-secondary py-2 text-xs">
                            Back to {dataType.display_name_plural}
                        </Link>
                    </div>
                }
            >
                {errorList.length > 0 && (
                    <div className="mb-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300">
                        <div className="font-bold">Please fix the following errors:</div>
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                            {errorList.map(([k, msg]) => (
                                <li key={k}>{msg}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {!isDefaultLocale && (
                    <div className="mb-5 flex items-center justify-between rounded-2xl border border-gopher/30 bg-gopher/10 px-4 py-3 text-xs font-semibold text-gopher">
                        <span>
                            Editing <strong className="uppercase">{activeLocale}</strong> translations. Empty fields fall
                            back to <strong className="uppercase">{defaultLocale}</strong>.
                        </span>
                        <button
                            type="button"
                            onClick={() => setActiveLocale(defaultLocale)}
                            className="cursor-pointer font-mono text-[11px] underline"
                        >
                            Return to {defaultLocale.toUpperCase()}
                        </button>
                    </div>
                )}

                <form onSubmit={submit} className="surface space-y-5 p-6">
                    <div className="grid gap-5 md:grid-cols-2">
                        {visibleRows.map((row) => (
                            <div
                                key={row.id}
                                className={
                                    [
                                        'text_area',
                                        'rich_text_box',
                                        'markdown_editor',
                                        'code_editor',
                                        'image',
                                        'multiple_images',
                                        'media_picker',
                                        'file',
                                    ].includes(row.type)
                                        ? 'md:col-span-2'
                                        : ''
                                }
                            >
                                <FormFieldRenderer
                                    prefix={prefix}
                                    slug={dataType.slug}
                                    row={row}
                                    value={getFieldValue(row.field)}
                                    onChange={(val) => setFieldValue(row.field, val)}
                                    relationOptions={relationOptions[row.field] || []}
                                    error={pageErrors[row.field]}
                                />
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-end border-t border-zinc-200/80 pt-5 dark:border-white/[0.08]">
                        <button type="submit" disabled={saving} className="btn-primary">
                            {saving
                                ? 'Saving...'
                                : mode === 'create'
                                  ? `Create ${dataType.display_name_singular}`
                                  : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </AdminLayout>
        </>
    );
}
