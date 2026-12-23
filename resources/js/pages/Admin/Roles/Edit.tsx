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

export default function RoleEdit({
    prefix,
    mode,
    role,
    selectedPermissionIds,
    permissionGroups,
}: RoleEditProps) {
    const form = useForm({
        name: role.name || '',
        display_name: role.display_name || '',
        permission_ids: selectedPermissionIds || [],
    });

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
            const merged = Array.from(new Set([...form.data.permission_ids, ...groupIds]));
            form.setData('permission_ids', merged);
        }
    };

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
                subtitle="Assign granular permissions grouped by resource table."
                actions={
                    <Link href={`${prefix}/roles`} className="btn-secondary py-2 text-xs">
                        Back to Roles
                    </Link>
                }
            >
                <form onSubmit={submit} className="space-y-6">
                    <div className="surface grid gap-4 p-6 sm:grid-cols-2">
                        <div>
                            <label className="input-label">Role Slug (Name)</label>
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

                    {/* Grouped Permission Matrix (Voyager style) */}
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {permissionGroups.map((group) => {
                            const groupIds = group.permissions.map((p) => p.id);
                            const allSelected =
                                groupIds.length > 0 && groupIds.every((id) => form.data.permission_ids.includes(id));

                            return (
                                <div key={group.group} className="surface p-5">
                                    <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3 dark:border-white/10">
                                        <h3 className="font-mono text-xs font-extrabold uppercase tracking-wider text-zinc-900 dark:text-white">
                                            {group.group}
                                        </h3>
                                        <button
                                            type="button"
                                            onClick={() => toggleGroup(group)}
                                            className="cursor-pointer text-[11px] font-bold text-laravel hover:underline"
                                        >
                                            {allSelected ? 'Deselect All' : 'Select All'}
                                        </button>
                                    </div>

                                    <div className="mt-3 space-y-2.5">
                                        {group.permissions.map((perm) => (
                                            <label
                                                key={perm.id}
                                                className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={form.data.permission_ids.includes(perm.id)}
                                                    onChange={() => togglePermission(perm.id)}
                                                    className="rounded border-zinc-300 text-laravel focus:ring-laravel"
                                                />
                                                <span className="font-mono">{perm.key}</span>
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
