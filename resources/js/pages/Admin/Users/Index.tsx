import { useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface AdminUser {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    roles: string[];
    role_ids: number[];
    created_at: string;
}

interface RoleItem {
    id: number;
    name: string;
    display_name: string;
}

interface UsersIndexProps {
    prefix: string;
    users: AdminUser[];
    allRoles: RoleItem[];
    search: string;
    roleFilter: string;
    currentUserId: number;
    permissions: Record<string, boolean>;
    pagination?: {
        page: number;
        perPage: number;
        total: number;
        lastPage: number;
    };
}

export default function UsersIndex({
    prefix,
    users,
    allRoles,
    search,
    roleFilter,
    currentUserId,
    permissions,
    pagination,
}: UsersIndexProps) {
    const [q, setQ] = useState(search || '');
    const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

    const applyFilter = (nextQ: string, nextRole: string, page?: number) => {
        router.get(
            `${prefix}/users`,
            {
                q: nextQ.trim() || undefined,
                role: nextRole || undefined,
                page: page && page > 1 ? page : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const submitSearch = (e: FormEvent) => {
        e.preventDefault();
        applyFilter(q, roleFilter, 1);
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`${prefix}/users/${deleteTarget.id}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <Head title="Users — GoPilot" />

            <AdminLayout
                title="Users"
                subtitle="Manage application accounts, credentials, and multi-role RBAC assignments."
                actions={
                    permissions.add_users ? (
                        <Link href={`${prefix}/users/create`} className="btn-primary py-2 text-xs">
                            + Add User
                        </Link>
                    ) : undefined
                }
            >
                <div className="surface overflow-hidden">
                    {/* Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-6 py-4 dark:border-white/10">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="chip font-mono text-[11px]">{users.length} users</span>

                            <select
                                value={roleFilter || ''}
                                onChange={(e) => applyFilter(q, e.target.value)}
                                className="rounded-full border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 focus:border-laravel focus:outline-none dark:border-white/15 dark:bg-night-700 dark:text-zinc-200"
                            >
                                <option value="">All Roles</option>
                                {allRoles.map((r) => (
                                    <option key={r.id} value={r.name}>
                                        {r.display_name}
                                    </option>
                                ))}
                            </select>

                            {(search || roleFilter) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setQ('');
                                        applyFilter('', '');
                                    }}
                                    className="cursor-pointer text-xs font-bold text-laravel hover:underline"
                                >
                                    Reset
                                </button>
                            )}
                        </div>

                        <form onSubmit={submitSearch} className="flex items-center gap-2">
                            <input
                                type="search"
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder="Search name or email..."
                                className="input-field mt-0 w-56 py-1.5 text-xs"
                            />
                            <button type="submit" className="btn-secondary py-1.5 text-xs">
                                Search
                            </button>
                        </form>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-zinc-200/80 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                <tr>
                                    <th className="px-6 py-3.5">User</th>
                                    <th className="px-6 py-3.5">Email</th>
                                    <th className="px-6 py-3.5">Roles</th>
                                    <th className="px-6 py-3.5">Joined</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                {users.map((u) => {
                                    const initial = (u.name || 'U').slice(0, 1).toUpperCase();
                                    const isSelf = u.id === currentUserId;
                                    return (
                                        <tr key={u.id} className="hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    {u.avatar ? (
                                                        <img
                                                            src={u.avatar}
                                                            alt={u.name}
                                                            className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-zinc-200 dark:ring-white/15"
                                                        />
                                                    ) : (
                                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-laravel/15 font-mono text-xs font-extrabold text-laravel">
                                                            {initial}
                                                        </span>
                                                    )}
                                                    <div>
                                                        <div className="font-bold text-zinc-900 dark:text-white">
                                                            {u.name}
                                                            {isSelf && (
                                                                <span className="ml-2 rounded-full bg-gopher/15 px-2 py-0.5 font-mono text-[10px] font-bold text-gopher">
                                                                    YOU
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="font-mono text-[11px] text-zinc-400">#{u.id}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                                                {u.email}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {(u.roles || []).length === 0 ? (
                                                        <span className="chip font-mono text-[10px]">No role</span>
                                                    ) : (
                                                        u.roles.map((r) => (
                                                            <span
                                                                key={r}
                                                                className="rounded-full bg-laravel/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-laravel"
                                                            >
                                                                {r}
                                                            </span>
                                                        ))
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 font-mono text-xs text-zinc-500">
                                                {u.created_at ? u.created_at.slice(0, 10) : '—'}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    {permissions.edit_users && (
                                                        <Link
                                                            href={`${prefix}/users/${u.id}/edit`}
                                                            className="btn-secondary py-1.5 text-xs"
                                                        >
                                                            Edit
                                                        </Link>
                                                    )}
                                                    {permissions.delete_users && !isSelf && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteTarget(u)}
                                                            className="cursor-pointer rounded-full bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                                                        >
                                                            Delete
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {pagination && pagination.lastPage > 1 && (
                        <div className="flex items-center justify-between border-t border-zinc-200/80 px-6 py-3.5 text-xs dark:border-white/[0.08]">
                            <span className="font-mono text-zinc-500 dark:text-zinc-400">
                                Page {pagination.page} of {pagination.lastPage} ({pagination.total} users)
                            </span>
                            <div className="flex items-center gap-2">
                                {pagination.page > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => applyFilter(q, roleFilter, pagination.page - 1)}
                                        className="btn-secondary py-1 text-xs"
                                    >
                                        ← Previous
                                    </button>
                                )}
                                {pagination.page < pagination.lastPage && (
                                    <button
                                        type="button"
                                        onClick={() => applyFilter(q, roleFilter, pagination.page + 1)}
                                        className="btn-secondary py-1 text-xs"
                                    >
                                        Next →
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {deleteTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete user &ldquo;{deleteTarget.name}&rdquo;?
                            </h3>
                            <p className="mt-2 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                                {deleteTarget.email}
                            </p>
                            <div className="mt-5 flex justify-end gap-2">
                                <button type="button" onClick={() => setDeleteTarget(null)} className="btn-secondary py-2 text-xs">
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDelete}
                                    className="cursor-pointer rounded-full bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Delete User
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
