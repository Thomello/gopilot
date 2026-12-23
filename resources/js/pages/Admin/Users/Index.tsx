import { useState, type FormEvent } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface AdminUser {
    id: number;
    name: string;
    email: string;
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
}

export default function UsersIndex({
    prefix,
    users,
    allRoles,
    search,
    roleFilter,
    currentUserId,
    permissions,
}: UsersIndexProps) {
    const [q, setQ] = useState(search || '');

    const applyFilter = (nextQ: string, nextRole: string) => {
        router.get(
            `${prefix}/users`,
            { q: nextQ.trim() || undefined, role: nextRole || undefined },
            { preserveState: true, replace: true },
        );
    };

    const submitSearch = (e: FormEvent) => {
        e.preventDefault();
        applyFilter(q, roleFilter);
    };

    const handleDelete = (u: AdminUser) => {
        if (!confirm(`Delete user "${u.name}" (${u.email})?`)) return;
        router.delete(`${prefix}/users/${u.id}`);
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
                                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-laravel/15 font-mono text-xs font-extrabold text-laravel">
                                                        {initial}
                                                    </span>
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
                                                            onClick={() => handleDelete(u)}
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
                </div>
            </AdminLayout>
        </>
    );
}
