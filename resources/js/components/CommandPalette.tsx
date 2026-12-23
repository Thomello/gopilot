import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';

import GoPilotIcon from './GoPilotIcon';
import type { BreadNavItem, MenuNode } from '../types/gopilot';

interface CommandItem {
    id: string;
    label: string;
    group: string;
    href: string;
    icon?: string;
}

interface CommandPaletteProps {
    prefix: string;
    adminMenu: MenuNode[];
    breadNav: BreadNavItem[];
}

export default function CommandPalette({ prefix, adminMenu, breadNav }: CommandPaletteProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [activeIdx, setActiveIdx] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setOpen((prev) => !prev);
            } else if (e.key === 'Escape') {
                setOpen(false);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    useEffect(() => {
        if (open) {
            setQuery('');
            setActiveIdx(0);
            setTimeout(() => inputRef.current?.focus(), 20);
        }
    }, [open]);

    const allItems = useMemo<CommandItem[]>(() => {
        const out: CommandItem[] = [];
        const seen = new Set<string>();
        const push = (item: CommandItem) => {
            if (!item.href || seen.has(item.href)) return;
            seen.add(item.href);
            out.push(item);
        };

        const walkMenu = (nodes: MenuNode[]) => {
            for (const n of nodes) {
                const href = n.url ? (n.url.startsWith('/') || n.url.startsWith('http') ? n.url : `${prefix}/${n.url}`) : '';
                if (href && href !== '#') {
                    push({ id: `m-${n.id}`, label: n.title, group: 'Navigation', href, icon: n.icon_class || 'link' });
                }
                if (n.children) walkMenu(n.children);
            }
        };
        walkMenu(adminMenu);

        for (const dt of breadNav) {
            push({
                id: `b-${dt.id}`,
                label: dt.display_name_plural,
                group: 'BREAD Resources',
                href: `${prefix}/r/${dt.slug}`,
                icon: dt.icon || 'layers',
            });
        }

        push({ id: 'q-profile', label: 'My Profile & Avatar', group: 'Quick Actions', href: `${prefix}/profile`, icon: 'user' });
        push({ id: 'q-new-table', label: 'Create Database Table', group: 'Quick Actions', href: `${prefix}/database/create`, icon: 'database' });
        push({ id: 'q-new-user', label: 'Add New User', group: 'Quick Actions', href: `${prefix}/users/create`, icon: 'users' });
        push({ id: 'q-new-role', label: 'Create New Role', group: 'Quick Actions', href: `${prefix}/roles/create`, icon: 'shield' });
        push({ id: 'q-icons', label: 'Browse GoPilot Icons', group: 'Quick Actions', href: `${prefix}/compass#icons`, icon: 'compass' });
        push({ id: 'q-commands', label: 'Run Compass Commands', group: 'Quick Actions', href: `${prefix}/compass#commands`, icon: 'terminal' });

        return out;
    }, [adminMenu, breadNav, prefix]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return allItems.slice(0, 12);
        return allItems
            .filter(
                (i) =>
                    i.label.toLowerCase().includes(q) ||
                    i.group.toLowerCase().includes(q) ||
                    i.href.toLowerCase().includes(q),
            )
            .slice(0, 12);
    }, [allItems, query]);

    const go = (item: CommandItem) => {
        setOpen(false);
        if (item.href.startsWith('http')) {
            window.open(item.href, '_blank', 'noreferrer');
        } else {
            router.visit(item.href);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="hidden h-9 cursor-pointer items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-500 transition hover:border-zinc-400 hover:text-zinc-900 md:inline-flex dark:border-white/[0.12] dark:bg-night-800 dark:text-zinc-400 dark:hover:border-white/25 dark:hover:bg-night-700 dark:hover:text-white"
            >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                </svg>
                <span>Quick Jump</span>
                <kbd className="rounded-md border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-600 dark:border-white/10 dark:bg-night-900 dark:text-zinc-400">
                    Ctrl K
                </kbd>
            </button>

            {open &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-[12vh]"
                        onClick={() => setOpen(false)}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="surface w-full max-w-lg overflow-hidden shadow-[0_24px_60px_-12px_rgba(0,0,0,0.45)] ring-1 ring-zinc-900/10 dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9)] dark:ring-white/15"
                        >
                            <div className="flex items-center gap-3 border-b border-zinc-200/80 px-4 py-3 dark:border-white/[0.08]">
                                <svg className="h-4 w-4 shrink-0 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="11" cy="11" r="8" />
                                    <path d="m21 21-4.3-4.3" />
                                </svg>
                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={query}
                                    onChange={(e) => {
                                        setQuery(e.target.value);
                                        setActiveIdx(0);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'ArrowDown') {
                                            e.preventDefault();
                                            setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
                                        } else if (e.key === 'ArrowUp') {
                                            e.preventDefault();
                                            setActiveIdx((i) => Math.max(0, i - 1));
                                        } else if (e.key === 'Enter' && filtered[activeIdx]) {
                                            e.preventDefault();
                                            go(filtered[activeIdx]);
                                        }
                                    }}
                                    placeholder="Jump to any page, BREAD resource, or action..."
                                    className="w-full bg-transparent text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder-zinc-500"
                                />
                                <kbd className="hidden rounded-md border border-zinc-200 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline dark:border-white/10">
                                    ESC
                                </kbd>
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    aria-label="Close quick jump"
                                    className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
                                >
                                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                        <path d="M18 6 6 18M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>

                            <div className="max-h-80 overflow-y-auto p-2">
                                {filtered.length === 0 ? (
                                    <p className="py-8 text-center text-xs text-zinc-400">No matching destinations.</p>
                                ) : (
                                    filtered.map((item, idx) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onMouseEnter={() => setActiveIdx(idx)}
                                            onClick={() => go(item)}
                                            className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left text-xs transition ${
                                                idx === activeIdx
                                                    ? 'bg-laravel/12 text-laravel dark:bg-laravel/20 dark:text-white'
                                                    : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/[0.05]'
                                            }`}
                                        >
                                            <span className="flex items-center gap-3 min-w-0">
                                                <GoPilotIcon icon={item.icon} className="h-4 w-4 shrink-0 opacity-80" />
                                                <span className="truncate font-bold">{item.label}</span>
                                            </span>
                                            <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                                                {item.group}
                                            </span>
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>,
                    document.body,
                )}
        </>
    );
}
