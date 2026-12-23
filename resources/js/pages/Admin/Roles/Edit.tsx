import { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';
import type { PermissionGroup } from '../../../types/gopilot';

interface RoleEditProps {
    prefix: string;
    mode: 'create' | 'edit';
    role: { id?: number; name: string; display_name: string };
    selectedPermissionIds: number[];
    permissionGroups: PermissionGroup[];
}

function humanizePerm(key: string): string {
    return key
        .split('_')
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
        .join(' ');
}

export default function RoleEdit({
    prefix,
    mode,
    role,
    selectedPermissionIds,
    permissionGroups,
}: RoleEditProps) {
    const [permSearch, setPermSearch] = useState('');
    const form = useForm({
        name: role.name || '',
        display_name: role.display_name || '',
        permission_ids: selectedPermissionIds || [],
    });

    const allPermIds = permissionGroups.flatMap((g) => g.permissions.map((p) => p.id));

    const selectAllGlobal = () => form.setData('permission_ids', Array.from(new Set(allPermIds)));
    const deselectAllGlobal = () => form.setData('permission_ids', []);

    const togglePermission = (id: number) => {
        const next = form.data.permission_ids.includes(id)
            ? form.data.permission_ids.filter((pid) => pid !== id)
            : [...form.data.permission_ids, id];
        form.setData('permission_ids', next);
    };

    const toggleGroup = (group: PermissionGroup) => {
        const groupIds = group.permissions.map((p) => p.id);
        const allSelected = groupIds.every((id) => form.data.permission_ids.includes(id));
        if (allSelected) {
            form.setData(
                'permission_ids',
                form.data.permission_ids.filter((id) => !groupIds.includes(id)),
            );
        } else {
            form.setData('permission_ids', Array.from(new Set([...form.data.permission_ids, ...groupIds])));
        }
    };

    const filteredGroups = permissionGroups
        .map((g) => ({
            ...g,
            permissions: g.permissions.filter((p) =>
                permSearch.trim()
                    ? p.key.toLowerCase().includes(permSearch.toLowerCase()) ||
                      g.group.toLowerCase().includes(permSearch.toLowerCase())
                    : true,
            ),
        }))
        .filter((g) => g.permissions.length > 0);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (mode === 'create') {
            form.post(`${prefix}/roles`);
        } else {
            form.put(`${prefix}/roles/${role.id}`);
        }
    };

    return (
        <>
            <Head title={`${mode === 'create' ? 'Add' : 'Edit'} Role — GoPilot`} />

            <AdminLayout
                title={mode === 'create' ? 'Create Role' : `Edit Role: ${role.display_name}`}
                subtitle="Configure role details and toggle permissions per resource table."
                actions={
                    <Link href={`${prefix}/roles`} className="btn-secondary py-2 text-xs">
                        Back to Roles
                    </Link>
                }
            >
                <form onSubmit={submit} className="space-y-6">
                    {/* Role Name & Display Name */}
                    <div className="surface grid gap-4 p-6 sm:grid-cols-2">
                        <div>
                            <label className="input-label">Role Name (Slug)</label>
                            <input
                                type="text"
                                required
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder="editor"
                                className="input-field font-mono"
                            />
                            {form.errors.name && (
                                <p className="mt-1 text-xs font-semibold text-rose-600">{form.errors.name}</p>
                            )}
                        </div>
                        <div>
                            <label className="input-label">Display Name</label>
                            <input
                                type="text"
                                required
                                value={form.data.display_name}
                                onChange={(e) => form.setData('display_name', e.target.value)}
                                placeholder="Content Editor"
                                className="input-field"
                            />
                            {form.errors.display_name && (
                                <p className="mt-1 text-xs font-semibold text-rose-600">{form.errors.display_name}</p>
                            )}
                        </div>
                    </div>

                    {/* Voyager Global Select All / Deselect All + Search Toolbar */}
                    <div className="surface flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">Permissions</h2>
                            <span className="chip font-mono text-[11px]">
                                {form.data.permission_ids.length} / {allPermIds.length} selected
                            </span>
                            <div className="flex items-center gap-2 text-xs font-bold">
                                <button
                                    type="button"
                                    onClick={selectAllGlobal}
                                    className="cursor-pointer text-laravel hover:underline"
                                >
                                    Select All
                                </button>
                                <span className="text-zinc-300 dark:text-zinc-600">/</span>
                                <button
                                    type="button"
                                    onClick={deselectAllGlobal}
                                    className="cursor-pointer text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                                >
                                    Deselect All
                                </button>
                            </div>
                        </div>

                        <input
                            type="search"
                            value={permSearch}
                            onChange={(e) => setPermSearch(e.target.value)}
                            placeholder="Filter permissions..."
                            className="input-field mt-0 w-52 py-1.5 text-xs"
                        />
                    </div>

                    {/* Grouped Permission Matrix (Voyager style) */}
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {filteredGroups.map((group) => {
                            const groupIds = group.permissions.map((p) => p.id);
                            const selectedInGroup = groupIds.filter((id) => form.data.permission_ids.includes(id)).length;
                            const allSelected = groupIds.length > 0 && selectedInGroup === groupIds.length;

                            return (
                                <div key={group.group} className="surface p-5">
                                    <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3 dark:border-white/10">
                                        <label className="flex cursor-pointer items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={allSelected}
                                                onChange={() => toggleGroup(group)}
                                                className="h-4 w-4 rounded border-zinc-300 text-laravel focus:ring-laravel"
                                            />
                                            <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
                                                {humanizePerm(group.group)}
                                            </span>
                                        </label>
                                        <span className="font-mono text-[10px] font-bold text-zinc-400">
                                            {selectedInGroup}/{groupIds.length}
                                        </span>
                                    </div>

                                    <div className="mt-3.5 space-y-2.5">
                                        {group.permissions.map((perm) => (
                                            <label
                                                key={perm.id}
                                                className="flex cursor-pointer items-center justify-between gap-2 text-xs text-zinc-700 dark:text-zinc-300"
                                            >
                                                <span className="flex items-center gap-2.5 font-semibold">
                                                    <input
                                                        type="checkbox"
                                                        checked={form.data.permission_ids.includes(perm.id)}
                                                        onChange={() => togglePermission(perm.id)}
                                                        className="h-4 w-4 rounded border-zinc-300 text-laravel focus:ring-laravel"
                                                    />
                                                    <span>{humanizePerm(perm.key)}</span>
                                                </span>
                                                <span className="font-mono text-[10px] text-zinc-400">{perm.key}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex justify-end">
                        <button type="submit" disabled={form.processing} className="btn-primary">
                            {form.processing ? 'Saving...' : mode === 'create' ? 'Create Role' : 'Save Role'}
                        </button>
                    </div>
                </form>
            </AdminLayout>
        </>
    );
}
