import { useEffect, useState } from 'react';

export function useTheme() {
    const [dark, setDark] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        const stored = window.localStorage.getItem('gopilot-theme');
        if (stored === 'dark') return true;
        if (stored === 'light') return false;
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    });

    useEffect(() => {
        const root = document.documentElement;
        if (dark) {
            root.classList.add('dark');
            window.localStorage.setItem('gopilot-theme', 'dark');
        } else {
            root.classList.remove('dark');
            window.localStorage.setItem('gopilot-theme', 'light');
        }
    }, [dark]);

    return { dark, toggle: () => setDark((d) => !d) };
}
