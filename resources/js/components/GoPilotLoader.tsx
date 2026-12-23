export function GoPilotLoaderGraphic({
    loaderUrl,
    size = 'md',
}: {
    loaderUrl?: string;
    size?: 'sm' | 'md';
}) {
    const dim = size === 'sm' ? 'h-10 w-10' : 'h-16 w-16';
    const inner = size === 'sm' ? 'h-6 w-6 rounded-lg' : 'h-10 w-10 rounded-xl';
    const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-5 w-5';

    if (loaderUrl) {
        return (
            <img
                src={loaderUrl}
                alt="Loading"
                className={`${dim} animate-spin rounded-2xl object-contain`}
            />
        );
    }

    return (
        <div className={`relative flex ${dim} items-center justify-center`}>
            <span className="absolute inset-0 animate-spin rounded-full border-4 border-laravel/20 border-t-laravel" />
            <span
                className={`flex ${inner} items-center justify-center bg-laravel text-white shadow-lg shadow-laravel/30`}
            >
                <svg className={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                </svg>
            </span>
        </div>
    );
}

export default function GoPilotLoader({
    loaderUrl,
    visible,
}: {
    loaderUrl?: string;
    visible: boolean;
}) {
    if (!visible) return null;

    return (
        <div
            aria-label="Loading"
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-paper/85 backdrop-blur-xs transition-opacity dark:bg-night/85"
        >
            <GoPilotLoaderGraphic loaderUrl={loaderUrl} size="md" />
            <span className="mt-3 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Loading...
            </span>
        </div>
    );
}
