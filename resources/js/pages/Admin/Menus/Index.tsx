import { useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface MenuSummary {
    id: number;
    name: string;
    item_count: number;
}

interface MenusIndexProps {
    prefix: string;
    menus: MenuSummary[];
    showDevTips?: boolean;
}

export default function MenusIndex({ prefix, menus, showDevTips }: MenusIndexProps) {
    const [newName, setNewName] = useState('');

    const createMenu = (e: FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) return;
        router.post(`${prefix}/menus`, { name: newName.trim() }, { onSuccess: () => setNewName('') });
    };

    const deleteMenu = (menu: MenuSummary) => {
        if (!confirm(`Delete menu "${menu.name}"?`)) return;
        router.delete(`${prefix}/menus/${menu.id}`);
    };

    return (
        <>
            <Head title="Menus — GoPilot" />

            <AdminLayout
                title="Menu Builder"
                subtitle="Manage navigation menus for GoPilot's sidebar and your frontend."
            >
                {showDevTips && (
                    <div className="surface-muted mb-6 flex items-center justify-between px-5 py-3.5 text-xs">
                        <span className="font-semibold text-zinc-600 dark:text-zinc-300">
                            How to use a menu in Go:
                        </span>
                        <code className="rounded-xl bg-night px-3 py-1 font-mono text-[11px] text-gopher">
                            engine.MenuTree(ctx, &quot;main&quot;)
                        </code>
                    </div>
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="surface overflow-hidden lg:col-span-2">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                <tr>
                                    <th className="px-6 py-3.5">Menu Name</th>
                                    <th className="px-6 py-3.5">Items</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                {menus.map((m) => (
                                    <tr key={m.id} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]">
                                        <td className="px-6 py-4 font-mono text-xs font-bold text-zinc-900 dark:text-white">
                                            {m.name}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="chip font-mono text-[11px]">{m.item_count} items</span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                <Link
                                                    href={`${prefix}/menus/${m.id}/builder`}
                                                    className="btn-primary py-1.5 text-xs"
                                                >
                                                    Builder
                                                </Link>
                                                {m.name !== 'admin' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => deleteMenu(m)}
                                                        className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400"
                                                    >
                                                        Delete
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <form onSubmit={createMenu} className="surface h-fit space-y-4 p-6">
                        <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">Create New Menu</h2>
                        <div>
                            <label className="input-label">Menu Slug</label>
                            <input
                                type="text"
                                required
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                placeholder="e.g. footer"
                                className="input-field font-mono"
                            />
                        </div>
                        <button type="submit" className="btn-primary w-full py-2 text-xs">
                            + Add Menu
                        </button>
                    </form>
                </div>
            </AdminLayout>
        </>
    );
}
