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

function parseList(val: unknown): string[] {
    if (Array.isArray(val)) return val.map(String).filter(Boolean);
    if (typeof val === 'string' && val.trim()) {
        try {
            const parsed = JSON.parse(val);
            if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
        } catch {
            return val.split(',').map((s) => s.trim()).filter(Boolean);
        }
    }
    return [];
}

function renderReadValue(row: DataRow, val: unknown) {
    if (val === null || val === undefined || val === '') {
        return <span className="text-zinc-400">—</span>;
    }

    switch (row.type) {
        case 'image':
        case 'media_picker': {
            const src = String(val);
            return (
                <div className="space-y-2">
                    <a href={src} target="_blank" rel="noreferrer" className="inline-block">
                        <img
                            src={src}
                            alt={row.display_name}
                            className="max-h-56 rounded-2xl border border-zinc-200 object-cover shadow-xs dark:border-white/10"
                        />
                    </a>
                    <div className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{src}</div>
                </div>
            );
        }

        case 'multiple_images': {
            const imgs = parseList(val);
            if (imgs.length === 0) return <span className="text-zinc-400">—</span>;
            return (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {imgs.map((src, i) => (
                        <a key={i} href={src} target="_blank" rel="noreferrer" className="overflow-hidden rounded-2xl border border-zinc-200 dark:border-white/10">
                            <img src={src} alt="" className="h-24 w-full object-cover" />
                        </a>
                    ))}
                </div>
            );
        }

        case 'file': {
            const href = String(val);
            return (
                <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="chip font-mono text-xs transition hover:border-laravel hover:text-laravel"
                >
                    <span>Download File</span>
                    <span>↗</span>
                </a>
            );
        }

        case 'checkbox': {
            const truthy = val === true || val === 1 || val === '1' || val === 'true';
            return (
                <span
                    className={`inline-flex rounded-full px-3 py-1 font-mono text-[11px] font-bold ${
                        truthy
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-zinc-200/80 text-zinc-600 dark:bg-white/10 dark:text-zinc-400'
                    }`}
                >
                    {truthy ? 'Enabled' : 'Disabled'}
                </span>
            );
        }

        case 'color': {
            const hex = String(val);
            return (
                <span className="inline-flex items-center gap-2.5">
                    <span
                        className="h-5 w-5 rounded-full border border-zinc-300 dark:border-white/20"
                        style={{ backgroundColor: hex }}
                    />
                    <span className="font-mono text-xs font-semibold">{hex}</span>
                </span>
            );
        }

        case 'rich_text_box':
            return (
                <div
                    className="prose-sm max-w-none leading-relaxed text-zinc-800 dark:text-zinc-200 [&_a]:text-laravel [&_a]:underline [&_h2]:mt-3 [&_h2]:text-base [&_h2]:font-bold [&_ol]:ml-5 [&_ol]:list-decimal [&_ul]:ml-5 [&_ul]:list-disc"
                    dangerouslySetInnerHTML={{ __html: String(val) }}
                />
            );

        case 'code_editor':
            return (
                <pre className="max-h-72 overflow-auto rounded-2xl border border-zinc-200/80 bg-zinc-950 p-4 font-mono text-xs text-zinc-100 dark:border-white/10 dark:bg-night-900">
                    {String(val)}
                </pre>
            );

        case 'multiple_checkbox':
        case 'select_multiple': {
            const items = parseList(val);
            return (
                <div className="flex flex-wrap gap-1.5">
                    {items.map((item) => (
                        <span key={item} className="chip font-mono text-[11px]">
                            {item}
                        </span>
                    ))}
                </div>
            );
        }

        case 'coordinates': {
            const raw = String(val);
            let lat = '';
            let lng = '';
            try {
                const parsed = JSON.parse(raw) as { lat?: string; lng?: string };
                lat = String(parsed.lat ?? '');
                lng = String(parsed.lng ?? '');
            } catch {
                // fallback
            }
            return (
                <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
                    <span>{lat && lng ? `${lat}, ${lng}` : raw}</span>
                    {lat && lng && (
                        <a
                            href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=14/${encodeURIComponent(lat)}/${encodeURIComponent(lng)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-gopher hover:underline"
                        >
                            Open Map ↗
                        </a>
                    )}
                </div>
            );
        }

        default:
            return <span className="break-words">{String(val)}</span>;
    }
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
                <div className="surface divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                    {readRows.map((row) => {
                        const val = row.type === 'relationship' ? record[`_rel_${row.field}`] : record[row.field];
                        return (
                            <div key={row.id} className="grid gap-2 px-6 py-4 sm:grid-cols-3">
                                <div className="input-label">{row.display_name}</div>
                                <div className="text-sm text-zinc-900 sm:col-span-2 dark:text-zinc-100">
                                    {renderReadValue(row, val)}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </AdminLayout>
        </>
    );
}
