import { Head, useForm } from '@inertiajs/react';

import ThemeToggle from '../../components/ThemeToggle';
import type { Branding } from '../../types/gopilot';

interface LoginProps {
    prefix: string;
    version: string;
    branding: Branding;
}

export default function AdminLogin({ prefix, version, branding }: LoginProps) {
    const form = useForm({
        email: '',
        password: '',
        remember: true,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(`${prefix}/login`);
    };

    return (
        <>
            <Head title={`${branding.title} — Admin Login`} />
            <div className="grid min-h-screen bg-paper text-zinc-900 lg:grid-cols-2 dark:bg-night dark:text-zinc-100">
                {/* Left Editorial / Background Panel */}
                <div className="bg-grid relative hidden flex-col justify-between overflow-hidden border-r border-zinc-200/80 bg-night p-12 text-white lg:flex dark:border-white/10">
                    {branding.loginBgUrl && (
                        <img
                            src={branding.loginBgUrl}
                            alt=""
                            className="absolute inset-0 h-full w-full object-cover opacity-30"
                        />
                    )}
                    <div className="relative z-10 flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-laravel text-white">
                            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                            </svg>
                        </span>
                        <div>
                            <div className="text-base font-extrabold tracking-tight">{branding.title}</div>
                            <div className="font-mono text-[10px] uppercase tracking-widest text-laravel">
                                GoPilot v{version}
                            </div>
                        </div>
                    </div>

                    <div className="relative z-10 max-w-md">
                        <span className="eyebrow">Laravel Go Admin</span>
                        <h2 className="mt-3 text-4xl font-extrabold tracking-tight">
                            The missing admin for <span className="accent-serif text-laravel">Laravel Go.</span>
                        </h2>
                        <p className="mt-3 text-sm leading-relaxed text-zinc-400">{branding.description}</p>
                    </div>

                    <div className="relative z-10 font-mono text-xs text-zinc-500">
                        BREAD · Database Manager · Media · Menus · RBAC
                    </div>
                </div>

                {/* Right Login Form */}
                <div className="flex flex-col justify-between p-6 sm:p-12">
                    <div className="flex justify-end">
                        <ThemeToggle />
                    </div>

                    <div className="mx-auto w-full max-w-md">
                        <div className="surface p-8">
                            <span className="eyebrow">Administrator Access</span>
                            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                                Sign in to {branding.title}
                            </h1>
                            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                                Enter your admin credentials to continue.
                            </p>

                            <form onSubmit={submit} className="mt-6 space-y-4">
                                <div>
                                    <label className="input-label">Email Address</label>
                                    <input
                                        type="email"
                                        required
                                        autoFocus
                                        value={form.data.email}
                                        onChange={(e) => form.setData('email', e.target.value)}
                                        placeholder="admin@admin.com"
                                        className="input-field"
                                    />
                                    {form.errors.email && (
                                        <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                                            {form.errors.email}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="input-label">Password</label>
                                    <input
                                        type="password"
                                        required
                                        value={form.data.password}
                                        onChange={(e) => form.setData('password', e.target.value)}
                                        placeholder="••••••••"
                                        className="input-field"
                                    />
                                    {form.errors.password && (
                                        <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                                            {form.errors.password}
                                        </p>
                                    )}
                                </div>

                                <label className="flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                                    <input
                                        type="checkbox"
                                        checked={form.data.remember}
                                        onChange={(e) => form.setData('remember', e.target.checked)}
                                        className="rounded border-zinc-300 text-laravel focus:ring-laravel"
                                    />
                                    Keep me signed in
                                </label>

                                <button type="submit" disabled={form.processing} className="btn-primary w-full">
                                    {form.processing ? 'Signing in...' : 'Sign In'}
                                </button>
                            </form>
                        </div>
                    </div>

                    <div className="text-center font-mono text-xs text-zinc-400">
                        Powered by GoPilot · Laravel Go
                    </div>
                </div>
            </div>
        </>
    );
}
