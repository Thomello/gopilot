import { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';

import GoPilotIcon, { GOPILOT_ICONS } from '../../../components/GoPilotIcon';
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
}

type CompassTab = 'diagnostics' | 'icons' | 'commands' | 'logs' | 'audit';

function getXSRFToken(): string {
    if (typeof document === 'undefined') return '';
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

const COMPASS_COMMANDS = [
    { id: 'seed:core', title: 'Re-seed Core RBAC & Settings', desc: 'Ensures default roles, permissions, menus, and settings exist.' },
    { id: 'storage:check', title: 'Check Media Storage Health', desc: 'Verifies storage/app/public directory, file count, and disk usage.' },
    { id: 'db:tables', title: 'List Database Tables', desc: 'Prints every database table and its column count.' },
    { id: 'bread:list', title: 'List BREAD Resources', desc: 'Shows all registered BREAD data types and their admin URLs.' },
    { id: 'audit:clear', title: 'Clear Audit Logs', desc: 'Empties the admin_audit_logs table.' },
];

export default function CompassIndex({
    prefix,
    diagnostics,
    logFiles,
    activeLog,
    logContent,
    auditLogs,
}: CompassProps) {
    const [tab, setTab] = useState<CompassTab>(() => {
        if (typeof window !== 'undefined') {
            const h = window.location.hash.replace('#', '');
            if (h === 'icons' || h === 'fonts') return 'icons';
            if (h === 'commands') return 'commands';
            if (h === 'logs') return 'logs';
            if (h === 'audit') return 'audit';
        }
        return 'diagnostics';
    });

    const [iconSearch, setIconSearch] = useState('');
    const [iconCategory, setIconCategory] = useState('All');
    const [copied, setCopied] = useState('');
    const [deleteLogTarget, setDeleteLogTarget] = useState<string | null>(null);
    const [runningCmd, setRunningCmd] = useState('');
    const [cmdOutput, setCmdOutput] = useState('');

    const runCommand = async (cmdId: string) => {
        setRunningCmd(cmdId);
        setCmdOutput(`$ gopilot ${cmdId}\nRunning...`);
        try {
            const token = getXSRFToken();
            const res = await fetch(`${prefix}/compass/command`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { 'X-XSRF-TOKEN': token } : {}),
                },
                body: JSON.stringify({ command: cmdId }),
            });
            const data = (await res.json()) as { output?: string };
            setCmdOutput(`$ gopilot ${cmdId}\n${data.output || 'Done.'}`);
        } catch {
            setCmdOutput(`$ gopilot ${cmdId}\nError executing command.`);
        } finally {
            setRunningCmd('');
        }
    };

    useEffect(() => {
        const onHash = () => {
            const h = window.location.hash.replace('#', '');
            if (h === 'icons' || h === 'fonts') setTab('icons');
            else if (h === 'logs') setTab('logs');
            else if (h === 'audit') setTab('audit');
        };
        window.addEventListener('hashchange', onHash);
        return () => window.removeEventListener('hashchange', onHash);
    }, []);

    const selectTab = (next: CompassTab) => {
        setTab(next);
        if (typeof window !== 'undefined') {
            window.history.replaceState(null, '', `#${next}`);
        }
    };

    const copyIcon = (name: string) => {
        void navigator.clipboard?.writeText(name);
        setCopied(name);
        setTimeout(() => setCopied(''), 1500);
    };

    const categories = ['All', ...Array.from(new Set(GOPILOT_ICONS.map((i) => i.category)))];
    const filteredIcons = GOPILOT_ICONS.filter((i) => {
        const matchCat = iconCategory === 'All' || i.category === iconCategory;
        const matchSearch = iconSearch.trim()
            ? i.name.toLowerCase().includes(iconSearch.toLowerCase()) ||
              i.category.toLowerCase().includes(iconSearch.toLowerCase())
            : true;
        return matchCat && matchSearch;
    });

    const confirmDeleteLog = () => {
        if (!deleteLogTarget) return;
        router.delete(`${prefix}/compass/logs/${encodeURIComponent(deleteLogTarget)}`, {
            onSuccess: () => setDeleteLogTarget(null),
        });
    };

    return (
        <>
            <Head title="Compass — GoPilot" />

            <AdminLayout
                title="Compass & Developer Ops"
                subtitle="System diagnostics, 46+ built-in GoPilot icons, application logs, and audit trail."
            >
                {/* Voyager-style Pill Tabs */}
                <div className="mb-6 flex flex-wrap gap-2">
                    {(
                        [
                            ['diagnostics', 'Resources & Diagnostics'],
                            ['icons', `Icons (${GOPILOT_ICONS.length})`],
                            ['commands', 'Commands'],
                            ['logs', `Logs (${logFiles.length})`],
                            ['audit', `Audit Trail (${auditLogs.length})`],
                        ] as const
                    ).map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => selectTab(id)}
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

                {/* Tab 1: Diagnostics & Resources */}
                {tab === 'diagnostics' && (
                    <div className="space-y-6">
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

                        <div className="grid gap-4 md:grid-cols-2">
                            <a
                                href="https://github.com/Thomello/gopilot"
                                target="_blank"
                                rel="noreferrer"
                                className="surface group flex items-center justify-between p-6 transition hover:border-laravel"
                            >
                                <div>
                                    <span className="eyebrow">Open Source</span>
                                    <h3 className="mt-1 text-base font-extrabold text-zinc-900 group-hover:text-laravel dark:text-white">
                                        GoPilot Repository &amp; Docs ↗
                                    </h3>
                                    <p className="mt-1 text-xs text-zinc-500">
                                        github.com/Thomello/gopilot — releases, skills, and customization guides.
                                    </p>
                                </div>
                                <GoPilotIcon icon="rocket" className="h-7 w-7 text-laravel" />
                            </a>

                            <button
                                type="button"
                                onClick={() => selectTab('icons')}
                                className="surface group flex cursor-pointer items-center justify-between p-6 text-left transition hover:border-gopher"
                            >
                                <div>
                                    <span className="eyebrow text-gopher">Visual Reference</span>
                                    <h3 className="mt-1 text-base font-extrabold text-zinc-900 group-hover:text-gopher dark:text-white">
                                        Browse All {GOPILOT_ICONS.length} GoPilot Icons →
                                    </h3>
                                    <p className="mt-1 text-xs text-zinc-500">
                                        Click any icon to copy its name for Menu Builder or BREAD Builder.
                                    </p>
                                </div>
                                <GoPilotIcon icon="compass" className="h-7 w-7 text-gopher" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Tab 2: Visual 46-Icon Browser (Voyager #fonts equivalent) */}
                {tab === 'icons' && (
                    <div className="space-y-4">
                        <div className="surface flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                                {categories.map((cat) => (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => setIconCategory(cat)}
                                        className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold transition ${
                                            iconCategory === cat
                                                ? 'bg-laravel text-white'
                                                : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 dark:border-white/10 dark:bg-night-700 dark:text-zinc-300'
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                            <input
                                type="search"
                                value={iconSearch}
                                onChange={(e) => setIconSearch(e.target.value)}
                                placeholder="Search icons..."
                                className="input-field mt-0 w-48 py-1.5 text-xs"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                            {filteredIcons.map((item) => (
                                <button
                                    key={item.name}
                                    type="button"
                                    onClick={() => copyIcon(item.name)}
                                    className={`surface group flex cursor-pointer flex-col items-center justify-center gap-2.5 p-4 text-center transition ${
                                        copied === item.name
                                            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                                            : 'hover:border-laravel'
                                    }`}
                                >
                                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-800 transition group-hover:bg-laravel/10 group-hover:text-laravel dark:bg-night-700 dark:text-zinc-100">
                                        <GoPilotIcon icon={item.name} className="h-5 w-5" />
                                    </span>
                                    <span className="w-full truncate font-mono text-[11px] font-bold text-zinc-900 dark:text-white">
                                        {item.name}
                                    </span>
                                    <span
                                        className={`text-[10px] font-bold ${
                                            copied === item.name ? 'text-emerald-600' : 'text-zinc-400 group-hover:text-laravel'
                                        }`}
                                    >
                                        {copied === item.name ? 'Copied ✓' : 'Click to copy'}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Tab: Commands Runner */}
                {tab === 'commands' && (
                    <div className="grid gap-6 lg:grid-cols-12">
                        <div className="space-y-3 lg:col-span-5">
                            {COMPASS_COMMANDS.map((cmd) => (
                                <div key={cmd.id} className="surface flex items-center justify-between gap-3 p-4">
                                    <div className="min-w-0">
                                        <div className="font-mono text-xs font-extrabold text-laravel">{cmd.id}</div>
                                        <div className="mt-0.5 text-xs font-bold text-zinc-900 dark:text-white">{cmd.title}</div>
                                        <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">{cmd.desc}</div>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={runningCmd !== ''}
                                        onClick={() => void runCommand(cmd.id)}
                                        className="btn-primary shrink-0 py-1.5 text-xs"
                                    >
                                        {runningCmd === cmd.id ? 'Running...' : 'Run'}
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="surface overflow-hidden lg:col-span-7">
                            <div className="border-b border-zinc-200/80 px-5 py-3 font-mono text-xs font-bold text-zinc-700 dark:border-white/[0.08] dark:text-zinc-300">
                                Command Output
                            </div>
                            <pre className="min-h-[340px] max-h-[520px] overflow-auto bg-night-900 p-5 font-mono text-xs leading-relaxed text-emerald-300">
                                {cmdOutput || '// Click "Run" on any command on the left to execute it safely.'}
                            </pre>
                        </div>
                    </div>
                )}

                {/* Tab 3: Application Logs */}
                {tab === 'logs' && (
                    <div className="grid gap-6 lg:grid-cols-4">
                        <div className="surface space-y-2 p-4">
                            <div className="input-label px-2">Log Files</div>
                            {logFiles.length === 0 ? (
                                <p className="px-2 text-xs text-zinc-400">No .log files found in storage/logs.</p>
                            ) : (
                                logFiles.map((f) => (
                                    <div key={f.name} className="flex items-center justify-between gap-2">
                                        <Link
                                            href={`${prefix}/compass?log=${encodeURIComponent(f.name)}#logs`}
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
                                            onClick={() => setDeleteLogTarget(f.name)}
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

                {/* Tab 4: Audit Trail */}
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
                                {auditLogs.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-5 py-8 text-center text-zinc-400">
                                            No audit events recorded yet.
                                        </td>
                                    </tr>
                                ) : (
                                    auditLogs.map((a) => (
                                        <tr key={a.id}>
                                            <td className="px-5 py-3.5 font-mono font-bold text-laravel">{a.action}</td>
                                            <td className="px-5 py-3.5 font-mono">{a.resource}</td>
                                            <td className="px-5 py-3.5 font-mono text-zinc-500">{a.record_id || '—'}</td>
                                            <td className="px-5 py-3.5 font-mono text-zinc-500">{a.ip_address || '—'}</td>
                                            <td className="px-5 py-3.5 font-mono text-zinc-500">{a.created_at}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Delete Log Modal */}
                {deleteLogTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete Log &ldquo;{deleteLogTarget}&rdquo;?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500">This log file will be permanently removed.</p>
                            <div className="mt-6 flex justify-end gap-2">
                                <button type="button" onClick={() => setDeleteLogTarget(null)} className="btn-secondary py-2 text-xs">
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDeleteLog}
                                    className="cursor-pointer rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Delete Log
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
