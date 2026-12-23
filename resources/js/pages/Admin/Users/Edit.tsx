import { Head, Link, useForm } from '@inertiajs/react';

import ImageUploadField from '../../../components/ImageUploadField';
import AdminLayout from '../../../layouts/AdminLayout';

interface RoleItem {
    id: number;
    name: string;
    display_name: string;
}

interface UserEditProps {
    prefix: string;
    mode: 'create' | 'edit';
    user: {
        id?: number;
        name: string;
        email: string;
        avatar?: string;
        role_ids: number[];
        created_at?: string;
    };
    allRoles: RoleItem[];
    isSelf?: boolean;
}

export default function UserEdit({ prefix, mode, user, allRoles, isSelf = false }: UserEditProps) {
    const form = useForm({
        name: user.name || '',
        email: user.email || '',
        avatar: user.avatar || '',
        password: '',
        role_ids: user.role_ids || [],
    });

    const toggleRole = (roleId: number) => {
        if (isSelf) return;
        const next = form.data.role_ids.includes(roleId)
            ? form.data.role_ids.filter((id) => id !== roleId)
            : [...form.data.role_ids, roleId];
        form.setData('role_ids', next);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (mode === 'create') {
            form.post(`${prefix}/users`);
        } else {
            form.put(`${prefix}/users/${user.id}`);
        }
    };

    const initial = (form.data.name || 'U').slice(0, 1).toUpperCase();

    return (
        <>
            <Head title={`${mode === 'create' ? 'Add' : 'Edit'} User — GoPilot`} />

            <AdminLayout
                title={mode === 'create' ? 'Add New User' : `Edit User: ${user.name}`}
                subtitle="Voyager-style user account and multi-role editor."
                actions={
                    <Link href={`${prefix}/users`} className="btn-secondary py-2 text-xs">
                        Back to Users
                    </Link>
                }
            >
                <form onSubmit={submit} className="grid gap-6 lg:grid-cols-12">
                    {/* Left Column (8 cols) — Account & Roles */}
                    <div className="surface space-y-5 p-6 lg:col-span-8">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label className="input-label">Name</label>
                                <input
                                    type="text"
                                    required
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    placeholder="Jane Doe"
                                    className="input-field"
                                />
                            </div>
                            <div>
                                <label className="input-label">Email</label>
                                <input
                                    type="email"
                                    required
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    placeholder="jane@example.com"
                                    className="input-field font-mono"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="input-label">
                                Password {mode === 'create' && <span className="text-laravel">*</span>}
                            </label>
                            <input
                                type="password"
                                required={mode === 'create'}
                                value={form.data.password}
                                onChange={(e) => form.setData('password', e.target.value)}
                                placeholder={mode === 'edit' ? 'Leave empty to keep the same password' : 'Enter a strong password'}
                                className="input-field"
                            />
                            {mode === 'edit' && (
                                <p className="mt-1 text-xs text-zinc-500">Leave empty to keep the same password.</p>
                            )}
                        </div>

                        <div>
                            <label className="input-label mb-1.5">Avatar</label>
                            <ImageUploadField
                                prefix={prefix}
                                value={form.data.avatar}
                                onChange={(url) => form.setData('avatar', url)}
                                folder="avatars"
                                accept="image/*"
                                placeholder="/storage/avatars/user.png"
                            />
                        </div>

                        {/* Roles Assignment (Voyager Default + Additional Roles) */}
                        <div className="border-t border-zinc-200/80 pt-5 dark:border-white/10">
                            <div className="flex items-center justify-between">
                                <label className="input-label">Assigned Roles</label>
                                {isSelf && (
                                    <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                                        Self-role changes locked for safety
                                    </span>
                                )}
                            </div>
                            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                                {allRoles.map((role) => {
                                    const checked = form.data.role_ids.includes(role.id);
                                    return (
                                        <label
                                            key={role.id}
                                            className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-semibold transition ${
                                                isSelf ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                                            } ${
                                                checked
                                                    ? 'border-laravel bg-laravel/5 text-zinc-900 dark:text-white'
                                                    : 'border-zinc-200 hover:border-zinc-400 dark:border-white/10'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2.5">
                                                <input
                                                    type="checkbox"
                                                    disabled={isSelf}
                                                    checked={checked}
                                                    onChange={() => toggleRole(role.id)}
                                                    className="rounded border-zinc-300 text-laravel focus:ring-laravel"
                                                />
                                                <span>{role.display_name}</span>
                                            </span>
                                            <span className="font-mono text-[10px] text-zinc-400">{role.name}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex justify-end border-t border-zinc-200/80 pt-5 dark:border-white/10">
                            <button type="submit" disabled={form.processing} className="btn-primary">
                                {form.processing ? 'Saving...' : mode === 'create' ? 'Create User' : 'Save User'}
                            </button>
                        </div>
                    </div>

                    {/* Right Column (4 cols) — Voyager Avatar & Account Card */}
                    <div className="surface flex h-fit flex-col items-center p-6 text-center lg:col-span-4">
                        {form.data.avatar ? (
                            <img
                                src={form.data.avatar}
                                alt={form.data.name || 'User'}
                                className="h-24 w-24 rounded-full object-cover shadow-md ring-2 ring-laravel/30"
                            />
                        ) : (
                            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-laravel text-3xl font-extrabold text-white shadow-md">
                                {initial}
                            </div>
                        )}
                        <h3 className="mt-3 text-base font-extrabold text-zinc-900 dark:text-white">
                            {form.data.name || 'New User'}
                        </h3>
                        <p className="font-mono text-xs text-zinc-500">{form.data.email || 'user@example.com'}</p>

                        <div className="mt-5 w-full space-y-2 border-t border-zinc-200/80 pt-4 text-left font-mono text-[11px] text-zinc-500 dark:border-white/10">
                            <div className="flex justify-between">
                                <span>Selected Roles</span>
                                <span className="font-bold text-zinc-900 dark:text-white">{form.data.role_ids.length}</span>
                            </div>
                            {user.id && (
                                <div className="flex justify-between">
                                    <span>User ID</span>
                                    <span className="font-bold text-zinc-900 dark:text-white">#{user.id}</span>
                                </div>
                            )}
                            {user.created_at && (
                                <div className="flex justify-between">
                                    <span>Joined</span>
                                    <span className="font-bold text-zinc-900 dark:text-white">
                                        {user.created_at.slice(0, 10)}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </form>
            </AdminLayout>
        </>
    );
}
