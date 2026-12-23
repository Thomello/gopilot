import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface RoleSummary {
    id: number;
    name: string;
    display_name: string;
    permission_count: number;
    user_count?: number;
    created_at: string;
}

interface RolesIndexProps {
    prefix: string;
    roles: RoleSummary[];
    permissions: Record<string, boolean>;
}

export default function RolesIndex({ prefix, roles, permissions }: RolesIndexProps) {
    const [search, setSearch] = useState('');
    const [deleteTarget, setDeleteTarget] = useState<RoleSummary | null>(null);

    const filtered = roles.filter((r) =>
        search.trim()
            ? r.name.toLowerCase().includes(search.toLowerCase()) ||
              r.display_name.toLowerCase().includes(search.toLowerCase())
            : true,
    );

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`${prefix}/roles/${deleteTarget.id}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <Head title="Roles — GoPilot" />

            <AdminLayout
                title="Roles & Permissions"
                subtitle="Define roles and control granular access across every BREAD table and admin tool."
                actions={
                    permissions.add_roles ? (
                        <Link href={`${prefix}/roles/create`} className="btn-primary py-2 text-xs">
                            + Add New Role
                        </Link>
                    ) : undefined
                }
            >
                <div className="surface overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                        <span className="chip font-mono text-[11px]">{filtered.length} roles</span>
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Filter roles..."
                            className="input-field mt-0 w-52 py-1.5 text-xs"
                        />
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                <tr>
                                    <th className="px-6 py-3.5">Role</th>
                                    <th className="px-6 py-3.5">Slug</th>
                                    <th className="px-6 py-3.5">Permissions</th>
                                    <th className="px-6 py-3.5">Users</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                {filtered.map((role) => (
                                    <tr key={role.id} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]">
                                        <td className="px-6 py-4 font-bold text-zinc-900 dark:text-white">
                                            {role.display_name}
                                            {role.name === 'admin' && (
                                                <span className="ml-2 rounded-full bg-laravel/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-laravel">
                                                    Core
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-xs font-semibold text-zinc-500">
                                            {role.name}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="chip font-mono text-[11px]">
                                                {role.permission_count} permissions
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="chip font-mono text-[11px]">
                                                {role.user_count ?? 0} users
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                {permissions.edit_roles && (
                                                    <Link
                                                        href={`${prefix}/roles/${role.id}/edit`}
                                                        className="btn-secondary py-1.5 text-xs"
                                                    >
                                                        Edit Permissions
                                                    </Link>
                                                )}
                                                {permissions.delete_roles && role.name !== 'admin' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(role)}
                                                        className="cursor-pointer rounded-full bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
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

                {/* Delete Confirmation Modal */}
                {deleteTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete Role &ldquo;{deleteTarget.display_name}&rdquo;?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500">
                                Users assigned to this role will lose its permissions immediately.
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
                                    Delete Role
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
