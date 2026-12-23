import { useEffect, useState, type FormEvent } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';

import GoPilotIcon from '../../../components/GoPilotIcon';
import AdminLayout from '../../../layouts/AdminLayout';
import type { MenuNode } from '../../../types/gopilot';

interface QuickDestination {
    label: string;
    url: string;
    group: string;
    icon: string;
}

interface MenuBuilderProps {
    prefix: string;
    menu: { id: number; name: string };
    items: MenuNode[];
    destinations?: QuickDestination[];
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

// Removes node with targetId anywhere in the tree and returns [removedNode, remainingTree]
function extractNode(nodes: MenuNode[], targetId: number): [MenuNode | null, MenuNode[]] {
    let found: MenuNode | null = null;
    const next: MenuNode[] = [];
    for (const n of nodes) {
        if (n.id === targetId) {
            found = { ...n, children: [...(n.children || [])] };
            continue;
        }
        const [childFound, nextChildren] = extractNode(n.children || [], targetId);
        if (childFound) found = childFound;
        next.push({ ...n, children: nextChildren });
    }
    return [found, next];
}

// Checks whether candidateId is a descendant of node
function containsNode(node: MenuNode, candidateId: number): boolean {
    for (const c of node.children || []) {
        if (c.id === candidateId || containsNode(c, candidateId)) return true;
    }
    return false;
}

export default function MenuBuilder({
    prefix,
    menu,
    items: initialItems,
    destinations = [],
    showDevTips,
}: MenuBuilderProps) {
    const [items, setItems] = useState<MenuNode[]>(initialItems || []);
    const [dragId, setDragId] = useState<number | null>(null);
    const [dropZone, setDropZone] = useState<{ id: number; mode: 'before' | 'nest' } | null>(null);
    const [orderStatus, setOrderStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

    // Add / Edit Modal
    const [showItemModal, setShowItemModal] = useState(false);
    const [editing, setEditing] = useState<MenuNode | null>(null);
    const [linkMode, setLinkMode] = useState<'preset' | 'custom' | 'external'>('preset');
    const [deleteTarget, setDeleteTarget] = useState<MenuNode | null>(null);

    const form = useForm({
        id: 0,
        title: '',
        url: destinations[0]?.url || prefix,
        icon_class: 'layers',
        color: '#E84E31',
        target: '_self',
    });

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
                // Sync the live sidebar immediately
                router.reload({ only: ['adminMenu'] });
                setTimeout(() => setOrderStatus('idle'), 1800);
            } else {
                setOrderStatus('error');
            }
        } catch {
            setOrderStatus('error');
        }
    };

    const openAddModal = () => {
        setEditing(null);
        setLinkMode('preset');
        form.clearErrors();
        form.setData({
            id: 0,
            title: '',
            url: destinations[0]?.url || prefix,
            icon_class: destinations[0]?.icon || 'layers',
            color: '#E84E31',
            target: '_self',
        });
        setShowItemModal(true);
    };

    const openEditModal = (item: MenuNode) => {
        setEditing(item);
        form.clearErrors();
        const isPreset = destinations.some((d) => d.url === item.url);
        const isExt = item.url.startsWith('http://') || item.url.startsWith('https://');
        setLinkMode(isExt ? 'external' : isPreset ? 'preset' : 'custom');
        form.setData({
            id: item.id,
            title: item.title,
            url: item.url || '',
            icon_class: item.icon_class || 'layers',
            color: item.color || '#E84E31',
            target: item.target || '_self',
        });
        setShowItemModal(true);
    };

    const submitItem = (e: FormEvent) => {
        e.preventDefault();
        const opts = {
            onSuccess: () => setShowItemModal(false),
        };
        if (editing) {
            form.put(`${prefix}/menus/${menu.id}/item`, opts);
        } else {
            form.post(`${prefix}/menus/${menu.id}/item`, opts);
        }
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`${prefix}/menus/${menu.id}/item/${deleteTarget.id}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    };

    const moveTopLevel = (idx: number, delta: number) => {
        const nextIdx = idx + delta;
        if (nextIdx < 0 || nextIdx >= items.length) return;
        const copy = [...items];
        const [moved] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, moved);
        void persistOrder(copy);
    };

    const indentItem = (idx: number) => {
        if (idx <= 0) return;
        const copy = items.map((n) => ({ ...n, children: [...(n.children || [])] }));
        const [moved] = copy.splice(idx, 1);
        copy[idx - 1].children = [...(copy[idx - 1].children || []), moved];
        void persistOrder(copy);
    };

    const outdentChild = (parentIdx: number, childIdx: number) => {
        const copy = items.map((n) => ({ ...n, children: [...(n.children || [])] }));
        const [child] = copy[parentIdx].children.splice(childIdx, 1);
        copy.splice(parentIdx + 1, 0, child);
        void persistOrder(copy);
    };

    // Universal drag-and-drop: reorder before target OR nest inside target
    const handleDrop = (targetId: number, mode: 'before' | 'nest') => {
        setDropZone(null);
        if (dragId === null || dragId === targetId) {
            setDragId(null);
            return;
        }

        const [dragged, withoutDragged] = extractNode(items, dragId);
        setDragId(null);
        if (!dragged || containsNode(dragged, targetId)) return;

        if (mode === 'nest') {
            const attach = (list: MenuNode[]): MenuNode[] =>
                list.map((n) =>
                    n.id === targetId
                        ? { ...n, children: [...(n.children || []), dragged] }
                        : { ...n, children: attach(n.children || []) },
                );
            void persistOrder(attach(withoutDragged));
        } else {
            const insertBefore = (list: MenuNode[]): MenuNode[] => {
                const out: MenuNode[] = [];
                for (const n of list) {
                    if (n.id === targetId) {
                        out.push(dragged);
                    }
                    out.push({ ...n, children: insertBefore(n.children || []) });
                }
                return out;
            };
            void persistOrder(insertBefore(withoutDragged));
        }
    };

    const groupedDestinations = destinations.reduce<Record<string, QuickDestination[]>>((acc, d) => {
        acc[d.group] = acc[d.group] || [];
        acc[d.group].push(d);
        return acc;
    }, {});

    return (
        <>
            <Head title={`Menu Builder (${menu.name}) — GoPilot`} />

            <AdminLayout
                title={`Menu Builder (${menu.name})`}
                subtitle="Drag items to reorder, drop onto 'Nest inside' to create submenus, or add new links."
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

                <div className="surface overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                        <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                            Drag any item onto another to reorder, or drop onto the <strong className="text-laravel">Nest</strong> pill to create a submenu.
                        </p>
                        {orderStatus === 'saving' && (
                            <span className="chip font-mono text-[11px] text-amber-600">Saving order...</span>
                        )}
                        {orderStatus === 'saved' && (
                            <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                Order saved ✓
                            </span>
                        )}
                        {orderStatus === 'error' && (
                            <span className="rounded-full bg-rose-500/15 px-3 py-1 font-mono text-[11px] font-bold text-rose-600">
                                Failed to save order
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
                                <div key={item.id} className="space-y-2">
                                    <div
                                        draggable
                                        onDragStart={() => setDragId(item.id)}
                                        onDragEnd={() => {
                                            setDragId(null);
                                            setDropZone(null);
                                        }}
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setDropZone({ id: item.id, mode: 'before' });
                                        }}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            handleDrop(item.id, 'before');
                                        }}
                                        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3 transition dark:bg-night-700 ${
                                            dragId === item.id
                                                ? 'border-laravel opacity-50'
                                                : dropZone?.id === item.id && dropZone.mode === 'before'
                                                  ? 'border-t-2 border-t-laravel border-zinc-200 dark:border-white/15'
                                                  : 'border-zinc-200/90 hover:border-zinc-400 dark:border-white/10 dark:hover:border-white/25'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span
                                                title="Drag to reorder or nest"
                                                className="cursor-grab text-zinc-400 select-none hover:text-zinc-700 dark:hover:text-white"
                                            >
                                                ⋮⋮
                                            </span>
                                            <span className="chip inline-flex items-center gap-1.5 font-mono text-[10px]">
                                                <GoPilotIcon icon={item.icon_class || 'link'} className="h-3.5 w-3.5 text-laravel" />
                                                <span>{item.icon_class || 'link'}</span>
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
                                                    {item.url}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {/* Drop-to-nest zone visible while dragging another item */}
                                            {dragId !== null && dragId !== item.id && (
                                                <span
                                                    onDragOver={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        setDropZone({ id: item.id, mode: 'nest' });
                                                    }}
                                                    onDrop={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        handleDrop(item.id, 'nest');
                                                    }}
                                                    className={`rounded-full border border-dashed px-3 py-1 font-mono text-[11px] font-bold transition ${
                                                        dropZone?.id === item.id && dropZone.mode === 'nest'
                                                            ? 'border-laravel bg-laravel text-white'
                                                            : 'border-laravel/50 bg-laravel/10 text-laravel'
                                                    }`}
                                                >
                                                    Drop to nest inside
                                                </span>
                                            )}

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
                                                    draggable
                                                    onDragStart={() => setDragId(child.id)}
                                                    onDragEnd={() => {
                                                        setDragId(null);
                                                        setDropZone(null);
                                                    }}
                                                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 px-4 py-2.5 dark:border-white/10 dark:bg-night-800"
                                                >
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <span className="cursor-grab text-zinc-400 select-none">⋮⋮</span>
                                                        <span className="chip inline-flex items-center gap-1.5 font-mono text-[10px]">
                                                            <GoPilotIcon icon={child.icon_class || 'link'} className="h-3.5 w-3.5 text-laravel" />
                                                            <span>{child.icon_class || 'link'}</span>
                                                        </span>
                                                        <div className="min-w-0">
                                                            <div className="truncate text-xs font-bold text-zinc-900 dark:text-white">
                                                                {child.title}
                                                            </div>
                                                            <div className="truncate font-mono text-[11px] text-zinc-500">
                                                                {child.url}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => outdentChild(idx, cIdx)}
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

                {/* Add / Edit Menu Item Modal with Smart Link Picker */}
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
                                    <label className="input-label">Title</label>
                                    <input
                                        type="text"
                                        required
                                        autoFocus
                                        value={form.data.title}
                                        onChange={(e) => form.setData('title', e.target.value)}
                                        placeholder="e.g. Blog Posts"
                                        className="input-field"
                                    />
                                    {form.errors.title && (
                                        <p className="mt-1 text-xs font-semibold text-rose-600">{form.errors.title}</p>
                                    )}
                                </div>

                                {/* 3-Mode Destination Selector */}
                                <div>
                                    <label className="input-label">Destination Type</label>
                                    <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-2xl border border-zinc-200 p-1 dark:border-white/10">
                                        {(
                                            [
                                                ['preset', 'Admin / BREAD'],
                                                ['custom', 'Site Path'],
                                                ['external', 'External URL'],
                                            ] as const
                                        ).map(([m, label]) => (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => {
                                                    setLinkMode(m);
                                                    if (m === 'external') {
                                                        form.setData('target', '_blank');
                                                        if (!form.data.url.startsWith('http')) {
                                                            form.setData('url', 'https://');
                                                        }
                                                    } else if (m === 'preset' && destinations[0]) {
                                                        form.setData('target', '_self');
                                                        form.setData('url', destinations[0].url);
                                                    } else if (m === 'custom') {
                                                        form.setData('target', '_self');
                                                        if (form.data.url.startsWith('http')) {
                                                            form.setData('url', '/');
                                                        }
                                                    }
                                                }}
                                                className={`cursor-pointer rounded-xl py-1.5 text-xs font-bold transition ${
                                                    linkMode === m
                                                        ? 'bg-laravel text-white'
                                                        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/5'
                                                }`}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {linkMode === 'preset' ? (
                                    <div>
                                        <label className="input-label">Choose Admin Page or BREAD Resource</label>
                                        <select
                                            value={form.data.url}
                                            onChange={(e) => {
                                                const picked = destinations.find((d) => d.url === e.target.value);
                                                form.setData((prev) => ({
                                                    ...prev,
                                                    url: e.target.value,
                                                    title: prev.title || picked?.label.replace(' (BREAD)', '') || '',
                                                    icon_class: picked?.icon || prev.icon_class,
                                                }));
                                            }}
                                            className="input-field"
                                        >
                                            {Object.entries(groupedDestinations).map(([group, list]) => (
                                                <optgroup key={group} label={group}>
                                                    {list.map((d) => (
                                                        <option key={d.url} value={d.url}>
                                                            {d.label} ({d.url})
                                                        </option>
                                                    ))}
                                                </optgroup>
                                            ))}
                                        </select>
                                    </div>
                                ) : linkMode === 'custom' ? (
                                    <div>
                                        <label className="input-label">Internal Path (starts with /)</label>
                                        <input
                                            type="text"
                                            required
                                            value={form.data.url}
                                            onChange={(e) => form.setData('url', e.target.value)}
                                            placeholder="/about or /blog"
                                            className="input-field font-mono"
                                        />
                                        <p className="mt-1 text-[11px] text-zinc-500">
                                            Enter the full path starting with <code className="font-mono">/</code> (do not repeat{' '}
                                            <code className="font-mono">{prefix}</code>).
                                        </p>
                                    </div>
                                ) : (
                                    <div>
                                        <label className="input-label">External URL</label>
                                        <input
                                            type="url"
                                            required
                                            value={form.data.url}
                                            onChange={(e) => form.setData('url', e.target.value)}
                                            placeholder="https://example.com"
                                            className="input-field font-mono"
                                        />
                                    </div>
                                )}

                                {form.errors.url && (
                                    <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                                        {form.errors.url}
                                    </p>
                                )}

                                {/* Icon Picker + Voyager Compass Icons Link */}
                                <div>
                                    <div className="flex items-center justify-between">
                                        <label className="input-label">Icon</label>
                                        <a
                                            href={`${prefix}/compass#icons`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-[11px] font-bold text-laravel hover:underline"
                                        >
                                            Browse all 46 icons in Compass ↗
                                        </a>
                                    </div>
                                    <div className="mt-1.5 flex items-center gap-2">
                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-50 text-laravel dark:border-white/10 dark:bg-night-700">
                                            <GoPilotIcon icon={form.data.icon_class} className="h-5 w-5" />
                                        </span>
                                        <input
                                            type="text"
                                            value={form.data.icon_class}
                                            onChange={(e) => form.setData('icon_class', e.target.value)}
                                            placeholder="e.g. rocket, users, file-text"
                                            className="input-field mt-0 font-mono text-xs"
                                        />
                                    </div>
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                        {ICON_OPTIONS.map((ic) => (
                                            <button
                                                key={ic}
                                                type="button"
                                                onClick={() => form.setData('icon_class', ic)}
                                                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                                                    form.data.icon_class === ic
                                                        ? 'bg-laravel text-white'
                                                        : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 dark:border-white/10 dark:bg-night-700 dark:text-zinc-300'
                                                }`}
                                            >
                                                <GoPilotIcon icon={ic} className="h-3.5 w-3.5" />
                                                <span>{ic}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className="input-label">Open In</label>
                                        <select
                                            value={form.data.target}
                                            onChange={(e) => form.setData('target', e.target.value)}
                                            className="input-field"
                                        >
                                            <option value="_self">Same Tab/Window</option>
                                            <option value="_blank">New Tab/Window</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="input-label">Accent Color</label>
                                        <div className="mt-1.5 flex items-center gap-2">
                                            <input
                                                type="color"
                                                value={form.data.color}
                                                onChange={(e) => form.setData('color', e.target.value)}
                                                className="h-10 w-12 cursor-pointer rounded-xl border border-zinc-300 bg-transparent p-1 dark:border-white/15"
                                            />
                                            <input
                                                type="text"
                                                value={form.data.color}
                                                onChange={(e) => form.setData('color', e.target.value)}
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
                                <button type="submit" disabled={form.processing} className="btn-primary py-2 text-xs">
                                    {form.processing ? 'Saving...' : editing ? 'Update Item' : 'Add Item'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Delete Modal */}
                {deleteTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete &ldquo;{deleteTarget.title}&rdquo;?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500">
                                Any nested child items will automatically be promoted to top level.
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
