import { useEffect, useRef, type DependencyList, type RefObject } from 'react';
import LocomotiveScroll, { type ILocomotiveScrollOptions } from 'locomotive-scroll';

export interface UseLocomotiveScrollOptions {
  /** Whether smooth scrolling is active for this container. Defaults to true. */
  enabled?: boolean;
  /** Scroll axis. Defaults to 'vertical'. */
  orientation?: 'vertical' | 'horizontal';
  /** Interpolation factor (0-1). Lower feels silkier. Defaults to 0.1. */
  lerp?: number;
  /** Wheel speed multiplier. Defaults to 0.9. */
  wheelMultiplier?: number;
  /** CSS selector for nested regions that should keep native wheel/touch handling. */
  preventSelector?: string;
  /** Optional dependency list that triggers a dimension resize without recreating the instance. */
  resizeDeps?: DependencyList;
}

const DEFAULT_PREVENT_SELECTOR = '[data-lenis-prevent], .flow-builder, textarea, pre';

function canUseLocomotiveScroll(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia !== 'function') return false;
  if (typeof IntersectionObserver === 'undefined' || typeof ResizeObserver === 'undefined') return false;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Attaches Locomotive Scroll (Lenis-backed smooth inertia + [data-scroll] visibility triggers)
 * to a scrollable container element.
 */
export function useLocomotiveScroll<T extends HTMLElement = HTMLDivElement>(
  containerRef: RefObject<T | null>,
  options: UseLocomotiveScrollOptions = {},
  deps: DependencyList = [],
): RefObject<LocomotiveScroll | null> {
  const {
    enabled = true,
    orientation = 'vertical',
    lerp = 0.1,
    wheelMultiplier = 0.9,
    preventSelector = DEFAULT_PREVENT_SELECTOR,
    resizeDeps = [],
  } = options;

  const instanceRef = useRef<LocomotiveScroll | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!enabled || !el || !canUseLocomotiveScroll()) {
      instanceRef.current = null;
      return;
    }

    const contentEl = (el.firstElementChild as HTMLElement | null) ?? el;

    const scrollOptions: ILocomotiveScrollOptions = {
      autoStart: true,
      lenisOptions: {
        wrapper: el,
        content: contentEl,
        eventsTarget: el,
        orientation,
        gestureOrientation: orientation,
        smoothWheel: true,
        lerp,
        wheelMultiplier,
        allowNestedScroll: true,
        naiveDimensions: true,
        overscroll: true,
        autoResize: true,
        prevent: (node) => Boolean(preventSelector && node.closest(preventSelector)),
      },
    };

    const instance = new LocomotiveScroll(scrollOptions);
    instanceRef.current = instance;

    return () => {
      instanceRef.current = null;
      instance.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, enabled, orientation, lerp, wheelMultiplier, preventSelector, ...deps]);

  useEffect(() => {
    if (!instanceRef.current) return;
    const raf = requestAnimationFrame(() => {
      instanceRef.current?.resize();
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, resizeDeps);

  return instanceRef;
}
