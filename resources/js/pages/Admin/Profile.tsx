import { Head, useForm } from '@inertiajs/react';

import ImageUploadField from '../../components/ImageUploadField';
import AdminLayout from '../../layouts/AdminLayout';
import type { Branding } from '../../types/gopilot';

interface ProfileProps {
    prefix: string;
    branding: Branding;
    profile: {
        id: number;
        name: string;
        email: string;
        avatar?: string;
        roles: string[];
    };
}

export default function AdminProfile({ prefix, branding, profile }: ProfileProps) {
    const form = useForm({
        name: profile.name,
        email: profile.email,
        avatar: profile.avatar || '',
        password: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.patch(`${prefix}/profile`, {
            onSuccess: () => form.setData('password', ''),
        });
    };

    const initial = (form.data.name || 'A').slice(0, 1).toUpperCase();

    return (
        <>
            <Head title="My Profile — GoPilot" />

            <AdminLayout title="My Profile" subtitle="Manage your administrator avatar, account details, and password.">
                {/* Voyager-style Cover Banner + Centered Avatar */}
                <div className="surface overflow-hidden">
                    <div className="bg-grid relative h-44 bg-night">
                        <img
                            src={
                                branding.loginBgUrl ||
                                'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=80'
                            }
                            alt=""
                            className="h-full w-full object-cover opacity-45"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-night/95 via-night/40 to-transparent" />
                    </div>

                    <div className="relative px-6 pb-8 text-center">
                        {form.data.avatar ? (
                            <img
                                src={form.data.avatar}
                                alt={form.data.name}
                                className="mx-auto -mt-14 h-28 w-28 rounded-full border-4 border-white object-cover shadow-lg dark:border-night-800"
                            />
                        ) : (
                            <div className="mx-auto -mt-14 flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-laravel text-4xl font-extrabold text-white shadow-lg dark:border-night-800">
                                {initial}
                            </div>
                        )}
                        <h2 className="mt-3 text-xl font-extrabold text-zinc-900 dark:text-white">{form.data.name}</h2>
                        <p className="font-mono text-xs text-zinc-500">{form.data.email}</p>
                        <div className="mt-3 flex flex-wrap justify-center gap-2">
                            {(profile.roles || []).map((role) => (
                                <span
                                    key={role}
                                    className="rounded-full bg-laravel/15 px-3 py-1 font-mono text-[11px] font-bold uppercase text-laravel"
                                >
                                    {role}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Edit Account & Avatar Form */}
                <form onSubmit={submit} className="surface mx-auto mt-6 max-w-2xl space-y-5 p-6">
                    <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white">Update Profile</h3>

                    <div>
                        <label className="input-label mb-1.5">Profile Avatar</label>
                        <ImageUploadField
                            prefix={prefix}
                            value={form.data.avatar}
                            onChange={(url) => form.setData('avatar', url)}
                            folder="avatars"
                            accept="image/*"
                            placeholder="/storage/avatars/me.png"
                        />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="input-label">Full Name</label>
                            <input
                                type="text"
                                required
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                className="input-field"
                            />
                        </div>
                        <div>
                            <label className="input-label">Email Address</label>
                            <input
                                type="email"
                                required
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                className="input-field"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="input-label">New Password (Optional)</label>
                        <input
                            type="password"
                            value={form.data.password}
                            onChange={(e) => form.setData('password', e.target.value)}
                            placeholder="Leave blank to keep your current password"
                            className="input-field"
                        />
                    </div>
                    <div className="flex justify-end pt-2">
                        <button type="submit" disabled={form.processing} className="btn-primary">
                            {form.processing ? 'Saving...' : 'Save Profile'}
                        </button>
                    </div>
                </form>
            </AdminLayout>
        </>
    );
}
