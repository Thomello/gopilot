import { useEffect, useRef, useState } from 'react';

import ImageUploadField from '../ImageUploadField';

interface DataRow {
    id: number;
    field: string;
    type: string;
    display_name: string;
    required: boolean;
    details?: string | null;
}

interface RelationOption {
    id: string | number;
    label: string;
}

interface FormFieldProps {
    prefix?: string;
    slug?: string;
    row: DataRow;
    value: unknown;
    onChange: (val: unknown) => void;
    relationOptions?: RelationOption[];
    error?: string;
}

function parseDetails(raw?: string | null): Record<string, unknown> {
    if (!raw) return {};
    try {
        return JSON.parse(raw) as Record<string, unknown>;
    } catch {
        return {};
    }
}

function parseStringArray(value: unknown): string[] {
    if (Array.isArray(value)) return value.map((v) => String(v)).filter(Boolean);
    if (typeof value === 'string' && value.trim()) {
        try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) return parsed.map((v) => String(v)).filter(Boolean);
        } catch {
            return value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
        }
    }
    return [];
}

function parseCoordinates(value: unknown): { lat: string; lng: string } {
    if (value && typeof value === 'object') {
        const obj = value as Record<string, unknown>;
        return { lat: String(obj.lat ?? ''), lng: String(obj.lng ?? '') };
    }
    if (typeof value === 'string' && value.trim()) {
        try {
            const parsed = JSON.parse(value) as Record<string, unknown>;
            if (parsed && typeof parsed === 'object') {
                return { lat: String(parsed.lat ?? ''), lng: String(parsed.lng ?? '') };
            }
        } catch {
            const parts = value.split(',').map((s) => s.trim());
            if (parts.length === 2) return { lat: parts[0], lng: parts[1] };
        }
    }
    return { lat: '', lng: '' };
}

function renderSimpleMarkdown(md: string): string {
    const escaped = md
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    return escaped
        .replace(/^### (.+)$/gm, '<h3 class="text-base font-bold mt-3 mb-1">$1</h3>')
        .replace(/^## (.+)$/gm, '<h2 class="text-lg font-extrabold mt-4 mb-1.5">$1</h2>')
        .replace(/^# (.+)$/gm, '<h1 class="text-xl font-extrabold mt-4 mb-2">$1</h1>')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code class="rounded bg-zinc-200/80 px-1.5 py-0.5 font-mono text-xs dark:bg-white/10">$1</code>')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer" class="text-laravel underline">$1</a>')
        .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
        .replace(/\n/g, '<br />');
}

function RichTextEditor({
    value,
    onChange,
}: {
    value: string;
    onChange: (html: string) => void;
}) {
    const editorRef = useRef<HTMLDivElement>(null);
    const [sourceMode, setSourceMode] = useState(false);

    useEffect(() => {
        if (!sourceMode && editorRef.current && editorRef.current.innerHTML !== value) {
            editorRef.current.innerHTML = value || '';
        }
    }, [value, sourceMode]);

    const exec = (cmd: string, arg?: string) => {
        editorRef.current?.focus();
        document.execCommand(cmd, false, arg);
        if (editorRef.current) {
            onChange(editorRef.current.innerHTML);
        }
    };

    const insertLink = () => {
        const url = window.prompt('Enter URL (https://...):', 'https://');
        if (url) exec('createLink', url);
    };

    const insertImage = () => {
        const url = window.prompt('Enter image URL (/storage/... or https://...):', '/storage/');
        if (url) exec('insertImage', url);
    };

    return (
        <div className="mt-1.5 overflow-hidden rounded-2xl border border-zinc-300 bg-white transition focus-within:border-laravel focus-within:ring-2 focus-within:ring-laravel/20 dark:border-white/[0.11] dark:bg-night-900">
            <div className="flex flex-wrap items-center justify-between gap-1 border-b border-zinc-200/80 bg-zinc-50/90 px-2.5 py-1.5 dark:border-white/[0.08] dark:bg-night-800">
                <div className="flex flex-wrap items-center gap-1">
                    {[
                        ['B', 'bold', undefined, 'font-extrabold'],
                        ['I', 'italic', undefined, 'italic'],
                        ['U', 'underline', undefined, 'underline'],
                        ['H2', 'formatBlock', '<h2>', 'font-mono text-[11px]'],
                        ['H3', 'formatBlock', '<h3>', 'font-mono text-[11px]'],
                        ['• List', 'insertUnorderedList', undefined, 'text-[11px]'],
                        ['1. List', 'insertOrderedList', undefined, 'text-[11px]'],
                        ['Quote', 'formatBlock', '<blockquote>', 'text-[11px]'],
                    ].map(([label, cmd, arg, extraCls]) => (
                        <button
                            key={String(label)}
                            type="button"
                            disabled={sourceMode}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                exec(String(cmd), arg as string | undefined);
                            }}
                            className={`cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-200/70 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/10 ${extraCls}`}
                        >
                            {label}
                        </button>
                    ))}
                    <button
                        type="button"
                        disabled={sourceMode}
                        onMouseDown={(e) => {
                            e.preventDefault();
                            insertLink();
                        }}
                        className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-200/70 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/10"
                    >
                        Link
                    </button>
                    <button
                        type="button"
                        disabled={sourceMode}
                        onMouseDown={(e) => {
                            e.preventDefault();
                            insertImage();
                        }}
                        className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-200/70 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/10"
                    >
                        Image
                    </button>
                    <button
                        type="button"
                        disabled={sourceMode}
                        onMouseDown={(e) => {
                            e.preventDefault();
                            exec('removeFormat');
                        }}
                        className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-zinc-500 hover:bg-zinc-200/70 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-white/10"
                    >
                        Clear
                    </button>
                </div>

                <button
                    type="button"
                    onClick={() => setSourceMode((s) => !s)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                        sourceMode
                            ? 'bg-laravel text-white'
                            : 'text-zinc-500 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-white/10'
                    }`}
                >
                    {sourceMode ? 'Visual' : '</> HTML'}
                </button>
            </div>

            {sourceMode ? (
                <textarea
                    rows={8}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="block w-full bg-transparent p-4 font-mono text-xs text-zinc-900 focus:outline-none dark:text-zinc-100"
                />
            ) : (
                <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={(e) => onChange((e.currentTarget as HTMLDivElement).innerHTML)}
                    className="min-h-[180px] p-4 text-sm leading-relaxed text-zinc-900 focus:outline-none dark:text-zinc-100 [&_a]:text-laravel [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-laravel [&_blockquote]:pl-3 [&_blockquote]:italic [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-extrabold [&_h3]:mt-2 [&_h3]:text-base [&_h3]:font-bold [&_ol]:ml-5 [&_ol]:list-decimal [&_ul]:ml-5 [&_ul]:list-disc"
                />
            )}
        </div>
    );
}

function MarkdownEditor({
    value,
    onChange,
    required,
}: {
    value: string;
    onChange: (md: string) => void;
    required: boolean;
}) {
    const [tab, setTab] = useState<'write' | 'split' | 'preview'>('write');

    const wrap = (before: string, after = '') => {
        onChange(`${value}${value && !value.endsWith('\n') ? '\n' : ''}${before}${after}`);
    };

    return (
        <div className="mt-1.5 overflow-hidden rounded-2xl border border-zinc-300 bg-white transition focus-within:border-laravel focus-within:ring-2 focus-within:ring-laravel/20 dark:border-white/[0.11] dark:bg-night-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 bg-zinc-50/90 px-3 py-1.5 dark:border-white/[0.08] dark:bg-night-800">
                <div className="flex items-center gap-1">
                    {[
                        ['Write', 'write'],
                        ['Split', 'split'],
                        ['Preview', 'preview'],
                    ].map(([label, id]) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => setTab(id as 'write' | 'split' | 'preview')}
                            className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                                tab === id
                                    ? 'bg-laravel text-white'
                                    : 'text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-white/10'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-1">
                    <button type="button" onClick={() => wrap('## Heading')} className="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-white/10">H2</button>
                    <button type="button" onClick={() => wrap('**bold**')} className="cursor-pointer rounded px-2 py-0.5 text-[11px] font-bold text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-white/10">B</button>
                    <button type="button" onClick={() => wrap('- list item')} className="cursor-pointer rounded px-2 py-0.5 text-[11px] text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-white/10">List</button>
                    <button type="button" onClick={() => wrap('[link text](https://)')} className="cursor-pointer rounded px-2 py-0.5 text-[11px] text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-white/10">Link</button>
                </div>
            </div>

            <div className={tab === 'split' ? 'grid divide-y md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-white/[0.08]' : ''}>
                {tab !== 'preview' && (
                    <textarea
                        rows={8}
                        required={required}
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        placeholder="Write Markdown..."
                        className="block w-full bg-transparent p-4 font-mono text-xs leading-relaxed text-zinc-900 focus:outline-none dark:text-zinc-100"
                    />
                )}
                {tab !== 'write' && (
                    <div
                        className="min-h-[180px] p-4 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200"
                        dangerouslySetInnerHTML={{
                            __html: value.trim()
                                ? renderSimpleMarkdown(value)
                                : '<span class="text-zinc-400">Nothing to preview yet.</span>',
                        }}
                    />
                )}
            </div>
        </div>
    );
}

export default function FormFieldRenderer({
    prefix = '/admin',
    slug = '',
    row,
    value,
    onChange,
    relationOptions = [],
    error,
}: FormFieldProps) {
    const details = parseDetails(row.details);
    const description = typeof details.description === 'string' ? details.description : '';
    const options = (details.options as Record<string, string>) || {};

    const renderInput = () => {
        switch (row.type) {
            case 'hidden':
                return <input type="hidden" value={String(value ?? details.default ?? '')} />;

            case 'text_area':
                return (
                    <textarea
                        rows={4}
                        required={row.required}
                        value={String(value ?? '')}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field"
                    />
                );

            case 'rich_text_box':
                return <RichTextEditor value={String(value ?? '')} onChange={(html) => onChange(html)} />;

            case 'markdown_editor':
                return (
                    <MarkdownEditor
                        value={String(value ?? '')}
                        onChange={(md) => onChange(md)}
                        required={row.required}
                    />
                );

            case 'code_editor':
                return (
                    <textarea
                        rows={7}
                        required={row.required}
                        value={String(value ?? '')}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field font-mono text-xs"
                    />
                );

            case 'number':
                return (
                    <input
                        type="number"
                        step="any"
                        required={row.required}
                        value={value === null || value === undefined ? '' : String(value)}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field font-mono"
                    />
                );

            case 'password':
                return (
                    <input
                        type="password"
                        value={String(value ?? '')}
                        onChange={(e) => onChange(e.target.value)}
                        placeholder="Leave blank to keep current password"
                        className="input-field"
                    />
                );

            case 'checkbox': {
                const checked = value === true || value === 1 || value === '1' || value === 'true';
                return (
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-3">
                        <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => onChange(e.target.checked)}
                            className="h-4 w-4 rounded border-zinc-300 text-laravel focus:ring-laravel"
                        />
                        <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                            {checked ? String(details.on || 'Enabled') : String(details.off || 'Disabled')}
                        </span>
                    </label>
                );
            }

            case 'multiple_checkbox': {
                const selected = parseStringArray(value);
                const toggle = (k: string) => {
                    const next = selected.includes(k)
                        ? selected.filter((x) => x !== k)
                        : [...selected, k];
                    onChange(next);
                };
                return (
                    <div className="mt-2 flex flex-wrap gap-2.5">
                        {Object.entries(options).map(([k, lbl]) => (
                            <label key={k} className="chip cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={selected.includes(k)}
                                    onChange={() => toggle(k)}
                                    className="rounded text-laravel"
                                />
                                <span>{lbl}</span>
                            </label>
                        ))}
                    </div>
                );
            }

            case 'select_multiple': {
                const selected = parseStringArray(value);
                const toggle = (k: string) => {
                    const next = selected.includes(k)
                        ? selected.filter((x) => x !== k)
                        : [...selected, k];
                    onChange(next);
                };
                return (
                    <div className="mt-2 flex flex-wrap gap-2">
                        {Object.entries(options).map(([k, lbl]) => {
                            const active = selected.includes(k);
                            return (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => toggle(k)}
                                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition ${
                                        active
                                            ? 'border-laravel bg-laravel text-white'
                                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 dark:border-white/10 dark:bg-night-700 dark:text-zinc-300'
                                    }`}
                                >
                                    {active ? '✓ ' : '+ '}
                                    {lbl}
                                </button>
                            );
                        })}
                    </div>
                );
            }

            case 'select_dropdown':
                return (
                    <select
                        required={row.required}
                        value={String(value ?? details.default ?? '')}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field"
                    >
                        <option value="">Select {row.display_name}...</option>
                        {Object.entries(options).map(([k, lbl]) => (
                            <option key={k} value={k}>
                                {lbl}
                            </option>
                        ))}
                    </select>
                );

            case 'radio_btn':
                return (
                    <div className="mt-2 flex flex-wrap gap-3">
                        {Object.entries(options).map(([k, lbl]) => (
                            <label key={k} className="chip cursor-pointer">
                                <input
                                    type="radio"
                                    name={row.field}
                                    value={k}
                                    checked={String(value ?? details.default ?? '') === k}
                                    onChange={() => onChange(k)}
                                    className="text-laravel"
                                />
                                <span>{lbl}</span>
                            </label>
                        ))}
                    </div>
                );

            case 'date':
                return (
                    <input
                        type="date"
                        required={row.required}
                        value={String(value ?? '').slice(0, 10)}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field font-mono"
                    />
                );

            case 'time':
                return (
                    <input
                        type="time"
                        required={row.required}
                        value={String(value ?? '')}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field font-mono"
                    />
                );

            case 'timestamp':
                return (
                    <input
                        type="datetime-local"
                        required={row.required}
                        value={String(value ?? '').replace(' ', 'T').slice(0, 16)}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field font-mono"
                    />
                );

            case 'color':
                return (
                    <div className="mt-1.5 flex items-center gap-3">
                        <input
                            type="color"
                            value={String(value || '#E84E31')}
                            onChange={(e) => onChange(e.target.value)}
                            className="h-10 w-14 cursor-pointer rounded-xl border border-zinc-300 bg-transparent p-1 dark:border-white/15"
                        />
                        <input
                            type="text"
                            value={String(value ?? '')}
                            onChange={(e) => onChange(e.target.value)}
                            className="input-field mt-0 max-w-44 font-mono"
                        />
                    </div>
                );

            case 'image':
            case 'media_picker':
            case 'file':
                return (
                    <div className="mt-1.5">
                        <ImageUploadField
                            prefix={prefix}
                            value={String(value ?? '')}
                            onChange={(url) => onChange(url)}
                            folder="bread"
                            mode={row.type === 'file' ? 'file' : 'image'}
                            accept={row.type === 'file' ? '*/*' : 'image/*'}
                        />
                    </div>
                );

            case 'multiple_images': {
                const imgs = parseStringArray(value);
                return (
                    <div className="mt-1.5 space-y-3">
                        {imgs.length > 0 && (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                {imgs.map((src, idx) => (
                                    <div
                                        key={`${src}-${idx}`}
                                        className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-night-900"
                                    >
                                        <img src={src} alt="" className="h-24 w-full object-cover" />
                                        <button
                                            type="button"
                                            onClick={() => onChange(imgs.filter((_, i) => i !== idx))}
                                            className="absolute top-1.5 right-1.5 cursor-pointer rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100 hover:bg-rose-600"
                                        >
                                            ×
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <ImageUploadField
                            prefix={prefix}
                            value=""
                            onChange={(url) => {
                                if (url) onChange([...imgs, url]);
                            }}
                            folder="bread"
                            mode="image"
                            accept="image/*"
                            placeholder="Upload or pick an image to append to gallery..."
                        />
                    </div>
                );
            }

            case 'coordinates': {
                const coords = parseCoordinates(value);
                const updateCoords = (next: { lat: string; lng: string }) => {
                    onChange(JSON.stringify(next));
                };
                return (
                    <div className="mt-1.5 space-y-2">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <input
                                type="text"
                                value={coords.lat}
                                onChange={(e) => updateCoords({ ...coords, lat: e.target.value })}
                                placeholder="Latitude (e.g. -29.3151)"
                                className="input-field mt-0 font-mono text-xs"
                            />
                            <input
                                type="text"
                                value={coords.lng}
                                onChange={(e) => updateCoords({ ...coords, lng: e.target.value })}
                                placeholder="Longitude (e.g. 27.4869)"
                                className="input-field mt-0 font-mono text-xs"
                            />
                        </div>
                        {coords.lat && coords.lng && (
                            <a
                                href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(coords.lat)}&mlon=${encodeURIComponent(coords.lng)}#map=14/${encodeURIComponent(coords.lat)}/${encodeURIComponent(coords.lng)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-gopher hover:underline"
                            >
                                Preview on OpenStreetMap ↗
                            </a>
                        )}
                    </div>
                );
            }

            case 'relationship':
                return (
                    <SearchableRelationSelect
                        prefix={prefix}
                        slug={slug}
                        field={row.field}
                        value={String(value ?? '')}
                        initialOptions={relationOptions}
                        onChange={(v) => onChange(v)}
                    />
                );

            default:
                return (
                    <input
                        type="text"
                        required={row.required}
                        value={String(value ?? '')}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field"
                    />
                );
        }
    };

    if (row.type === 'hidden') {
        return renderInput();
    }

    return (
        <div>
            <label className="input-label">
                {row.display_name}
                {row.required && <span className="ml-1 text-laravel">*</span>}
            </label>
            {renderInput()}
            {error && <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
            {description && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{description}</p>}
        </div>
    );
}

function SearchableRelationSelect({
    prefix,
    slug,
    field,
    value,
    initialOptions,
    onChange,
}: {
    prefix: string;
    slug: string;
    field: string;
    value: string;
    initialOptions: RelationOption[];
    onChange: (val: string) => void;
}) {
    const [search, setSearch] = useState('');
    const [options, setOptions] = useState<RelationOption[]>(initialOptions);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        setOptions(initialOptions);
    }, [initialOptions]);

    useEffect(() => {
        if (!slug || !search.trim()) {
            setOptions(initialOptions);
            return;
        }
        const timer = setTimeout(() => {
            setLoading(true);
            fetch(`${prefix}/r/${slug}/relation?type=${encodeURIComponent(field)}&search=${encodeURIComponent(search.trim())}`)
                .then((res) => (res.ok ? res.json() : { results: initialOptions }))
                .then((data: { results?: RelationOption[] }) => {
                    if (Array.isArray(data.results)) setOptions(data.results);
                })
                .catch(() => {})
                .finally(() => setLoading(false));
        }, 200);
        return () => clearTimeout(timer);
    }, [search, slug, prefix, field, initialOptions]);

    const filtered = search.trim()
        ? options.filter((o) => o.label.toLowerCase().includes(search.trim().toLowerCase()) || String(o.id) === value)
        : options;

    return (
        <div className="mt-1.5 space-y-1.5">
            {initialOptions.length > 8 && (
                <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={loading ? 'Searching...' : 'Filter related options...'}
                    className="input-field mt-0 py-1.5 text-xs"
                />
            )}
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="input-field mt-0"
            >
                <option value="">None</option>
                {filtered.map((opt) => (
                    <option key={String(opt.id)} value={String(opt.id)}>
                        {opt.label}
                    </option>
                ))}
            </select>
        </div>
    );
}
