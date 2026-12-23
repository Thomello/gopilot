import { useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';
import type { MenuNode } from '../../../types/gopilot';

interface MenuBuilderProps {
    prefix: string;
    menu: { id: number; name: string };
    items: MenuNode[];
}

export default function MenuBuilder({ prefix, menu, items: initialItems }: MenuBuilderProps) {
    const [items, setItems] = useState<MenuNode[]>(initialItems || []);
    const [editing, setEditing] = useState<MenuNode | null>(null);
    const [title, setTitle] = useState('');
    const [url, setUrl] = useState('');
    const [iconClass, setIconClass] = useState('layers');
    const [target, setTarget] = useState('_self');

    const startEdit = (item: MenuNode) => {
        setEditing(item);
        setTitle(item.title);
        setUrl(item.url);
        setIconClass(item.icon_class || 'layers');
        setTarget(item.target || '_self');
    };

    const resetForm = () => {
        setEditing(null);
        setTitle('');
        setUrl('');
        setIconClass('layers');
        setTarget('_self');
    };

    const submitItem = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            router.put(
                `${prefix}/menus/${menu.id}/item`,
                { id: editing.id, title, url, icon_class: iconClass, target },
                { onSuccess: resetForm },
            );
        } else {
            router.post(
                `${prefix}/menus/${menu.id}/item`,
                { title, url, icon_class: iconClass, target },
                { onSuccess: resetForm },
            );
        }
    };

    const moveItem = (index: number, delta: number) => {
        const nextIdx = index + delta;
        if (nextIdx < 0 || nextIdx >= items.length) return;
        const copy = [...items];
        const [moved] = copy.splice(index, 1);
        copy.splice(nextIdx, 0, moved);
        setItems(copy);
        fetch(`${prefix}/menus/${menu.id}/order`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ order: copy.map((n) => ({ id: n.id, children: n.children || [] })) }),
        });
    };

    const deleteItem = (id: number) => {
        if (!confirm('Delete this menu item?')) return;
        router.delete(`${prefix}/menus/${menu.id}/item/${id}`);
    };

    return (
        <>
            <Head title={`Menu Builder (${menu.name}) — GoPilot`} />

            <AdminLayout
                title={`Menu Builder: ${menu.name}`}
                subtitle="Reorder, edit, and add links to this menu."
                actions={
                    <Link href={`${prefix}/menus`} className="btn-secondary py-2 text-xs">
                        All Menus
                    </Link>
                }
            >
                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-3 lg:col-span-2">
                        {items.map((item, idx) => (
                            <div
                                key={item.id}
                                className="surface flex items-center justify-between gap-4 px-5 py-3.5"
                            >
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-sm text-zinc-900 dark:text-white">
                                            {item.title}
                                        </span>
                                        <span className="chip font-mono text-[10px]">{item.icon_class || 'default'}</span>
                                    </div>
                                    <div className="mt-0.5 truncate font-mono text-xs text-zinc-500">{item.url}</div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => moveItem(idx, -1)}
                                        disabled={idx === 0}
                                        className="btn-ghost px-2.5 py-1 text-xs disabled:opacity-30"
                                    >
                                        ↑
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => moveItem(idx, 1)}
                                        disabled={idx === items.length - 1}
                                        className="btn-ghost px-2.5 py-1 text-xs disabled:opacity-30"
                                    >
                                        ↓
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => startEdit(item)}
                                        className="btn-secondary py-1 text-xs"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => deleteItem(item.id)}
                                        className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1 text-xs font-bold text-rose-600 dark:text-rose-400"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <form onSubmit={submitItem} className="surface h-fit space-y-4 p-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">
                                {editing ? 'Edit Menu Item' : 'Add Menu Item'}
                            </h2>
                            {editing && (
                                <button type="button" onClick={resetForm} className="text-xs font-bold text-laravel">
                                    Cancel
                                </button>
                            )}
                        </div>
                        <div>
                            <label className="input-label">Title</label>
                            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className="input-field" />
                        </div>
                        <div>
                            <label className="input-label">URL</label>
                            <input type="text" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/admin/r/posts" className="input-field font-mono" />
                        </div>
                        <div>
                            <label className="input-label">Icon Name</label>
                            <input type="text" value={iconClass} onChange={(e) => setIconClass(e.target.value)} placeholder="dashboard, users, layers, settings..." className="input-field font-mono" />
                        </div>
                        <div>
                            <label className="input-label">Open In</label>
                            <select value={target} onChange={(e) => setTarget(e.target.value)} className="input-field">
                                <option value="_self">Same Tab</option>
                                <option value="_blank">New Tab</option>
                            </select>
                        </div>
                        <button type="submit" className="btn-primary w-full py-2 text-xs">
                            {editing ? 'Update Item' : '+ Add Menu Item'}
                        </button>
                    </form>
                </div>
            </AdminLayout>
        </>
    );
}
