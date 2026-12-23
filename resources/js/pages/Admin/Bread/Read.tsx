import { Head, Link } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface DataRow {
    id: number;
    field: string;
    type: string;
    display_name: string;
    read: boolean;
}

interface ReadProps {
    prefix: string;
    dataType: {
        slug: string;
        display_name_singular: string;
        display_name_plural: string;
    };
    dataRows: DataRow[];
    record: Record<string, unknown>;
    can: { edit: boolean; delete: boolean };
}

export default function BreadRead({ prefix, dataType, dataRows, record, can }: ReadProps) {
    const readRows = dataRows.filter((r) => r.read);

    return (
        <>
            <Head title={`View ${dataType.display_name_singular} — GoPilot`} />

            <AdminLayout
                title={`View ${dataType.display_name_singular} #${String(record.id ?? '')}`}
                actions={
                    <div className="flex items-center gap-2">
                        {can.edit && (
                            <Link
                                href={`${prefix}/r/${dataType.slug}/${String(record.id)}/edit`}
                                className="btn-primary py-2 text-xs"
                            >
                                Edit
                            </Link>
                        )}
                        <Link href={`${prefix}/r/${dataType.slug}`} className="btn-secondary py-2 text-xs">
                            Back to {dataType.display_name_plural}
                        </Link>
                    </div>
                }
            >
                <div className="surface divide-y divide-zinc-200/70 dark:divide-white/5">
                    {readRows.map((row) => {
                        const val = row.type === 'relationship' ? record[`_rel_${row.field}`] : record[row.field];
                        return (
                            <div key={row.id} className="grid gap-2 px-6 py-4 sm:grid-cols-3">
                                <div className="input-label">{row.display_name}</div>
                                <div className="text-sm text-zinc-900 sm:col-span-2 dark:text-zinc-100">
                                    {val === null || val === undefined || val === '' ? (
                                        <span className="text-zinc-400">—</span>
                                    ) : (
                                        String(val)
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </AdminLayout>
        </>
    );
}
