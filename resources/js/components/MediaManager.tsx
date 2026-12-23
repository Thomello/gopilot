import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';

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

function getXSRFToken(): string {
    if (typeof document === 'undefined') return '';
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

function jsonHeaders(): HeadersInit {
    const token = getXSRFToken();
    return {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { 'X-XSRF-TOKEN': token } : {}),
    };
}

function formatBytes(bytes: number): string {
    if (bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export default function MediaManager({ prefix, selectionMode = 'none', onSelect }: MediaManagerProps) {
    const [folder, setFolder] = useState('');
    const [files, setFiles] = useState<MediaItem[]>([]);
    const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [filterText, setFilterText] = useState('');
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [dragging, setDragging] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [copied, setCopied] = useState(false);

    // Inline rename state
    const [renameValue, setRenameValue] = useState('');

    // Modals
    const [showFolderModal, setShowFolderModal] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');

    const [showMoveModal, setShowMoveModal] = useState(false);
    const [allFolders, setAllFolders] = useState<string[]>(['']);
    const [moveDest, setMoveDest] = useState('');

    const [showDeleteModal, setShowDeleteModal] = useState(false);

    const [showCropModal, setShowCropModal] = useState(false);
    const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
    const [copiedUrl, setCopiedUrl] = useState(false);
    const [cropX, setCropX] = useState(0);
    const [cropY, setCropY] = useState(0);
    const [cropW, setCropW] = useState(300);
    const [cropH, setCropH] = useState(300);
    const [cropCopy, setCropCopy] = useState(true);

    const selectedItems = files.filter((f) => selectedPaths.includes(f.relative_path));
    const singleSelected = selectedItems.length === 1 ? selectedItems[0] : null;

    useEffect(() => {
        setRenameValue(singleSelected?.name || '');
    }, [singleSelected?.relative_path, singleSelected?.name]);

    const loadFiles = useCallback(
        async (targetFolder: string) => {
            setLoading(true);
            setErrorMsg('');
            try {
                const res = await fetch(`${prefix}/media/files`, {
                    method: 'POST',
                    headers: jsonHeaders(),
                    body: JSON.stringify({ folder: targetFolder }),
                });
                if (!res.ok) {
                    setErrorMsg(`Failed to load media (${res.status}).`);
                    return;
                }
                const data = (await res.json()) as { files?: MediaItem[] };
                setFiles(data.files || []);
                setSelectedPaths([]);
            } catch {
                setErrorMsg('Network error loading media library.');
            } finally {
                setLoading(false);
            }
        },
        [prefix],
    );

    useEffect(() => {
        void loadFiles(folder);
    }, [folder, loadFiles]);

    const uploadFiles = async (fileList: FileList | File[]) => {
        const arr = Array.from(fileList);
        if (arr.length === 0) return;
        setUploading(true);
        setErrorMsg('');
        const token = getXSRFToken();
        try {
            for (const f of arr) {
                const fd = new FormData();
                fd.append('upload_path', folder);
                fd.append('file', f);
                const res = await fetch(`${prefix}/media/upload`, {
                    method: 'POST',
                    headers: token ? { 'X-XSRF-TOKEN': token } : undefined,
                    body: fd,
                });
                if (!res.ok) {
                    setErrorMsg(`Upload failed for "${f.name}" (check allowed file types).`);
                }
            }
            await loadFiles(folder);
        } finally {
            setUploading(false);
        }
    };

    const handleDrop = (e: DragEvent) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files?.length) {
            void uploadFiles(e.dataTransfer.files);
        }
    };

    const handleSelectClick = (item: MediaItem, e: React.MouseEvent) => {
        if (e.ctrlKey || e.metaKey) {
            setSelectedPaths((prev) =>
                prev.includes(item.relative_path)
                    ? prev.filter((p) => p !== item.relative_path)
                    : [...prev, item.relative_path],
            );
        } else {
            setSelectedPaths([item.relative_path]);
        }
    };

    const createFolder = async (e: FormEvent) => {
        e.preventDefault();
        if (!newFolderName.trim()) return;
        await fetch(`${prefix}/media/new_folder`, {
            method: 'POST',
            headers: jsonHeaders(),
            body: JSON.stringify({ folder, name: newFolderName.trim() }),
        });
        setNewFolderName('');
        setShowFolderModal(false);
        await loadFiles(folder);
    };

    const openMoveModal = async () => {
        const res = await fetch(`${prefix}/media/folders`, {
            method: 'POST',
            headers: jsonHeaders(),
            body: JSON.stringify({}),
        });
        if (res.ok) {
            const data = (await res.json()) as { folders?: string[] };
            setAllFolders(data.folders || ['']);
        }
        setMoveDest('');
        setShowMoveModal(true);
    };

    const confirmMove = async (e: FormEvent) => {
        e.preventDefault();
        await fetch(`${prefix}/media/move`, {
            method: 'POST',
            headers: jsonHeaders(),
            body: JSON.stringify({ files: selectedPaths, destination: moveDest }),
        });
        setShowMoveModal(false);
        await loadFiles(folder);
    };

    const confirmRename = async (e: FormEvent) => {
        e.preventDefault();
        if (!singleSelected || !renameValue.trim() || renameValue.trim() === singleSelected.name) return;
        await fetch(`${prefix}/media/rename`, {
            method: 'POST',
            headers: jsonHeaders(),
            body: JSON.stringify({ file: singleSelected.relative_path, new_name: renameValue.trim() }),
        });
        await loadFiles(folder);
    };

    const confirmDelete = async () => {
        await fetch(`${prefix}/media/delete`, {
            method: 'POST',
            headers: jsonHeaders(),
            body: JSON.stringify({ files: selectedPaths }),
        });
        setShowDeleteModal(false);
        await loadFiles(folder);
    };

    const confirmCrop = async (e: FormEvent) => {
        e.preventDefault();
        if (!singleSelected) return;
        await fetch(`${prefix}/media/crop`, {
            method: 'POST',
            headers: jsonHeaders(),
            body: JSON.stringify({
                image: singleSelected.relative_path,
                x: Number(cropX),
                y: Number(cropY),
                width: Number(cropW),
                height: Number(cropH),
                create_copy: cropCopy,
            }),
        });
        setShowCropModal(false);
        await loadFiles(folder);
    };

    const copyPublicUrl = (url: string) => {
        void navigator.clipboard?.writeText(window.location.origin + url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    const visibleFiles = files.filter((f) =>
        filterText.trim() ? f.name.toLowerCase().includes(filterText.trim().toLowerCase()) : true,
    );
    const crumbs = folder ? folder.split('/').filter(Boolean) : [];
    const canCrop = singleSelected !== null && singleSelected.type.startsWith('image/');

    return (
        <div
            onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`surface overflow-hidden transition ${dragging ? 'ring-2 ring-laravel' : ''}`}
        >
            {/* Voyager-style Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-5 py-3.5 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                    <label className="btn-primary py-2 text-xs">
                        {uploading ? 'Uploading...' : 'Upload'}
                        <input
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => e.target.files && void uploadFiles(e.target.files)}
                        />
                    </label>
                    <button
                        type="button"
                        onClick={() => setShowFolderModal(true)}
                        className="btn-secondary py-2 text-xs"
                    >
                        + Add Folder
                    </button>
                    <button
                        type="button"
                        onClick={() => void loadFiles(folder)}
                        className="btn-ghost py-2 text-xs"
                    >
                        Refresh
                    </button>

                    <div className="mx-1 hidden h-5 w-px bg-zinc-200 sm:block dark:bg-white/10" />

                    <button
                        type="button"
                        disabled={selectedPaths.length === 0}
                        onClick={() => void openMoveModal()}
                        className="btn-secondary py-1.5 text-xs disabled:opacity-40"
                    >
                        Move
                    </button>
                    <button
                        type="button"
                        disabled={!canCrop}
                        onClick={() => setShowCropModal(true)}
                        className="btn-secondary py-1.5 text-xs disabled:opacity-40"
                    >
                        Crop
                    </button>
                    <button
                        type="button"
                        disabled={selectedPaths.length === 0}
                        onClick={() => setShowDeleteModal(true)}
                        className="cursor-pointer rounded-full bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-400"
                    >
                        Delete {selectedPaths.length > 0 ? `(${selectedPaths.length})` : ''}
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    {selectionMode !== 'none' && selectedItems.length > 0 && onSelect && (
                        <button
                            type="button"
                            onClick={() => onSelect(selectedItems.filter((f) => f.type !== 'folder'))}
                            className="btn-primary py-1.5 text-xs"
                        >
                            Insert Selected ({selectedItems.length})
                        </button>
                    )}
                    <input
                        type="search"
                        value={filterText}
                        onChange={(e) => setFilterText(e.target.value)}
                        placeholder="Filter files..."
                        className="input-field mt-0 w-40 py-1.5 text-xs"
                    />
                    <div className="inline-flex rounded-full border border-zinc-200 p-0.5 dark:border-white/10">
                        <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                viewMode === 'grid' ? 'bg-laravel text-white' : 'text-zinc-500'
                            }`}
                        >
                            Grid
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                viewMode === 'list' ? 'bg-laravel text-white' : 'text-zinc-500'
                            }`}
                        >
                            List
                        </button>
                    </div>
                </div>
            </div>

            {errorMsg && (
                <div className="border-b border-rose-500/20 bg-rose-500/10 px-6 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {errorMsg}
                </div>
            )}

            {/* Breadcrumbs */}
            <div className="flex items-center justify-between border-b border-zinc-200/80 bg-zinc-50/80 px-6 py-2.5 font-mono text-xs dark:border-white/10 dark:bg-white/[0.02]">
                <div className="flex flex-wrap items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setFolder('')}
                        className="cursor-pointer font-bold text-laravel hover:underline"
                    >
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
                <span className="text-[11px] text-zinc-400">
                    Tip: Drag &amp; drop files here · Ctrl+Click to multi-select
                </span>
            </div>

            {/* Split Workspace: Files + Right Inspector */}
            <div className="grid min-h-[420px] lg:grid-cols-4">
                <div className="p-5 lg:col-span-3">
                    {loading ? (
                        <div className="py-20 text-center text-xs font-semibold text-zinc-500">Loading media...</div>
                    ) : visibleFiles.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-200 py-20 text-center dark:border-white/10">
                            <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">No files in this folder</p>
                            <p className="mt-1 text-xs text-zinc-500">
                                Drag &amp; drop images or files anywhere here, or click <strong>Upload</strong>.
                            </p>
                        </div>
                    ) : viewMode === 'grid' ? (
                        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
                            {visibleFiles.map((item) => {
                                const isSelected = selectedPaths.includes(item.relative_path);
                                const isImage = item.type.startsWith('image/');
                                const isVideo = item.type.startsWith('video/');
                                const isAudio = item.type.startsWith('audio/');
                                return (
                                    <button
                                        key={item.relative_path}
                                        type="button"
                                        onClick={(e) => handleSelectClick(item, e)}
                                        onDoubleClick={() => {
                                            if (item.type === 'folder') {
                                                setFolder(item.relative_path);
                                            } else if (isImage) {
                                                const imgs = visibleFiles.filter((f) => f.type.startsWith('image/'));
                                                const idx = imgs.findIndex((f) => f.relative_path === item.relative_path);
                                                if (idx >= 0) setLightboxIdx(idx);
                                            }
                                        }}
                                        className={`flex cursor-pointer flex-col items-center rounded-2xl border p-2.5 text-center transition ${
                                            isSelected
                                                ? 'border-laravel bg-laravel/5 ring-2 ring-laravel/20'
                                                : 'border-zinc-200/80 hover:border-zinc-400 dark:border-white/10 dark:hover:border-white/30'
                                        }`}
                                    >
                                        <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-zinc-100 dark:bg-night-700">
                                            {isImage ? (
                                                <img src={item.path} alt={item.name} className="h-full w-full object-cover" />
                                            ) : item.type === 'folder' ? (
                                                <span className="font-mono text-xs font-extrabold uppercase text-gopher">
                                                    FOLDER
                                                </span>
                                            ) : isVideo ? (
                                                <span className="font-mono text-xs font-extrabold uppercase text-laravel">
                                                    VIDEO
                                                </span>
                                            ) : isAudio ? (
                                                <span className="font-mono text-xs font-extrabold uppercase text-amber-500">
                                                    AUDIO
                                                </span>
                                            ) : (
                                                <span className="font-mono text-[11px] font-bold uppercase text-zinc-500">
                                                    FILE
                                                </span>
                                            )}
                                        </div>
                                        <span className="mt-2 w-full truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                            {item.name}
                                        </span>
                                        {item.type !== 'folder' && (
                                            <span className="font-mono text-[10px] text-zinc-400">
                                                {formatBytes(item.size)}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="divide-y divide-zinc-200/70 rounded-2xl border border-zinc-200/80 dark:divide-white/5 dark:border-white/10">
                            {visibleFiles.map((item) => {
                                const isSelected = selectedPaths.includes(item.relative_path);
                                return (
                                    <div
                                        key={item.relative_path}
                                        onClick={(e) => handleSelectClick(item, e)}
                                        onDoubleClick={() => item.type === 'folder' && setFolder(item.relative_path)}
                                        className={`flex cursor-pointer items-center justify-between px-4 py-2.5 text-xs ${
                                            isSelected ? 'bg-laravel/10' : 'hover:bg-zinc-50 dark:hover:bg-white/[0.02]'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className="font-mono text-[10px] font-bold uppercase text-gopher">
                                                {item.type === 'folder' ? 'DIR' : 'FILE'}
                                            </span>
                                            <span className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                                                {item.name}
                                            </span>
                                        </div>
                                        <span className="font-mono text-[11px] text-zinc-400">
                                            {item.type === 'folder' ? '—' : formatBytes(item.size)}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Voyager-style Right Inspector */}
                <div className="border-t border-zinc-200/80 p-5 lg:border-t-0 lg:border-l dark:border-white/10">
                    {selectedItems.length > 1 ? (
                        <div className="py-10 text-center">
                            <div className="font-mono text-2xl font-extrabold text-laravel">{selectedItems.length}</div>
                            <p className="mt-1 text-xs font-semibold text-zinc-500">files selected</p>
                        </div>
                    ) : singleSelected ? (
                        <div className="space-y-4 text-xs">
                            <div className="overflow-hidden rounded-2xl bg-zinc-100 dark:bg-night-700">
                                {singleSelected.type.startsWith('image/') ? (
                                    <img src={singleSelected.path} alt={singleSelected.name} className="max-h-48 w-full object-contain" />
                                ) : singleSelected.type.startsWith('video/') ? (
                                    <video src={singleSelected.path} controls className="max-h-48 w-full" />
                                ) : singleSelected.type.startsWith('audio/') ? (
                                    <div className="p-4">
                                        <audio src={singleSelected.path} controls className="w-full" />
                                    </div>
                                ) : (
                                    <div className="py-10 text-center font-mono text-xs font-bold uppercase text-zinc-400">
                                        {singleSelected.type === 'folder' ? 'Folder' : singleSelected.type}
                                    </div>
                                )}
                            </div>

                            {/* Inline Rename (Voyager style) */}
                            <form onSubmit={(e) => void confirmRename(e)} className="space-y-1.5">
                                <label className="input-label">Title (Press Enter to rename)</label>
                                <div className="flex gap-1.5">
                                    <input
                                        type="text"
                                        value={renameValue}
                                        onChange={(e) => setRenameValue(e.target.value)}
                                        className="input-field mt-0 py-1.5 text-xs"
                                    />
                                    <button type="submit" className="btn-secondary px-3 py-1.5 text-[11px]">
                                        Save
                                    </button>
                                </div>
                            </form>

                            <div className="space-y-2 border-t border-zinc-200/70 pt-3 font-mono text-[11px] dark:border-white/10">
                                <div>
                                    <span className="text-zinc-400">Type:</span> {singleSelected.type}
                                </div>
                                {singleSelected.type !== 'folder' && (
                                    <>
                                        <div>
                                            <span className="text-zinc-400">Size:</span> {formatBytes(singleSelected.size)}
                                        </div>
                                        <div>
                                            <span className="text-zinc-400">Modified:</span>{' '}
                                            {new Date(singleSelected.last_modified * 1000).toLocaleString()}
                                        </div>
                                        <div className="flex items-center gap-2 pt-1">
                                            <a
                                                href={singleSelected.path}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-sans text-xs font-bold text-laravel hover:underline"
                                            >
                                                Public URL ↗
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => copyPublicUrl(singleSelected.path)}
                                                className="cursor-pointer rounded-full border border-zinc-200 px-2.5 py-0.5 font-sans text-[11px] font-semibold dark:border-white/15"
                                            >
                                                {copied ? 'Copied!' : 'Copy URL'}
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="py-12 text-center text-xs text-zinc-400">
                            No file or folder selected. Click an item to inspect or double-click a folder to open.
                        </div>
                    )}
                </div>
            </div>

            {/* Add Folder Modal */}
            {showFolderModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                    <form onSubmit={(e) => void createFolder(e)} className="surface w-full max-w-md p-6">
                        <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">Add New Folder</h3>
                        <div className="mt-4">
                            <label className="input-label">Folder Name</label>
                            <input
                                type="text"
                                required
                                autoFocus
                                value={newFolderName}
                                onChange={(e) => setNewFolderName(e.target.value)}
                                placeholder="e.g. banners"
                                className="input-field font-mono"
                            />
                        </div>
                        <div className="mt-6 flex justify-end gap-2">
                            <button type="button" onClick={() => setShowFolderModal(false)} className="btn-secondary py-2 text-xs">
                                Cancel
                            </button>
                            <button type="submit" className="btn-primary py-2 text-xs">
                                Create Folder
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Move Files Modal */}
            {showMoveModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                    <form onSubmit={(e) => void confirmMove(e)} className="surface w-full max-w-md p-6">
                        <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                            Move {selectedPaths.length} Item(s)
                        </h3>
                        <div className="mt-4">
                            <label className="input-label">Destination Folder</label>
                            <select
                                value={moveDest}
                                onChange={(e) => setMoveDest(e.target.value)}
                                className="input-field font-mono"
                            >
                                {allFolders.map((f) => (
                                    <option key={f} value={f}>
                                        /{f}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="mt-6 flex justify-end gap-2">
                            <button type="button" onClick={() => setShowMoveModal(false)} className="btn-secondary py-2 text-xs">
                                Cancel
                            </button>
                            <button type="submit" className="btn-primary py-2 text-xs">
                                Move Here
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                    <div className="surface w-full max-w-md p-6">
                        <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">Confirm Delete</h3>
                        <p className="mt-2 text-xs text-zinc-500">
                            Are you sure you want to permanently delete {selectedPaths.length} selected item(s)?
                        </p>
                        <ul className="mt-3 max-h-32 overflow-y-auto rounded-xl bg-zinc-50 p-3 font-mono text-[11px] text-zinc-700 dark:bg-night-700 dark:text-zinc-300">
                            {selectedPaths.map((p) => (
                                <li key={p}>{p}</li>
                            ))}
                        </ul>
                        <div className="mt-6 flex justify-end gap-2">
                            <button type="button" onClick={() => setShowDeleteModal(false)} className="btn-secondary py-2 text-xs">
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void confirmDelete()}
                                className="cursor-pointer rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                            >
                                Delete Permanently
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Full-Screen Image Lightbox (Double-click any image) */}
            {lightboxIdx !== null &&
                typeof document !== 'undefined' &&
                (() => {
                    const imgs = visibleFiles.filter((f) => f.type.startsWith('image/'));
                    const current = imgs[lightboxIdx];
                    if (!current) return null;
                    return createPortal(
                        <div
                            className="fixed inset-0 z-[110] flex flex-col bg-black/90 p-4 backdrop-blur-sm"
                            onClick={() => setLightboxIdx(null)}
                        >
                            <div
                                className="flex items-center justify-between gap-4 px-2 py-2 text-xs text-white"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="min-w-0">
                                    <div className="truncate font-bold">{current.name}</div>
                                    <div className="font-mono text-[11px] text-zinc-400">
                                        {lightboxIdx + 1} / {imgs.length} · {formatBytes(current.size)}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            void navigator.clipboard?.writeText(current.path);
                                            setCopiedUrl(true);
                                            setTimeout(() => setCopiedUrl(false), 1500);
                                        }}
                                        className="cursor-pointer rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                                    >
                                        {copiedUrl ? 'Copied ✓' : 'Copy URL'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setLightboxIdx(null)}
                                        className="cursor-pointer rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-600"
                                    >
                                        Close ×
                                    </button>
                                </div>
                            </div>

                            <div className="relative flex flex-1 items-center justify-center overflow-hidden">
                                {imgs.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setLightboxIdx((lightboxIdx - 1 + imgs.length) % imgs.length);
                                        }}
                                        className="absolute left-3 z-10 cursor-pointer rounded-full bg-white/15 px-4 py-2.5 text-lg font-bold text-white hover:bg-white/30"
                                    >
                                        ‹
                                    </button>
                                )}
                                <img
                                    src={current.path}
                                    alt={current.name}
                                    onClick={(e) => e.stopPropagation()}
                                    className="max-h-[82vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
                                />
                                {imgs.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setLightboxIdx((lightboxIdx + 1) % imgs.length);
                                        }}
                                        className="absolute right-3 z-10 cursor-pointer rounded-full bg-white/15 px-4 py-2.5 text-lg font-bold text-white hover:bg-white/30"
                                    >
                                        ›
                                    </button>
                                )}
                            </div>
                        </div>,
                        document.body,
                    );
                })()}

            {/* Crop Image Modal with Interactive Drag-to-Crop */}
            {showCropModal && singleSelected && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
                    <form onSubmit={(e) => void confirmCrop(e)} className="surface w-full max-w-xl p-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <span className="eyebrow">Drag on image to select crop region</span>
                                <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                    Crop Image: {singleSelected.name}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowCropModal(false)}
                                className="cursor-pointer text-xs font-bold text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            >
                                Close
                            </button>
                        </div>

                        <VisualCropCanvas
                            src={singleSelected.path}
                            x={cropX}
                            y={cropY}
                            w={cropW}
                            h={cropH}
                            onChange={(nx, ny, nw, nh) => {
                                setCropX(nx);
                                setCropY(ny);
                                setCropW(nw);
                                setCropH(nh);
                            }}
                        />

                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <div>
                                <label className="input-label">X (px)</label>
                                <input type="number" min={0} value={cropX} onChange={(e) => setCropX(Number(e.target.value))} className="input-field font-mono text-xs" />
                            </div>
                            <div>
                                <label className="input-label">Y (px)</label>
                                <input type="number" min={0} value={cropY} onChange={(e) => setCropY(Number(e.target.value))} className="input-field font-mono text-xs" />
                            </div>
                            <div>
                                <label className="input-label">Width</label>
                                <input type="number" min={1} value={cropW} onChange={(e) => setCropW(Number(e.target.value))} className="input-field font-mono text-xs" />
                            </div>
                            <div>
                                <label className="input-label">Height</label>
                                <input type="number" min={1} value={cropH} onChange={(e) => setCropH(Number(e.target.value))} className="input-field font-mono text-xs" />
                            </div>
                        </div>
                        <label className="mt-4 flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                            <input
                                type="checkbox"
                                checked={cropCopy}
                                onChange={(e) => setCropCopy(e.target.checked)}
                                className="rounded text-laravel"
                            />
                            Save as new copy (`-cropped`) instead of overwriting original
                        </label>
                        <div className="mt-6 flex justify-end gap-2">
                            <button type="button" onClick={() => setShowCropModal(false)} className="btn-secondary py-2 text-xs">
                                Cancel
                            </button>
                            <button type="submit" className="btn-primary py-2 text-xs">
                                Crop Image
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

function VisualCropCanvas({
    src,
    x,
    y,
    w,
    h,
    onChange,
}: {
    src: string;
    x: number;
    y: number;
    w: number;
    h: number;
    onChange: (x: number, y: number, w: number, h: number) => void;
}) {
    const imgRef = useRef<HTMLImageElement>(null);
    const [nat, setNat] = useState({ w: 0, h: 0 });
    const [dragStart, setDragStart] = useState<{ rx: number; ry: number } | null>(null);

    const toNatural = (clientX: number, clientY: number) => {
        const el = imgRef.current;
        if (!el) return { nx: 0, ny: 0 };
        const rect = el.getBoundingClientRect();
        const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
        return {
            nx: Math.round(relX * (el.naturalWidth || 1)),
            ny: Math.round(relY * (el.naturalHeight || 1)),
        };
    };

    const pctStyle =
        nat.w > 0 && nat.h > 0
            ? {
                  left: `${Math.min(100, (x / nat.w) * 100)}%`,
                  top: `${Math.min(100, (y / nat.h) * 100)}%`,
                  width: `${Math.min(100, (w / nat.w) * 100)}%`,
                  height: `${Math.min(100, (h / nat.h) * 100)}%`,
              }
            : null;

    return (
        <div className="mt-4 flex flex-col items-center rounded-2xl bg-night-900 p-3 select-none">
            <div
                className="relative inline-block cursor-crosshair overflow-hidden rounded-xl"
                onMouseDown={(e) => {
                    e.preventDefault();
                    const { nx, ny } = toNatural(e.clientX, e.clientY);
                    setDragStart({ rx: nx, ry: ny });
                    onChange(nx, ny, 1, 1);
                }}
                onMouseMove={(e) => {
                    if (!dragStart) return;
                    const { nx, ny } = toNatural(e.clientX, e.clientY);
                    const minX = Math.min(dragStart.rx, nx);
                    const minY = Math.min(dragStart.ry, ny);
                    const cw = Math.max(10, Math.abs(nx - dragStart.rx));
                    const ch = Math.max(10, Math.abs(ny - dragStart.ry));
                    onChange(minX, minY, cw, ch);
                }}
                onMouseUp={() => setDragStart(null)}
                onMouseLeave={() => setDragStart(null)}
            >
                <img
                    ref={imgRef}
                    src={src}
                    alt="Crop preview"
                    draggable={false}
                    onLoad={(e) => {
                        const img = e.currentTarget;
                        setNat({ w: img.naturalWidth, h: img.naturalHeight });
                        if (w === 300 && h === 300 && img.naturalWidth > 0) {
                            const initW = Math.round(img.naturalWidth * 0.6);
                            const initH = Math.round(img.naturalHeight * 0.6);
                            onChange(
                                Math.round((img.naturalWidth - initW) / 2),
                                Math.round((img.naturalHeight - initH) / 2),
                                initW,
                                initH,
                            );
                        }
                    }}
                    className="max-h-64 w-auto object-contain"
                />
                {pctStyle && (
                    <div
                        style={pctStyle}
                        className="pointer-events-none absolute border-2 border-laravel bg-laravel/15 shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"
                    />
                )}
            </div>
            {nat.w > 0 && (
                <div className="mt-2 font-mono text-[10px] text-zinc-400">
                    Original: {nat.w} × {nat.h} px · Selection: {w} × {h} px at ({x}, {y})
                </div>
            )}
        </div>
    );
}
