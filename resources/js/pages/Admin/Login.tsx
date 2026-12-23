import { useEffect, useState } from 'react';
import { Head, useForm } from '@inertiajs/react';

import ThemeToggle from '../../components/ThemeToggle';
import type { Branding } from '../../types/gopilot';

interface LoginProps {
    prefix: string;
    branding: Branding;
}

const DEFAULT_AUTH_BG =
    'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85';

export default function AdminLogin({ prefix, branding }: LoginProps) {
    const [showPassword, setShowPassword] = useState(false);
    const [bgFailed, setBgFailed] = useState(false);
    const form = useForm({
        email: '',
        password: '',
        remember: true,
    });

    useEffect(() => {
        if (branding?.primaryColor) {
            document.documentElement.style.setProperty('--color-laravel', branding.primaryColor);
            document.documentElement.style.setProperty('--color-primary', branding.primaryColor);
        }
    }, [branding?.primaryColor]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(`${prefix}/login`);
    };

    const allErrors = Object.values(form.errors).filter(Boolean);
    const bgSrc = branding.loginBgUrl || DEFAULT_AUTH_BG;

    return (
        <>
            <Head title={`${branding.title} — Admin Login`} />

            <div className="grid min-h-screen bg-paper text-zinc-900 lg:grid-cols-12 dark:bg-night dark:text-zinc-100">
                {/* Left Voyager-style Full-Bleed Architectural Background Panel */}
                <div className="bg-grid relative hidden flex-col justify-between overflow-hidden bg-[#0B0D11] p-12 text-white lg:col-span-7 lg:flex xl:col-span-8">
                    {!bgFailed && (
                        <img
                            src={bgSrc}
                            alt=""
                            onError={() => setBgFailed(true)}
                            className="absolute inset-0 h-full w-full object-cover opacity-45"
                        />
                    )}
                    {/* Ambient radial glow + dark readability scrim */}
                    <div
                        className="absolute inset-0"
                        style={{
                            background:
                                'radial-gradient(circle at 18% 22%, rgba(232,78,49,0.22), transparent 48%), radial-gradient(circle at 82% 78%, rgba(0,173,216,0.16), transparent 46%), linear-gradient(to top, rgba(11,13,17,0.96) 0%, rgba(11,13,17,0.68) 55%, rgba(11,13,17,0.45) 100%)',
                        }}
                    />

                    {/* Top Brand Lockup */}
                    <div className="relative z-10 flex items-center gap-3">
                        {branding.logoUrl ? (
                            <img
                                src={branding.logoUrl}
                                alt={branding.title}
                                className="h-11 w-11 rounded-2xl object-cover ring-2 ring-white/15"
                            />
                        ) : (
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-laravel text-white shadow-lg shadow-laravel/25">
                                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                                </svg>
                            </span>
                        )}
                        <div>
                            <div className="text-base font-extrabold tracking-tight text-white">{branding.title}</div>
                            <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-laravel">
                                Admin Console
                            </div>
                        </div>
                    </div>

                    {/* Center/Bottom Editorial Copy */}
                    <div className="relative z-10 max-w-xl">
                        <span className="eyebrow">Laravel Go Admin Panel</span>
                        <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-white xl:text-5xl xl:leading-[1.1]">
                            Welcome to {branding.title} —{' '}
                            <span className="accent-serif text-laravel">the missing admin</span> for Laravel Go.
                        </h2>
                        <p className="mt-4 text-sm leading-relaxed text-zinc-300">{branding.description}</p>

                        <div className="mt-6 flex flex-wrap gap-2">
                            {['BREAD Builder', 'Database Manager', 'Media Library', 'Menu Builder', 'RBAC', 'Compass'].map(
                                (feat) => (
                                    <span
                                        key={feat}
                                        className="rounded-full border border-white/15 bg-white/8 px-3 py-1 font-mono text-[11px] font-semibold text-zinc-100 backdrop-blur-xs"
                                    >
                                        {feat}
                                    </span>
                                ),
                            )}
                        </div>
                    </div>

                    <div className="relative z-10 flex items-center justify-between font-mono text-xs text-zinc-400">
                        <span>Powered by Laravel Go &amp; GoPilot</span>
                        <span>Secure Session Auth</span>
                    </div>
                </div>

                {/* Right Login Sidebar */}
                <div className="flex flex-col justify-between border-t-4 border-laravel bg-paper p-6 sm:p-10 lg:col-span-5 lg:border-t-0 lg:border-l lg:border-zinc-200/80 xl:col-span-4 dark:bg-night-800 dark:lg:border-white/[0.08]">
                    <div className="flex items-center justify-between">
                        <a
                            href="/"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                        >
                            ← Back to site
                        </a>
                        <ThemeToggle />
                    </div>

                    <div className="mx-auto my-10 w-full max-w-sm">
                        <div className="mb-6">
                            <span className="eyebrow">Sign In Below</span>
                            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                                {branding.title} Console
                            </h1>
                            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                                Enter your administrator email and password.
                            </p>
                        </div>

                        {allErrors.length > 0 && (
                            <div className="mb-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
                                <ul className="space-y-1">
                                    {allErrors.map((err, i) => (
                                        <li key={i}>{err}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <form onSubmit={submit} className="space-y-4">
                            <div>
                                <label htmlFor="email" className="input-label">
                                    Email
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    required
                                    autoFocus
                                    autoComplete="email"
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    placeholder="admin@admin.com"
                                    className="input-field"
                                />
                            </div>

                            <div>
                                <label htmlFor="password" className="input-label">
                                    Password
                                </label>
                                <div className="relative mt-1.5">
                                    <input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        value={form.data.password}
                                        onChange={(e) => form.setData('password', e.target.value)}
                                        placeholder="••••••••"
                                        className="input-field mt-0 pr-14"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((v) => !v)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        className="absolute inset-y-0 right-3 inline-flex cursor-pointer items-center text-xs font-bold text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                                    >
                                        {showPassword ? 'Hide' : 'Show'}
                                    </button>
                                </div>
                            </div>

                            <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                                <input
                                    type="checkbox"
                                    checked={form.data.remember}
                                    onChange={(e) => form.setData('remember', e.target.checked)}
                                    className="h-4 w-4 rounded border-zinc-300 text-laravel focus:ring-laravel"
                                />
                                Remember me
                            </label>

                            <button type="submit" disabled={form.processing} className="btn-primary mt-2 w-full py-3">
                                {form.processing ? (
                                    <>
                                        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v3a5 5 0 0 0-5 5H4Z" />
                                        </svg>
                                        Logging in...
                                    </>
                                ) : (
                                    'Log In'
                                )}
                            </button>
                        </form>
                    </div>

                    <div className="text-center font-mono text-[11px] text-zinc-400 dark:text-zinc-500">
                        {branding.title} · Admin Console
                    </div>
                </div>
            </div>
        </>
    );
}
