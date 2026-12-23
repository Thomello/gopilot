import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';
import type { RoleSummary } from '../../../types/gopilot';

interface RolesIndexProps {
    prefix: string;
    roles: RoleSummary[];
    permissions: Record<string, boolean>;
}

export default function RolesIndex({ prefix, roles, permissions }: RolesIndexProps) {
    const handleDelete = (role: RoleSummary) => {
        if (!confirm(`Delete role "${role.display_name}"?`)) return;
        router.delete(`${prefix}/roles/${role.id}`);
    };

    return (
        <>
            <Head title="Roles — GoPilot" />

            <AdminLayout
                title="Roles & Permissions"
                subtitle="Define roles and control granular access across BREAD resources and admin tools."
                actions={
                    permissions.add_roles ? (
                        <Link href={`${prefix}/roles/create`} className="btn-primary py-2 text-xs">
                            + Add Role
                        </Link>
                    ) : undefined
                }
            >
                <div className="surface overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                <tr>
                                    <th className="px-6 py-3.5">Name</th>
                                    <th className="px-6 py-3.5">Display Name</th>
                                    <th className="px-6 py-3.5">Permissions</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                {roles.map((role) => (
                                    <tr key={role.id} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]">
                                        <td className="px-6 py-4 font-mono text-xs font-bold text-laravel">
                                            {role.name}
                                        </td>
                                        <td className="px-6 py-4 font-semibold text-zinc-900 dark:text-white">
                                            {role.display_name}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="chip font-mono text-[11px]">
                                                {role.permission_count} permissions
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                {permissions.edit_roles && (
                                                    <Link
                                                        href={`${prefix}/roles/${role.id}/edit`}
                                                        className="btn-secondary py-1.5 text-xs"
                                                    >
                                                        Edit
                                                    </Link>
                                                )}
                                                {permissions.delete_roles && role.name !== 'admin' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(role)}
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
            </AdminLayout>
        </>
    );
}
