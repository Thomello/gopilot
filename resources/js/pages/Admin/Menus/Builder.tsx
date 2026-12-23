import { useEffect, useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';
import type { MenuNode } from '../../../types/gopilot';

interface MenuBuilderProps {
    prefix: string;
    menu: { id: number; name: string };
    items: MenuNode[];
    showDevTips?: boolean;
}

const ICON_OPTIONS = [
    'dashboard',
    'users',
    'shield',
    'layers',
    'database',
    'image',
    'menu',
    'compass',
    'settings',
    'file-text',
    'tag',
    'link',
];

function getXSRFToken(): string {
    if (typeof document === 'undefined') return '';
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

function toOrderPayload(nodes: MenuNode[]): Array<{ id: number; children: unknown[] }> {
    return nodes.map((n) => ({
        id: n.id,
        children: n.children ? toOrderPayload(n.children) : [],
    }));
}

export default function MenuBuilder({ prefix, menu, items: initialItems, showDevTips }: MenuBuilderProps) {
    const [items, setItems] = useState<MenuNode[]>(initialItems || []);
    const [dragId, setDragId] = useState<number | null>(null);
    const [orderStatus, setOrderStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

    // Voyager-style Add / Edit Menu Item Modal state
    const [showItemModal, setShowItemModal] = useState(false);
    const [editing, setEditing] = useState<MenuNode | null>(null);
    const [title, setTitle] = useState('');
    const [linkType, setLinkType] = useState<'url' | 'route'>('url');
    const [url, setUrl] = useState('');
    const [routeName, setRouteName] = useState('');
    const [parameters, setParameters] = useState('');
    const [iconClass, setIconClass] = useState('layers');
    const [color, setColor] = useState('#E84E31');
    const [target, setTarget] = useState('_self');

    // Delete Modal state
    const [deleteTarget, setDeleteTarget] = useState<MenuNode | null>(null);

    useEffect(() => {
        setItems(initialItems || []);
    }, [initialItems]);

    const persistOrder = async (nextTree: MenuNode[]) => {
        setItems(nextTree);
        setOrderStatus('saving');
        const token = getXSRFToken();
        try {
            const res = await fetch(`${prefix}/menus/${menu.id}/order`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...(token ? { 'X-XSRF-TOKEN': token } : {}),
                },
                body: JSON.stringify({ order: toOrderPayload(nextTree) }),
            });
            if (res.ok) {
                setOrderStatus('saved');
                setTimeout(() => setOrderStatus('idle'), 1800);
            } else {
                setOrderStatus('idle');
            }
        } catch {
            setOrderStatus('idle');
        }
    };

    const openAddModal = () => {
        setEditing(null);
        setTitle('');
        setLinkType('url');
        setUrl('');
        setRouteName('');
        setParameters('');
        setIconClass('layers');
        setColor('#E84E31');
        setTarget('_self');
        setShowItemModal(true);
    };

    const openEditModal = (item: MenuNode) => {
        setEditing(item);
        setTitle(item.title);
        setLinkType(item.route ? 'route' : 'url');
        setUrl(item.url || '');
        setRouteName(item.route || '');
        setParameters('');
        setIconClass(item.icon_class || 'layers');
        setColor(item.color || '#E84E31');
        setTarget(item.target || '_self');
        setShowItemModal(true);
    };

    const submitItem = (e: FormEvent) => {
        e.preventDefault();
        const payload = {
            id: editing?.id,
            title,
            url: linkType === 'url' ? url : '',
            route: linkType === 'route' ? routeName : '',
            parameters: linkType === 'route' ? parameters : '',
            icon_class: iconClass,
            color,
            target,
        };
        const opts = {
            onSuccess: () => setShowItemModal(false),
        };
        if (editing) {
            router.put(`${prefix}/menus/${menu.id}/item`, payload, opts);
        } else {
            router.post(`${prefix}/menus/${menu.id}/item`, payload, opts);
        }
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`${prefix}/menus/${menu.id}/item/${deleteTarget.id}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    };

    // Move top-level item up/down
    const moveTopLevel = (idx: number, delta: number) => {
        const nextIdx = idx + delta;
        if (nextIdx < 0 || nextIdx >= items.length) return;
        const copy = [...items];
        const [moved] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, moved);
        void persistOrder(copy);
    };

    // Nest item[idx] as a child of item[idx - 1]
    const indentItem = (idx: number) => {
        if (idx <= 0) return;
        const copy = items.map((n) => ({ ...n, children: [...(n.children || [])] }));
        const [moved] = copy.splice(idx, 1);
        copy[idx - 1].children = [...(copy[idx - 1].children || []), moved];
        void persistOrder(copy);
    };

    // Promote a nested child back to top-level right after its parent
    const outdentChild = (parentIdx: number, childIdx: number) => {
        const copy = items.map((n) => ({ ...n, children: [...(n.children || [])] }));
        const [child] = copy[parentIdx].children.splice(childIdx, 1);
        copy.splice(parentIdx + 1, 0, child);
        void persistOrder(copy);
    };

    // Drag-and-drop reorder top-level items
    const handleDropOn = (targetIdx: number) => {
        if (dragId === null) return;
        const fromIdx = items.findIndex((i) => i.id === dragId);
        setDragId(null);
        if (fromIdx === -1 || fromIdx === targetIdx) return;
        const copy = [...items];
        const [moved] = copy.splice(fromIdx, 1);
        copy.splice(targetIdx, 0, moved);
        void persistOrder(copy);
    };

    return (
        <>
            <Head title={`Menu Builder (${menu.name}) — GoPilot`} />

            <AdminLayout
                title={`Menu Builder (${menu.name})`}
                subtitle="Drag and drop items to reorder, indent to create submenus, or click + New Menu Item."
                actions={
                    <div className="flex items-center gap-2">
                        <Link href={`${prefix}/menus`} className="btn-secondary py-2 text-xs">
                            All Menus
                        </Link>
                        <button type="button" onClick={openAddModal} className="btn-primary py-2 text-xs">
                            + New Menu Item
                        </button>
                    </div>
                }
            >
                {showDevTips && (
                    <div className="surface-muted mb-6 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                        <span className="font-semibold text-zinc-600 dark:text-zinc-300">
                            <strong>How To Use:</strong> Render this menu anywhere with:
                        </span>
                        <code className="rounded-xl bg-night px-3 py-1 font-mono text-[11px] text-gopher">
                            engine.MenuTree(ctx, &quot;{menu.name}&quot;)
                        </code>
                    </div>
                )}

                {/* Full-Width Voyager-style Nestable Panel */}
                <div className="surface overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                        <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                            Drag and drop the menu items below to re-arrange them, or use ↑ / ↓ / Nest controls.
                        </p>
                        {orderStatus === 'saving' && (
                            <span className="chip font-mono text-[11px] text-amber-600">Saving order...</span>
                        )}
                        {orderStatus === 'saved' && (
                            <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                Order saved ✓
                            </span>
                        )}
                    </div>

                    <div className="space-y-3 p-6">
                        {items.length === 0 ? (
                            <div className="rounded-2xl border-2 border-dashed border-zinc-200 py-14 text-center dark:border-white/10">
                                <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">No menu items yet</p>
                                <button type="button" onClick={openAddModal} className="btn-primary mt-4 py-2 text-xs">
                                    + New Menu Item
                                </button>
                            </div>
                        ) : (
                            items.map((item, idx) => (
                                <div
                                    key={item.id}
                                    draggable
                                    onDragStart={() => setDragId(item.id)}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={() => handleDropOn(idx)}
                                    className="space-y-2"
                                >
                                    <div
                                        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3 transition dark:bg-night-700 ${
                                            dragId === item.id
                                                ? 'border-laravel opacity-60'
                                                : 'border-zinc-200/90 hover:border-zinc-400 dark:border-white/10 dark:hover:border-white/25'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span
                                                title="Drag to reorder"
                                                className="cursor-grab text-zinc-400 select-none hover:text-zinc-700 dark:hover:text-white"
                                            >
                                                ⋮⋮
                                            </span>
                                            <span className="chip font-mono text-[10px]">
                                                {item.icon_class || 'link'}
                                            </span>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="truncate text-sm font-bold text-zinc-900 dark:text-white">
                                                        {item.title}
                                                    </span>
                                                    {item.target === '_blank' && (
                                                        <span className="font-mono text-[10px] text-zinc-400">↗</span>
                                                    )}
                                                </div>
                                                <div className="truncate font-mono text-[11px] text-zinc-500">
                                                    {item.route ? `route:${item.route}` : item.url}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => moveTopLevel(idx, -1)}
                                                disabled={idx === 0}
                                                title="Move up"
                                                className="btn-ghost px-2 py-1 text-xs disabled:opacity-30"
                                            >
                                                ↑
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => moveTopLevel(idx, 1)}
                                                disabled={idx === items.length - 1}
                                                title="Move down"
                                                className="btn-ghost px-2 py-1 text-xs disabled:opacity-30"
                                            >
                                                ↓
                                            </button>
                                            {idx > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => indentItem(idx)}
                                                    title="Nest under item above"
                                                    className="btn-ghost px-2.5 py-1 font-mono text-[11px]"
                                                >
                                                    Nest →
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(item)}
                                                className="btn-secondary py-1 text-xs"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setDeleteTarget(item)}
                                                className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1 text-xs font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </div>

                                    {/* Nested Children */}
                                    {item.children && item.children.length > 0 && (
                                        <div className="ml-8 space-y-2 border-l-2 border-laravel/30 pl-4">
                                            {item.children.map((child, cIdx) => (
                                                <div
                                                    key={child.id}
                                                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 px-4 py-2.5 dark:border-white/10 dark:bg-night-800"
                                                >
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <span className="chip font-mono text-[10px]">
                                                            {child.icon_class || 'link'}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <div className="truncate text-xs font-bold text-zinc-900 dark:text-white">
                                                                {child.title}
                                                            </div>
                                                            <div className="truncate font-mono text-[11px] text-zinc-500">
                                                                {child.route ? `route:${child.route}` : child.url}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => outdentChild(idx, cIdx)}
                                                            title="Move back to top level"
                                                            className="btn-ghost px-2.5 py-1 font-mono text-[11px]"
                                                        >
                                                            ← Outdent
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(child)}
                                                            className="btn-secondary py-1 text-xs"
                                                        >
                                                            Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteTarget(child)}
                                                            className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                                                        >
                                                            Delete
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Voyager-style Add / Edit Menu Item Modal */}
                {showItemModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <form onSubmit={submitItem} className="surface max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
                            <div className="flex items-center justify-between">
                                <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                    {editing ? 'Edit Menu Item' : 'Create a New Menu Item'}
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setShowItemModal(false)}
                                    className="cursor-pointer text-xs font-bold text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                                >
                                    Close
                                </button>
                            </div>

                            <div className="mt-5 space-y-4">
                                <div>
                                    <label className="input-label">Title of the Menu Item</label>
                                    <input
                                        type="text"
                                        required
                                        autoFocus
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder="e.g. Blog Posts"
                                        className="input-field"
                                    />
                                </div>

                                <div>
                                    <label className="input-label">Link Type</label>
                                    <select
                                        value={linkType}
                                        onChange={(e) => setLinkType(e.target.value as 'url' | 'route')}
                                        className="input-field"
                                    >
                                        <option value="url">Static URL</option>
                                        <option value="route">Dynamic Route</option>
                                    </select>
                                </div>

                                {linkType === 'url' ? (
                                    <div>
                                        <label className="input-label">URL for the Menu Item</label>
                                        <input
                                            type="text"
                                            required
                                            value={url}
                                            onChange={(e) => setUrl(e.target.value)}
                                            placeholder="/admin/r/posts"
                                            className="input-field font-mono"
                                        />
                                    </div>
                                ) : (
                                    <>
                                        <div>
                                            <label className="input-label">Route Name</label>
                                            <input
                                                type="text"
                                                required
                                                value={routeName}
                                                onChange={(e) => setRouteName(e.target.value)}
                                                placeholder="gopilot.dashboard"
                                                className="input-field font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="input-label">Route Parameters (Optional JSON)</label>
                                            <textarea
                                                rows={2}
                                                value={parameters}
                                                onChange={(e) => setParameters(e.target.value)}
                                                placeholder='{"key": "value"}'
                                                className="input-field font-mono text-xs"
                                            />
                                        </div>
                                    </>
                                )}

                                {/* Visual Icon Picker */}
                                <div>
                                    <label className="input-label">Icon</label>
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                        {ICON_OPTIONS.map((ic) => (
                                            <button
                                                key={ic}
                                                type="button"
                                                onClick={() => setIconClass(ic)}
                                                className={`cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] font-bold transition ${
                                                    iconClass === ic
                                                        ? 'bg-laravel text-white'
                                                        : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 dark:border-white/10 dark:bg-night-700 dark:text-zinc-300'
                                                }`}
                                            >
                                                {ic}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className="input-label">Open In</label>
                                        <select
                                            value={target}
                                            onChange={(e) => setTarget(e.target.value)}
                                            className="input-field"
                                        >
                                            <option value="_self">Same Tab/Window</option>
                                            <option value="_blank">New Tab/Window</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="input-label">Accent Color (Optional)</label>
                                        <div className="mt-1.5 flex items-center gap-2">
                                            <input
                                                type="color"
                                                value={color}
                                                onChange={(e) => setColor(e.target.value)}
                                                className="h-10 w-12 cursor-pointer rounded-xl border border-zinc-300 bg-transparent p-1 dark:border-white/15"
                                            />
                                            <input
                                                type="text"
                                                value={color}
                                                onChange={(e) => setColor(e.target.value)}
                                                className="input-field mt-0 font-mono text-xs"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-6 flex justify-end gap-2 border-t border-zinc-200/80 pt-4 dark:border-white/10">
                                <button
                                    type="button"
                                    onClick={() => setShowItemModal(false)}
                                    className="btn-secondary py-2 text-xs"
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn-primary py-2 text-xs">
                                    {editing ? 'Update Item' : 'Add Item'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Delete Menu Item Modal */}
                {deleteTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete &ldquo;{deleteTarget.title}&rdquo;?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500">
                                Are you sure you want to remove this menu item? Any child items will be moved up one level.
                            </p>
                            <div className="mt-6 flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setDeleteTarget(null)}
                                    className="btn-secondary py-2 text-xs"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDelete}
                                    className="cursor-pointer rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Delete Item
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
