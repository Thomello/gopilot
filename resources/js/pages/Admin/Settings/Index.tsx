import { useState, type FormEvent } from 'react';
import { Head, router } from '@inertiajs/react';

import MediaManager, { type MediaItem } from '../../../components/MediaManager';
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

    // Collapsible "+ New Setting" panel (Voyager style)
    const [showNewPanel, setShowNewPanel] = useState(false);
    const [newDisplay, setNewDisplay] = useState('');
    const [newKey, setNewKey] = useState('');
    const [newType, setNewType] = useState('text');
    const [newGroup, setNewGroup] = useState(activeGroup);
    const [newDetails, setNewDetails] = useState('');

    // Media Picker modal for image settings
    const [mediaPickerKey, setMediaPickerKey] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<SettingItem | null>(null);
    const [saving, setSaving] = useState(false);

    const currentGroup = groups.find((g) => g.group === activeGroup) || groups[0];

    const saveAll = (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        router.put(
            `${prefix}/settings`,
            { values },
            {
                onSuccess: () => {
                    router.reload({ only: ['branding'] });
                },
                onFinish: () => setSaving(false),
            },
        );
    };

    const addSetting = (e: FormEvent) => {
        e.preventDefault();
        router.post(
            `${prefix}/settings`,
            {
                display_name: newDisplay,
                key: newKey,
                type: newType,
                group: newGroup || activeGroup,
                details: newDetails,
            },
            {
                onSuccess: () => {
                    setNewDisplay('');
                    setNewKey('');
                    setNewDetails('');
                    setShowNewPanel(false);
                },
            },
        );
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`${prefix}/settings/${deleteTarget.id}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    };

    const handleMediaPicked = (picked: MediaItem[]) => {
        if (mediaPickerKey && picked[0]) {
            setValues((prev) => ({ ...prev, [mediaPickerKey]: picked[0].path }));
        }
        setMediaPickerKey(null);
    };

    return (
        <>
            <Head title="Settings — GoPilot" />

            <AdminLayout
                title="Settings & Branding"
                subtitle="Configure site metadata, admin colors, logos, login backgrounds, and custom settings."
                actions={
                    <button
                        type="button"
                        onClick={() => setShowNewPanel((o) => !o)}
                        className="btn-secondary py-2 text-xs"
                    >
                        {showNewPanel ? 'Close New Setting' : '+ New Setting'}
                    </button>
                }
            >
                {/* Collapsible Add New Setting Panel */}
                {showNewPanel && (
                    <form onSubmit={addSetting} className="surface mb-6 p-6">
                        <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">Create a New Setting</h2>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                                <label className="input-label">Display Name</label>
                                <input
                                    type="text"
                                    required
                                    value={newDisplay}
                                    onChange={(e) => setNewDisplay(e.target.value)}
                                    placeholder="Support Email"
                                    className="input-field"
                                />
                            </div>
                            <div>
                                <label className="input-label">Key</label>
                                <input
                                    type="text"
                                    required
                                    value={newKey}
                                    onChange={(e) => setNewKey(e.target.value)}
                                    placeholder="site.support_email"
                                    className="input-field font-mono"
                                />
                            </div>
                            <div>
                                <label className="input-label">Type</label>
                                <select value={newType} onChange={(e) => setNewType(e.target.value)} className="input-field">
                                    <option value="text">Text</option>
                                    <option value="text_area">Text Area</option>
                                    <option value="color">Color Picker</option>
                                    <option value="image">Image (Media Picker)</option>
                                    <option value="checkbox">Checkbox</option>
                                    <option value="code_editor">Code / JSON</option>
                                </select>
                            </div>
                            <div>
                                <label className="input-label">Group Tab</label>
                                <input
                                    type="text"
                                    value={newGroup}
                                    onChange={(e) => setNewGroup(e.target.value)}
                                    placeholder="Site"
                                    className="input-field"
                                />
                            </div>
                        </div>
                        <div className="mt-4 flex justify-end gap-2">
                            <button type="button" onClick={() => setShowNewPanel(false)} className="btn-secondary py-2 text-xs">
                                Cancel
                            </button>
                            <button type="submit" className="btn-primary py-2 text-xs">
                                + Add Setting
                            </button>
                        </div>
                    </form>
                )}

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
                            {g.group} ({g.settings.length})
                        </button>
                    ))}
                </div>

                {/* Active Group Settings Form */}
                <form onSubmit={saveAll} className="surface space-y-6 p-6">
                    {(currentGroup?.settings || []).map((s, idx) => (
                        <div
                            key={s.id}
                            className="border-b border-zinc-200/70 pb-6 last:border-b-0 last:pb-0 dark:border-white/5"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <label className="text-sm font-extrabold text-zinc-900 dark:text-white">
                                        {s.display_name}
                                    </label>
                                    {showDevTips && (
                                        <code className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                                            engine.Setting(ctx, &quot;{s.key}&quot;, &quot;&quot;)
                                        </code>
                                    )}
                                </div>

                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => router.post(`${prefix}/settings/${s.id}/move_up`)}
                                        className="btn-ghost px-2 py-1 text-xs disabled:opacity-30"
                                    >
                                        ↑
                                    </button>
                                    <button
                                        type="button"
                                        disabled={idx === (currentGroup?.settings.length || 1) - 1}
                                        onClick={() => router.post(`${prefix}/settings/${s.id}/move_down`)}
                                        className="btn-ghost px-2 py-1 text-xs disabled:opacity-30"
                                    >
                                        ↓
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDeleteTarget(s)}
                                        className="cursor-pointer rounded-full bg-rose-500/10 px-3 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>

                            {s.type === 'color' ? (
                                <div className="mt-2.5 flex items-center gap-3">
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
                            ) : s.type === 'image' ? (
                                <div className="mt-2.5 space-y-3">
                                    {values[s.key] && (
                                        <div className="flex items-center gap-3">
                                            <img
                                                src={values[s.key]}
                                                alt={s.display_name}
                                                className="h-16 max-w-xs rounded-2xl border border-zinc-200 object-cover dark:border-white/10"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setValues((p) => ({ ...p, [s.key]: '' }));
                                                    router.put(`${prefix}/settings/${s.id}/delete_value`);
                                                }}
                                                className="cursor-pointer text-xs font-bold text-rose-500 hover:underline"
                                            >
                                                Clear image
                                            </button>
                                        </div>
                                    )}
                                    <div className="flex flex-wrap items-center gap-2">
                                        <input
                                            type="text"
                                            value={values[s.key] || ''}
                                            onChange={(e) => setValues((p) => ({ ...p, [s.key]: e.target.value }))}
                                            placeholder="/storage/logo.png or https://..."
                                            className="input-field mt-0 flex-1 font-mono text-xs"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setMediaPickerKey(s.key)}
                                            className="btn-secondary py-2 text-xs"
                                        >
                                            Pick from Media Library
                                        </button>
                                    </div>
                                </div>
                            ) : s.type === 'checkbox' ? (
                                <label className="mt-2.5 inline-flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                                    <input
                                        type="checkbox"
                                        checked={values[s.key] === '1' || values[s.key] === 'true'}
                                        onChange={(e) =>
                                            setValues((p) => ({ ...p, [s.key]: e.target.checked ? '1' : '0' }))
                                        }
                                        className="h-4 w-4 rounded text-laravel"
                                    />
                                    <span>{values[s.key] === '1' || values[s.key] === 'true' ? 'Enabled' : 'Disabled'}</span>
                                </label>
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
                        <button type="submit" disabled={saving} className="btn-primary">
                            {saving ? 'Saving...' : 'Save Settings'}
                        </button>
                    </div>
                </form>

                {/* Media Library Picker Modal */}
                {mediaPickerKey && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface max-h-[90vh] w-full max-w-5xl overflow-y-auto p-5">
                            <div className="mb-4 flex items-center justify-between">
                                <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                    Select Image from Media Library
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setMediaPickerKey(null)}
                                    className="btn-secondary py-1.5 text-xs"
                                >
                                    Close
                                </button>
                            </div>
                            <MediaManager prefix={prefix} selectionMode="single" onSelect={handleMediaPicked} />
                        </div>
                    </div>
                )}

                {/* Delete Setting Modal */}
                {deleteTarget && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/70 p-4 backdrop-blur-xs">
                        <div className="surface w-full max-w-md p-6">
                            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                                Delete Setting &ldquo;{deleteTarget.display_name}&rdquo;?
                            </h3>
                            <p className="mt-2 text-xs text-zinc-500">
                                Key <code className="font-mono">{deleteTarget.key}</code> will be permanently removed.
                            </p>
                            <div className="mt-6 flex justify-end gap-2">
                                <button type="button" onClick={() => setDeleteTarget(null)} className="btn-secondary py-2 text-xs">
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmDelete}
                                    className="cursor-pointer rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                                >
                                    Delete Setting
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AdminLayout>
        </>
    );
}
