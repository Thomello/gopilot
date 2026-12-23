import { useCallback, useEffect, useState } from 'react';

export interface MediaItem {
    name: string;
    type: string;
    path: string;
    relative_path: string;
    size: number;
    last_modified: number;
}

interface MediaManagerProps {
    prefix: string;
    selectionMode?: 'none' | 'single' | 'multiple';
    onSelect?: (items: MediaItem[]) => void;
}

export default function MediaManager({ prefix, selectionMode = 'none', onSelect }: MediaManagerProps) {
    const [folder, setFolder] = useState('');
    const [files, setFiles] = useState<MediaItem[]>([]);
    const [selected, setSelected] = useState<MediaItem | null>(null);
    const [loading, setLoading] = useState(false);

    const loadFiles = useCallback(
        async (targetFolder: string) => {
            setLoading(true);
            try {
                const res = await fetch(`${prefix}/media/files`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ folder: targetFolder }),
                });
                const data = (await res.json()) as { files?: MediaItem[] };
                setFiles(data.files || []);
                setSelected(null);
            } finally {
                setLoading(false);
            }
        },
        [prefix],
    );

    useEffect(() => {
        void loadFiles(folder);
    }, [folder, loadFiles]);

    const handleUpload = async (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        for (const f of Array.from(fileList)) {
            const fd = new FormData();
            fd.append('upload_path', folder);
            fd.append('file', f);
            await fetch(`${prefix}/media/upload`, { method: 'POST', body: fd });
        }
        await loadFiles(folder);
    };

    const createFolder = async () => {
        const name = prompt('New folder name:');
        if (!name?.trim()) return;
        await fetch(`${prefix}/media/new_folder`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folder, name: name.trim() }),
        });
        await loadFiles(folder);
    };

    const renameSelected = async () => {
        if (!selected) return;
        const newName = prompt('Rename to:', selected.name);
        if (!newName?.trim() || newName === selected.name) return;
        await fetch(`${prefix}/media/rename`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ file: selected.relative_path, new_name: newName.trim() }),
        });
        await loadFiles(folder);
    };

    const deleteSelected = async () => {
        if (!selected) return;
        if (!confirm(`Delete "${selected.name}"?`)) return;
        await fetch(`${prefix}/media/delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ files: [selected.relative_path] }),
        });
        await loadFiles(folder);
    };

    const crumbs = folder ? folder.split('/').filter(Boolean) : [];

    return (
        <div className="surface overflow-hidden">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                    <label className="btn-primary py-2 text-xs">
                        Upload
                        <input
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => void handleUpload(e.target.files)}
                        />
                    </label>
                    <button type="button" onClick={() => void createFolder()} className="btn-secondary py-2 text-xs">
                        + Add Folder
                    </button>
                    <button type="button" onClick={() => void loadFiles(folder)} className="btn-ghost py-2 text-xs">
                        Refresh
                    </button>
                </div>

                {selected && (
                    <div className="flex items-center gap-2">
                        {selectionMode !== 'none' && selected.type !== 'folder' && onSelect && (
                            <button
                                type="button"
                                onClick={() => onSelect([selected])}
                                className="btn-primary py-1.5 text-xs"
                            >
                                Select File
                            </button>
                        )}
                        <button type="button" onClick={() => void renameSelected()} className="btn-secondary py-1.5 text-xs">
                            Rename
                        </button>
                        <button
                            type="button"
                            onClick={() => void deleteSelected()}
                            className="cursor-pointer rounded-full bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400"
                        >
                            Delete
                        </button>
                    </div>
                )}
            </div>

            {/* Breadcrumbs */}
            <div className="flex items-center gap-1.5 border-b border-zinc-200/80 bg-zinc-50/80 px-6 py-2.5 font-mono text-xs dark:border-white/10 dark:bg-white/[0.02]">
                <button type="button" onClick={() => setFolder('')} className="cursor-pointer font-bold text-laravel hover:underline">
                    Media Library
                </button>
                {crumbs.map((seg, i) => {
                    const target = crumbs.slice(0, i + 1).join('/');
                    return (
                        <span key={target} className="inline-flex items-center gap-1.5">
                            <span className="text-zinc-400">/</span>
                            <button
                                type="button"
                                onClick={() => setFolder(target)}
                                className="cursor-pointer font-semibold text-zinc-700 hover:text-laravel dark:text-zinc-300"
                            >
                                {seg}
                            </button>
                        </span>
                    );
                })}
            </div>

            {/* Grid + Inspector */}
            <div className="grid lg:grid-cols-4">
                <div className="p-6 lg:col-span-3">
                    {loading ? (
                        <div className="py-16 text-center text-xs text-zinc-500">Loading files...</div>
                    ) : files.length === 0 ? (
                        <div className="py-16 text-center text-xs text-zinc-500">
                            No files in this folder yet. Click <strong>Upload</strong> or <strong>+ Add Folder</strong>.
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                            {files.map((item) => {
                                const isSelected = selected?.relative_path === item.relative_path;
                                const isImage = item.type.startsWith('image/');
                                return (
                                    <button
                                        key={item.relative_path}
                                        type="button"
                                        onClick={() => setSelected(item)}
                                        onDoubleClick={() => {
                                            if (item.type === 'folder') {
                                                setFolder(item.relative_path);
                                            }
                                        }}
                                        className={`flex cursor-pointer flex-col items-center rounded-2xl border p-3 text-center transition ${
                                            isSelected
                                                ? 'border-laravel bg-laravel/5 ring-2 ring-laravel/20'
                                                : 'border-zinc-200/80 hover:border-zinc-400 dark:border-white/10 dark:hover:border-white/30'
                                        }`}
                                    >
                                        <div className="flex h-20 w-full items-center justify-center overflow-hidden rounded-xl bg-zinc-100 dark:bg-night-700">
                                            {isImage ? (
                                                <img src={item.path} alt={item.name} className="h-full w-full object-cover" />
                                            ) : item.type === 'folder' ? (
                                                <span className="font-mono text-xs font-bold uppercase text-gopher">DIR</span>
                                            ) : (
                                                <span className="font-mono text-[10px] font-bold uppercase text-zinc-500">
                                                    FILE
                                                </span>
                                            )}
                                        </div>
                                        <span className="mt-2 w-full truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                            {item.name}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Right File Inspector */}
                <div className="border-t border-zinc-200/80 p-6 lg:border-t-0 lg:border-l dark:border-white/10">
                    {selected ? (
                        <div className="space-y-3 text-xs">
                            <div className="font-extrabold text-zinc-900 dark:text-white">{selected.name}</div>
                            <div className="space-y-1.5 font-mono text-[11px] text-zinc-500">
                                <div>Type: {selected.type}</div>
                                {selected.type !== 'folder' && <div>Size: {(selected.size / 1024).toFixed(1)} KB</div>}
                                <div className="break-all">URL: {selected.path}</div>
                            </div>
                        </div>
                    ) : (
                        <div className="text-xs text-zinc-400">Select a file or double-click a folder to inspect.</div>
                    )}
                </div>
            </div>
        </div>
    );
}
