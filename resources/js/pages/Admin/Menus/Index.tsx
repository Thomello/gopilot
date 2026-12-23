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
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newName, setNewName] = useState('');
    const [deleteTarget, setDeleteTarget] = useState<MenuSummary | null>(null);

    const createMenu = (e: FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) return;
        router.post(
            `${prefix}/menus`,
            { name: newName.trim() },
            {
                onSuccess: () => {
                    setNewName('');
                    setShowCreateModal(false);
                },
            },
        );
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`${prefix}/menus/${deleteTarget.id}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <Head title="Menus — GoPilot" />

            <AdminLayout
                title="Menu Builder"
                subtitle="Create and organize navigation menus for GoPilot's sidebar and your frontend."
                actions={
                    <button
                        type="button"
                        onClick={() => setShowCreateModal(true)}
                        className="btn-primary py-2 text-xs"
                    >
                        + Add New Menu
                    </button>
                }
            >
                {showDevTips && (
                    <div className="surface-muted mb-6 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                        <span className="font-semibold text-zinc-600 dark:text-zinc-300">
                            <strong>How To Use:</strong> Output any menu anywhere in your Laravel Go app:
                        </span>
                        <code className="rounded-xl bg-night px-3 py-1 font-mono text-[11px] text-gopher">
                            engine.MenuTree(ctx, &quot;admin&quot;)
                        </code>
                    </div>
                )}

                <div className="surface overflow-hidden">
                    <div className="overflow-x-auto">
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
                                        <td className="px-6 py-4">
                                            <span className="font-mono text-xs font-extrabold text-zinc-900 dark:text-white">
                                                {m.name}
                                            </span>
                                            {m.name === 'admin' && (
                                                <span className="ml-2 rounded-full bg-laravel/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-laravel">
                                                    Sidebar
                                                </span>
                                            )}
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
                                                        onClick={() => setDeleteTarget(m)}
                                                        className="cursor-pointer rounded-full bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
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
                </div>

                {/* Create New Menu Modal */}
                {showCreateModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <form onSubmit={createMenu} className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">Create New Menu</h3>
                            <p className="mt-1 text-xs text-zinc-500">
                                Use a lowercase slug (e.g. <code className="font-mono">main</code> or{' '}
                                <code className="font-mono">footer</code>).
                            </p>
                            <div className="mt-4">
                                <label className="input-label">Menu Name</label>
                                <input
                                    type="text"
                                    required
                                    autoFocus
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    placeholder="footer"
                                    className="input-field font-mono"
                                />
                            </div>
                            <div className="mt-6 flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(false)}
                                    className="btn-secondary py-2 text-xs"
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn-primary py-2 text-xs">
                                    Create Menu
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Delete Menu Modal */}
                {deleteTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete Menu &ldquo;{deleteTarget.name}&rdquo;?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500">
                                All {deleteTarget.item_count} items inside this menu will also be permanently removed.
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
                                    Delete Menu
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
