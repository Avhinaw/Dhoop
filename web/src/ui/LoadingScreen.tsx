import dhoopWordmark from '../assets/Dhoop Builder Sunset Logo_withou.webp';
import dhoopMark from '../assets/Dhoop_logo.webp';

export type LoadingScreenVariant = 'fullscreen' | 'overlay' | 'skeleton' | 'pill';

export interface LoadingScreenProps {
  variant?: LoadingScreenVariant;
  title?: string;
  subtitle?: string;
  /** Number of skeleton cards to render when variant="skeleton" */
  count?: number;
  className?: string;
}

/**
 * Theme-matched glassmorphic loading screen, overlay, skeleton grid, and status pill.
 * Uses the Dhoop sunset wordmark at its natural aspect ratio for full/overlay screens
 * and the square Dhoop mark for compact pills and headers.
 */
export function LoadingScreen({
  variant = 'overlay',
  title = 'Loading Dhoop…',
  subtitle = 'Preparing your workspace',
  count = 3,
  className = '',
}: LoadingScreenProps) {
  if (variant === 'pill') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`glass-loader-card inline-flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-medium text-stone-100 ${className}`}
      >
        <img
          src={dhoopMark}
          alt=""
          aria-hidden="true"
          className="h-4 w-4 shrink-0 rounded object-contain"
        />
        <span className="glass-loader-ring h-3.5 w-3.5 shrink-0 rounded-full" aria-hidden="true" />
        <span>{title}</span>
      </div>
    );
  }

  if (variant === 'skeleton') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={title}
        className={`space-y-4 ${className}`}
      >
        <div className="flex items-center gap-2.5 text-xs font-medium text-stone-300">
          <span className="glass-loader-ring h-4 w-4 shrink-0 rounded-full" aria-hidden="true" />
          <span>{title}</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: count }).map((_, index) => (
            <div
              key={index}
              className="glass-loader-card flex flex-col justify-between rounded-2xl p-4"
            >
              <div className="space-y-2.5">
                <div className="glass-skeleton-block h-4 w-2/3 rounded-md" />
                <div className="glass-skeleton-block h-3 w-1/2 rounded-md" />
                <div className="glass-skeleton-block h-2.5 w-1/3 rounded-md" />
              </div>
              <div className="mt-5 flex gap-2">
                <div className="glass-skeleton-block h-7 w-16 rounded-lg" />
                <div className="glass-skeleton-block h-7 w-20 rounded-lg" />
                <div className="glass-skeleton-block h-7 w-16 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const isFullscreen = variant === 'fullscreen';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        isFullscreen ? 'fixed inset-0 z-[120]' : 'absolute inset-0 z-40'
      } glass-loader-backdrop flex items-center justify-center p-4 ${className}`}
    >
      <div className="glass-loader-card animate-modal-enter relative flex w-full max-w-sm flex-col items-center overflow-hidden rounded-3xl px-8 py-9 text-center">
        <div
          className="glass-loader-orb pointer-events-none absolute -top-14 h-40 w-56 rounded-full blur-2xl"
          aria-hidden="true"
        />

        <img
          src={dhoopWordmark}
          alt="Dhoop Builder"
          className="relative mb-6 h-11 w-auto max-w-[200px] object-contain drop-shadow-[0_4px_16px_rgba(255,138,76,0.25)]"
        />

        <div
          className="glass-shimmer-track mb-5 h-1 w-48 rounded-full"
          aria-hidden="true"
        >
          <div className="glass-shimmer-bar rounded-full" />
        </div>

        <p className="text-sm font-semibold tracking-tight text-white">{title}</p>
        {subtitle && (
          <p className="mt-1 text-xs text-stone-300/80">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
