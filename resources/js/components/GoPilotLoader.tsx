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
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-paper/80 backdrop-blur-xs transition-opacity dark:bg-night/80"
        >
            <div className="relative flex items-center justify-center">
                {loaderUrl ? (
                    <img
                        src={loaderUrl}
                        alt="Loading"
                        className="h-14 w-14 animate-spin rounded-2xl object-contain"
                    />
                ) : (
                    <div className="relative flex h-16 w-16 items-center justify-center">
                        {/* Outer spinning accent ring */}
                        <span className="absolute inset-0 animate-spin rounded-full border-4 border-laravel/20 border-t-laravel" />
                        {/* Inner GoPilot shield emblem */}
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-laravel text-white shadow-lg shadow-laravel/30">
                            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                            </svg>
                        </span>
                    </div>
                )}
            </div>
            <span className="mt-3 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400">
                Loading...
            </span>
        </div>
    );
}
