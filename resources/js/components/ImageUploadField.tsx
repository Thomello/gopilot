import { useState, type DragEvent } from 'react';

import MediaManager, { type MediaItem } from './MediaManager';

interface ImageUploadFieldProps {
    prefix: string;
    value: string;
    onChange: (nextURL: string) => void;
    folder?: string;
    accept?: string;
    placeholder?: string;
    mode?: 'image' | 'file';
    onClear?: () => void;
}

function getXSRFToken(): string {
    if (typeof document === 'undefined') return '';
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export default function ImageUploadField({
    prefix,
    value,
    onChange,
    folder = 'uploads',
    accept = 'image/*',
    placeholder = '/storage/uploads/image.png or drop a file here',
    mode = 'image',
    onClear,
}: ImageUploadFieldProps) {
    const [uploading, setUploading] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [error, setError] = useState('');
    const [showPicker, setShowPicker] = useState(false);

    const uploadFile = async (file: File) => {
        setUploading(true);
        setError('');
        const token = getXSRFToken();
        try {
            const fd = new FormData();
            fd.append('upload_path', folder);
            fd.append('file', file);
            const res = await fetch(`${prefix}/media/upload`, {
                method: 'POST',
                headers: token ? { 'X-XSRF-TOKEN': token } : undefined,
                body: fd,
            });
            if (!res.ok) {
                let msg = `Upload failed (${res.status}).`;
                try {
                    const errBody = (await res.json()) as { error?: string };
                    if (errBody.error) msg = errBody.error;
                } catch {
                    // ignore parse failure
                }
                setError(msg);
                return;
            }
            const data = (await res.json()) as { file?: MediaItem };
            if (data.file?.path) {
                onChange(data.file.path);
            }
        } catch {
            setError('Network error during file upload.');
        } finally {
            setUploading(false);
        }
    };

    const handleDrop = (e: DragEvent) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void uploadFile(f);
    };

    const handlePicked = (items: MediaItem[]) => {
        if (items[0]?.path) {
            onChange(items[0].path);
        }
        setShowPicker(false);
    };

    const isImagePreview =
        mode === 'image' && Boolean(value) && (value.startsWith('/') || value.startsWith('http'));

    return (
        <div className="space-y-3">
            {/* Drag & Drop Upload Box + Preview */}
            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-dashed p-4 transition ${
                    dragging
                        ? 'border-laravel bg-laravel/10'
                        : 'border-zinc-200 bg-zinc-50/70 dark:border-white/[0.12] dark:bg-night-900/80'
                }`}
            >
                <div className="flex items-center gap-3.5 min-w-0">
                    {isImagePreview ? (
                        <img
                            src={value}
                            alt="Preview"
                            className="h-14 w-14 shrink-0 rounded-xl border border-zinc-200 bg-white object-cover dark:border-white/10 dark:bg-night-800"
                        />
                    ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white font-mono text-[10px] font-bold uppercase text-zinc-400 dark:border-white/10 dark:bg-night-800">
                            {mode === 'image' ? 'IMG' : 'FILE'}
                        </div>
                    )}

                    <div className="min-w-0">
                        <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                            {uploading
                                ? 'Uploading file...'
                                : value
                                  ? 'File uploaded — drop a new file to replace'
                                  : 'Drag & drop a file here, or click Upload'}
                        </div>
                        {value ? (
                            <div className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">{value}</div>
                        ) : (
                            <div className="mt-0.5 text-[11px] text-zinc-400">
                                Saves directly to GoPilot Media Library (<code className="font-mono">/{folder}</code>)
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <label className="btn-primary py-1.5 text-xs">
                        {uploading ? 'Uploading...' : 'Upload File'}
                        <input
                            type="file"
                            accept={accept}
                            className="hidden"
                            onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void uploadFile(f);
                                e.target.value = '';
                            }}
                        />
                    </label>
                    <button
                        type="button"
                        onClick={() => setShowPicker(true)}
                        className="btn-secondary py-1.5 text-xs"
                    >
                        Media Library
                    </button>
                    {value && (
                        <button
                            type="button"
                            onClick={() => {
                                onChange('');
                                onClear?.();
                            }}
                            className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                        >
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* Direct URL Input (optional manual paste) */}
            <input
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="input-field mt-0 py-2 font-mono text-xs"
            />

            {error && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>
            )}

            {/* Media Library Modal */}
            {showPicker && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                    <div className="surface max-h-[90vh] w-full max-w-5xl overflow-y-auto p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Pick from Media Library
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowPicker(false)}
                                className="btn-secondary py-1.5 text-xs"
                            >
                                Close
                            </button>
                        </div>
                        <MediaManager prefix={prefix} selectionMode="single" onSelect={handlePicked} />
                    </div>
                </div>
            )}
        </div>
    );
}
