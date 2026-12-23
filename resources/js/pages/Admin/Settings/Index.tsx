import { useState, type FormEvent } from 'react';
import { Head, router } from '@inertiajs/react';

import AdminLayout from '../../../layouts/AdminLayout';

interface SettingItem {
    id: number;
    key: string;
    display_name: string;
    value?: string | null;
    type: string;
    order: number;
    group: string;
}

interface SettingGroup {
    group: string;
    settings: SettingItem[];
}

interface SettingsIndexProps {
    prefix: string;
    groups: SettingGroup[];
    showDevTips?: boolean;
}

export default function SettingsIndex({ prefix, groups, showDevTips }: SettingsIndexProps) {
    const [activeGroup, setActiveGroup] = useState(groups[0]?.group || 'Site');
    const [values, setValues] = useState<Record<string, string>>(() => {
        const init: Record<string, string> = {};
        for (const g of groups) {
            for (const s of g.settings) {
                init[s.key] = s.value || '';
            }
        }
        return init;
    });

    const [newDisplay, setNewDisplay] = useState('');
    const [newKey, setNewKey] = useState('');
    const [newType, setNewType] = useState('text');
    const [newGroup, setNewGroup] = useState(activeGroup);

    const currentGroup = groups.find((g) => g.group === activeGroup) || groups[0];

    const saveAll = (e: FormEvent) => {
        e.preventDefault();
        router.put(`${prefix}/settings`, { values });
    };

    const addSetting = (e: FormEvent) => {
        e.preventDefault();
        router.post(
            `${prefix}/settings`,
            { display_name: newDisplay, key: newKey, type: newType, group: newGroup || activeGroup },
            {
                onSuccess: () => {
                    setNewDisplay('');
                    setNewKey('');
                },
            },
        );
    };

    return (
        <>
            <Head title="Settings — GoPilot" />

            <AdminLayout
                title="Settings & Branding"
                subtitle="Configure site metadata, admin colors, logos, and custom grouped settings."
            >
                {/* Group Pill Tabs */}
                <div className="mb-6 flex flex-wrap items-center gap-2">
                    {groups.map((g) => (
                        <button
                            key={g.group}
                            type="button"
                            onClick={() => {
                                setActiveGroup(g.group);
                                setNewGroup(g.group);
                            }}
                            className={`cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition ${
                                activeGroup === g.group
                                    ? 'bg-laravel text-white'
                                    : 'border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 dark:border-white/10 dark:bg-night-800 dark:text-zinc-300'
                            }`}
                        >
                            {g.group}
                        </button>
                    ))}
                </div>

                <form onSubmit={saveAll} className="surface space-y-5 p-6">
                    {(currentGroup?.settings || []).map((s) => (
                        <div key={s.id} className="border-b border-zinc-200/70 pb-5 last:border-b-0 last:pb-0 dark:border-white/5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <label className="input-label">{s.display_name}</label>
                                    {showDevTips && (
                                        <span className="mt-1 inline-block font-mono text-[11px] text-zinc-400">
                                            engine.Setting(ctx, &quot;{s.key}&quot;, &quot;&quot;)
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => router.post(`${prefix}/settings/${s.id}/move_up`)}
                                        className="btn-ghost px-2 py-1 text-xs"
                                    >
                                        ↑
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => router.post(`${prefix}/settings/${s.id}/move_down`)}
                                        className="btn-ghost px-2 py-1 text-xs"
                                    >
                                        ↓
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (confirm(`Delete setting "${s.display_name}"?`)) {
                                                router.delete(`${prefix}/settings/${s.id}`);
                                            }
                                        }}
                                        className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>

                            {s.type === 'color' ? (
                                <div className="mt-2 flex items-center gap-3">
                                    <input
                                        type="color"
                                        value={values[s.key] || '#E84E31'}
                                        onChange={(e) => setValues((p) => ({ ...p, [s.key]: e.target.value }))}
                                        className="h-10 w-14 cursor-pointer rounded-xl border border-zinc-300 bg-transparent p-1 dark:border-white/15"
                                    />
                                    <input
                                        type="text"
                                        value={values[s.key] || ''}
                                        onChange={(e) => setValues((p) => ({ ...p, [s.key]: e.target.value }))}
                                        className="input-field mt-0 max-w-44 font-mono"
                                    />
                                </div>
                            ) : s.type === 'text_area' || s.type === 'code_editor' ? (
                                <textarea
                                    rows={3}
                                    value={values[s.key] || ''}
                                    onChange={(e) => setValues((p) => ({ ...p, [s.key]: e.target.value }))}
                                    className="input-field font-mono text-xs"
                                />
                            ) : (
                                <input
                                    type="text"
                                    value={values[s.key] || ''}
                                    onChange={(e) => setValues((p) => ({ ...p, [s.key]: e.target.value }))}
                                    className="input-field"
                                />
                            )}
                        </div>
                    ))}

                    <div className="flex justify-end pt-2">
                        <button type="submit" className="btn-primary">
                            Save Settings
                        </button>
                    </div>
                </form>

                {/* Add New Setting Panel */}
                <form onSubmit={addSetting} className="surface-muted mt-6 p-6">
                    <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">+ Add New Setting</h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <label className="input-label">Display Name</label>
                            <input type="text" required value={newDisplay} onChange={(e) => setNewDisplay(e.target.value)} placeholder="Support Email" className="input-field" />
                        </div>
                        <div>
                            <label className="input-label">Key</label>
                            <input type="text" required value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="site.support_email" className="input-field font-mono" />
                        </div>
                        <div>
                            <label className="input-label">Type</label>
                            <select value={newType} onChange={(e) => setNewType(e.target.value)} className="input-field">
                                <option value="text">Text</option>
                                <option value="text_area">Text Area</option>
                                <option value="color">Color</option>
                                <option value="image">Image URL</option>
                                <option value="code_editor">Code</option>
                            </select>
                        </div>
                        <div>
                            <label className="input-label">Group</label>
                            <input type="text" value={newGroup} onChange={(e) => setNewGroup(e.target.value)} placeholder="Site" className="input-field" />
                        </div>
                    </div>
                    <div className="mt-4 flex justify-end">
                        <button type="submit" className="btn-secondary py-2 text-xs">
                            + Add Setting
                        </button>
                    </div>
                </form>
            </AdminLayout>
        </>
    );
}
