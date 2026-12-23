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
    row: DataRow;
    value: unknown;
    onChange: (val: unknown) => void;
    relationOptions?: RelationOption[];
}

function parseDetails(raw?: string | null): Record<string, unknown> {
    if (!raw) return {};
    try {
        return JSON.parse(raw) as Record<string, unknown>;
    } catch {
        return {};
    }
}

export default function FormFieldRenderer({
    prefix = '/admin',
    row,
    value,
    onChange,
    relationOptions = [],
}: FormFieldProps) {
    const details = parseDetails(row.details);
    const description = typeof details.description === 'string' ? details.description : '';
    const options = (details.options as Record<string, string>) || {};

    const renderInput = () => {
        switch (row.type) {
            case 'hidden':
                return <input type="hidden" value={String(value ?? details.default ?? '')} />;

            case 'text_area':
            case 'rich_text_box':
            case 'markdown_editor':
                return (
                    <textarea
                        rows={row.type === 'text_area' ? 4 : 7}
                        required={row.required}
                        value={String(value ?? '')}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field"
                    />
                );

            case 'code_editor':
                return (
                    <textarea
                        rows={6}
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

            case 'relationship':
                return (
                    <select
                        value={String(value ?? '')}
                        onChange={(e) => onChange(e.target.value)}
                        className="input-field"
                    >
                        <option value="">None</option>
                        {relationOptions.map((opt) => (
                            <option key={String(opt.id)} value={String(opt.id)}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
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
            {description && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{description}</p>}
        </div>
    );
}
