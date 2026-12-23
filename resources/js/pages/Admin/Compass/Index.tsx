import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface CompassProps {
    prefix: string;
    diagnostics: {
        goVersion: string;
        laravelVersion: string;
        gopilotVersion: string;
        os: string;
        goroutines: number;
        allocMB: number;
        appEnv: string;
    };
    logFiles: Array<{ name: string; size: number; last_modified: number }>;
    activeLog: string;
    logContent: string;
    auditLogs: Array<{
        id: number;
        action: string;
        resource: string;
        record_id?: string | null;
        ip_address?: string | null;
        created_at: string;
    }>;
    icons: string[];
}

export default function CompassIndex({
    prefix,
    diagnostics,
    logFiles,
    activeLog,
    logContent,
    auditLogs,
    icons,
}: CompassProps) {
    const [tab, setTab] = useState<'diagnostics' | 'logs' | 'audit' | 'icons'>('diagnostics');
    const [copied, setCopied] = useState('');

    const copyIcon = (name: string) => {
        void navigator.clipboard?.writeText(name);
        setCopied(name);
        setTimeout(() => setCopied(''), 1500);
    };

    return (
        <>
            <Head title="Compass — GoPilot" />

            <AdminLayout
                title="Compass & Developer Ops"
                subtitle="System diagnostics, application logs, audit trail, and built-in icon reference."
            >
                {/* Pill Tabs */}
                <div className="mb-6 flex flex-wrap gap-2">
                    {(
                        [
                            ['diagnostics', 'Diagnostics'],
                            ['logs', `Logs (${logFiles.length})`],
                            ['audit', `Audit Trail (${auditLogs.length})`],
                            ['icons', 'Icons'],
                        ] as const
                    ).map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => setTab(id)}
                            className={`cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition ${
                                tab === id
                                    ? 'bg-laravel text-white'
                                    : 'border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 dark:border-white/10 dark:bg-night-800 dark:text-zinc-300'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {tab === 'diagnostics' && (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {[
                            ['GoPilot Version', `v${diagnostics.gopilotVersion}`],
                            ['Laravel Go Version', diagnostics.laravelVersion],
                            ['Go Runtime', diagnostics.goVersion],
                            ['Platform', diagnostics.os],
                            ['Environment', diagnostics.appEnv],
                            ['Goroutines / Memory', `${diagnostics.goroutines} · ${diagnostics.allocMB.toFixed(1)} MB`],
                        ].map(([label, val]) => (
                            <div key={label} className="surface p-5">
                                <div className="input-label">{label}</div>
                                <div className="mt-2 font-mono text-lg font-extrabold text-zinc-900 dark:text-white">
                                    {val}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {tab === 'logs' && (
                    <div className="grid gap-6 lg:grid-cols-4">
                        <div className="surface p-4 space-y-2">
                            <div className="input-label px-2">Log Files</div>
                            {logFiles.length === 0 ? (
                                <p className="px-2 text-xs text-zinc-400">No .log files found in storage/logs.</p>
                            ) : (
                                logFiles.map((f) => (
                                    <div key={f.name} className="flex items-center justify-between gap-2">
                                        <Link
                                            href={`${prefix}/compass?log=${encodeURIComponent(f.name)}`}
                                            className={`truncate rounded-xl px-2.5 py-1.5 font-mono text-xs ${
                                                activeLog === f.name
                                                    ? 'bg-laravel/15 font-bold text-laravel'
                                                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/5'
                                            }`}
                                        >
                                            {f.name}
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (confirm(`Delete ${f.name}?`)) {
                                                    router.delete(`${prefix}/compass/logs/${encodeURIComponent(f.name)}`);
                                                }
                                            }}
                                            className="cursor-pointer text-[11px] font-bold text-rose-500 hover:underline"
                                        >
                                            Del
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="surface overflow-hidden lg:col-span-3">
                            <div className="border-b border-zinc-200/80 px-5 py-3 font-mono text-xs font-bold dark:border-white/10">
                                {activeLog || 'No log selected'}
                            </div>
                            <pre className="max-h-[540px] overflow-auto bg-night p-5 font-mono text-xs leading-relaxed text-zinc-200">
                                {logContent || 'Log file is empty.'}
                            </pre>
                        </div>
                    </div>
                )}

                {tab === 'audit' && (
                    <div className="surface overflow-hidden">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-zinc-200/80 bg-zinc-50/80 font-bold uppercase tracking-wider text-zinc-500 dark:border-white/10 dark:bg-white/[0.02]">
                                <tr>
                                    <th className="px-5 py-3.5">Action</th>
                                    <th className="px-5 py-3.5">Resource</th>
                                    <th className="px-5 py-3.5">Record</th>
                                    <th className="px-5 py-3.5">IP</th>
                                    <th className="px-5 py-3.5">Time</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/5">
                                {auditLogs.map((a) => (
                                    <tr key={a.id}>
                                        <td className="px-5 py-3.5 font-mono font-bold text-laravel">{a.action}</td>
                                        <td className="px-5 py-3.5 font-mono">{a.resource}</td>
                                        <td className="px-5 py-3.5 font-mono text-zinc-500">{a.record_id || '—'}</td>
                                        <td className="px-5 py-3.5 font-mono text-zinc-500">{a.ip_address || '—'}</td>
                                        <td className="px-5 py-3.5 font-mono text-zinc-500">{a.created_at}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {tab === 'icons' && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-7">
                        {icons.map((name) => (
                            <button
                                key={name}
                                type="button"
                                onClick={() => copyIcon(name)}
                                className="surface flex cursor-pointer flex-col items-center justify-center gap-2 p-4 text-center transition hover:border-laravel"
                            >
                                <span className="font-mono text-xs font-bold text-zinc-900 dark:text-white">{name}</span>
                                <span className="text-[10px] font-semibold text-laravel">
                                    {copied === name ? 'Copied!' : 'Click to copy'}
                                </span>
                            </button>
                        ))}
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
