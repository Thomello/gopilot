import { useEffect, useState } from 'react';

export function useTheme() {
    const [dark, setDark] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        const stored =
            window.localStorage.getItem('gopilot-theme') || window.localStorage.getItem('theme');
        if (stored === 'dark') return true;
        if (stored === 'light') return false;
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    });

    useEffect(() => {
        const root = document.documentElement;
        if (dark) {
            root.classList.add('dark');
            root.style.colorScheme = 'dark';
            window.localStorage.setItem('gopilot-theme', 'dark');
            window.localStorage.setItem('theme', 'dark');
        } else {
            root.classList.remove('dark');
            root.style.colorScheme = 'light';
            window.localStorage.setItem('gopilot-theme', 'light');
            window.localStorage.setItem('theme', 'light');
        }
    }, [dark]);

    return { dark, toggle: () => setDark((d) => !d) };
}
