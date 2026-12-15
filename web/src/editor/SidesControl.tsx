import { useEffect, useRef, useState } from 'react';
import { Link2, Unlink2 } from 'lucide-react';
import type { ActionResult } from './store';

interface BoxSpacingControlProps {
  style: Record<string, unknown>;
  onCommit: (patch: Record<string, unknown>) => ActionResult;
}

type Prefix = 'margin' | 'padding';
type Side = 'Top' | 'Right' | 'Bottom' | 'Left';

const SIDES: readonly Side[] = ['Top', 'Right', 'Bottom', 'Left'];

function parseNumberDraft(raw: string): number | undefined | null {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const n = Number(trimmed);
  return Number.isNaN(n) ? null : n;
}

function hasDirectionalValues(style: Record<string, unknown>, prefix: Prefix): boolean {
  return (
    SIDES.some((s) => style[`${prefix}${s}`] !== undefined) ||
    style[`${prefix}Horizontal`] !== undefined ||
    style[`${prefix}Vertical`] !== undefined
  );
}

function effectiveSideValue(style: Record<string, unknown>, prefix: Prefix, side: Side): unknown {
  const key = `${prefix}${side}`;
  const axisKey = side === 'Top' || side === 'Bottom' ? `${prefix}Vertical` : `${prefix}Horizontal`;
  return style[key] ?? style[axisKey] ?? style[prefix];
}

function numOrZero(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}

/**
 * Interactive CSS Box Model control for Margin (outer ring) and Padding (inner ring).
 * Supports dragging any edge bar/value to scrub live, arrow-key nudging, or clicking to type.
 */
export function BoxSpacingControl({ style, onCommit }: BoxSpacingControlProps) {
  const [marginLinked, setMarginLinked] = useState(() => !hasDirectionalValues(style, 'margin'));
  const [paddingLinked, setPaddingLinked] = useState(() => !hasDirectionalValues(style, 'padding'));
  const [activeRing, setActiveRing] = useState<Prefix | null>(null);
  const [activeSide, setActiveSide] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const commitPatch = (patch: Record<string, unknown>) => {
    const res = onCommit(patch);
    setError(res.ok ? null : res.error);
  };

  const updateEdge = (prefix: Prefix, side: Side, linked: boolean, value: number | undefined) => {
    if (linked) {
      commitPatch({
        [prefix]: value,
        [`${prefix}Horizontal`]: undefined,
        [`${prefix}Vertical`]: undefined,
        [`${prefix}Top`]: undefined,
        [`${prefix}Right`]: undefined,
        [`${prefix}Bottom`]: undefined,
        [`${prefix}Left`]: undefined,
      });
    } else {
      commitPatch({
        [`${prefix}${side}`]: value,
        [`${prefix}Horizontal`]: undefined,
        [`${prefix}Vertical`]: undefined,
      });
    }
  };

  const mTop = effectiveSideValue(style, 'margin', 'Top');
  const mRight = effectiveSideValue(style, 'margin', 'Right');
  const mBottom = effectiveSideValue(style, 'margin', 'Bottom');
  const mLeft = effectiveSideValue(style, 'margin', 'Left');

  const pTop = effectiveSideValue(style, 'padding', 'Top');
  const pRight = effectiveSideValue(style, 'padding', 'Right');
  const pBottom = effectiveSideValue(style, 'padding', 'Bottom');
  const pLeft = effectiveSideValue(style, 'padding', 'Left');

  const paddingSum = numOrZero(pTop) + numOrZero(pRight) + numOrZero(pBottom) + numOrZero(pLeft);
  const coreScale = Math.max(0.84, 1 - paddingSum * 0.0011);

  return (
    <div className="mb-3 select-none">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-medium text-neutral-700">Spacing</span>
      </div>

      {/* Outer ring: Margin */}
      <div
        className={`relative rounded-[16px] border border-dashed p-1.5 transition-all duration-150 ${
          activeRing === 'margin'
            ? 'border-orange-400/75 bg-orange-500/12 shadow-[0_0_0_1px_rgba(251,146,60,0.25)]'
            : 'border-white/20 bg-black/10'
        }`}
      >
        {/* Top-left label & top-right link icon */}
        <span className="pointer-events-none absolute left-2.5 top-1.5 text-[9px] font-semibold uppercase tracking-wider text-stone-400">
          M
        </span>
        <button
          type="button"
          onClick={() => setMarginLinked((prev) => !prev)}
          title={marginLinked ? 'Linked: edits all margin sides' : 'Unlinked: edits single margin side'}
          aria-label={marginLinked ? 'Unlink margin sides' : 'Link all margin sides'}
          aria-pressed={marginLinked}
          className={`absolute right-1.5 top-1 z-10 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md transition ${marginLinked
            ? 'bg-orange-500/20 text-orange-500 hover:bg-orange-500/30'
            : 'text-stone-400 hover:bg-white/15 hover:text-stone-900'
            }`}
        >
          {marginLinked ? <Link2 className="h-3 w-3" /> : <Unlink2 className="h-3 w-3" />}
        </button>

        {/* 3x3 Geometric Grid for Margin */}
        <div className="grid grid-cols-[34px_1fr_34px] items-center gap-0.5">
          <div />
          <div className="flex justify-center">
            <InteractiveEdge
              side="Top"
              ariaLabel="Margin top"
              value={mTop}
              accent="orange"
              isHighlighted={activeRing === 'margin' && (marginLinked || activeSide === 'marginTop')}
              onActiveChange={(on) => {
                setActiveRing(on ? 'margin' : null);
                setActiveSide(on ? 'marginTop' : null);
              }}
              onCommit={(val) => updateEdge('margin', 'Top', marginLinked, val)}
              onError={setError}
            />
          </div>
          <div />

          <InteractiveEdge
            side="Left"
            ariaLabel="Margin left"
            value={mLeft}
            accent="orange"
            isHighlighted={activeRing === 'margin' && (marginLinked || activeSide === 'marginLeft')}
            onActiveChange={(on) => {
              setActiveRing(on ? 'margin' : null);
              setActiveSide(on ? 'marginLeft' : null);
            }}
            onCommit={(val) => updateEdge('margin', 'Left', marginLinked, val)}
            onError={setError}
          />

          {/* Inner ring: Padding */}
          <div
            className={`relative rounded-[12px] border p-1.5 transition-all duration-150 ${
              activeRing === 'padding'
                ? 'border-violet-400/80 bg-violet-500/14 shadow-[0_0_0_1px_rgba(167,139,250,0.3)]'
                : 'border-white/20 bg-white/[0.06]'
            }`}
          >
            <span className="pointer-events-none absolute left-2 top-1 text-[9px] font-semibold uppercase tracking-wider text-stone-400">
              P
            </span>
            <button
              type="button"
              onClick={() => setPaddingLinked((prev) => !prev)}
              title={paddingLinked ? 'Linked: edits all padding sides' : 'Unlinked: edits single padding side'}
              aria-label={paddingLinked ? 'Unlink padding sides' : 'Link all padding sides'}
              aria-pressed={paddingLinked}
              className={`absolute right-1 top-1 z-10 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md transition ${paddingLinked
                ? 'bg-violet-500/20 text-violet-500 hover:bg-violet-500/30'
                : 'text-stone-400 hover:bg-white/15 hover:text-stone-900'
                }`}
            >
              {paddingLinked ? <Link2 className="h-3 w-3" /> : <Unlink2 className="h-3 w-3" />}
            </button>

            {/* 3x3 Geometric Grid for Padding */}
            <div className="grid grid-cols-[32px_1fr_32px] items-center gap-0.5">
              <div />
              <div className="flex justify-center">
                <InteractiveEdge
                  side="Top"
                  ariaLabel="Padding top"
                  value={pTop}
                  accent="violet"
                  isHighlighted={activeRing === 'padding' && (paddingLinked || activeSide === 'paddingTop')}
                  onActiveChange={(on) => {
                    setActiveRing(on ? 'padding' : null);
                    setActiveSide(on ? 'paddingTop' : null);
                  }}
                  onCommit={(val) => updateEdge('padding', 'Top', paddingLinked, val)}
                  onError={setError}
                />
              </div>
              <div />

              <InteractiveEdge
                side="Left"
                ariaLabel="Padding left"
                value={pLeft}
                accent="violet"
                isHighlighted={activeRing === 'padding' && (paddingLinked || activeSide === 'paddingLeft')}
                onActiveChange={(on) => {
                  setActiveRing(on ? 'padding' : null);
                  setActiveSide(on ? 'paddingLeft' : null);
                }}
                onCommit={(val) => updateEdge('padding', 'Left', paddingLinked, val)}
                onError={setError}
              />

              <div
                className="flex h-7 items-center justify-center rounded-md border border-white/15 bg-black/10 transition-transform duration-150"
                style={{ transform: `scale(${coreScale})` }}
              >
                <div className="h-1.5 w-5 rounded-full bg-white/30" />
              </div>

              <InteractiveEdge
                side="Right"
                ariaLabel="Padding right"
                value={pRight}
                accent="violet"
                isHighlighted={activeRing === 'padding' && (paddingLinked || activeSide === 'paddingRight')}
                onActiveChange={(on) => {
                  setActiveRing(on ? 'padding' : null);
                  setActiveSide(on ? 'paddingRight' : null);
                }}
                onCommit={(val) => updateEdge('padding', 'Right', paddingLinked, val)}
                onError={setError}
              />

              <div />
              <div className="flex justify-center">
                <InteractiveEdge
                  side="Bottom"
                  ariaLabel="Padding bottom"
                  value={pBottom}
                  accent="violet"
                  isHighlighted={activeRing === 'padding' && (paddingLinked || activeSide === 'paddingBottom')}
                  onActiveChange={(on) => {
                    setActiveRing(on ? 'padding' : null);
                    setActiveSide(on ? 'paddingBottom' : null);
                  }}
                  onCommit={(val) => updateEdge('padding', 'Bottom', paddingLinked, val)}
                  onError={setError}
                />
              </div>
              <div />
            </div>
          </div>

          <InteractiveEdge
            side="Right"
            ariaLabel="Margin right"
            value={mRight}
            accent="orange"
            isHighlighted={activeRing === 'margin' && (marginLinked || activeSide === 'marginRight')}
            onActiveChange={(on) => {
              setActiveRing(on ? 'margin' : null);
              setActiveSide(on ? 'marginRight' : null);
            }}
            onCommit={(val) => updateEdge('margin', 'Right', marginLinked, val)}
            onError={setError}
          />

          <div />
          <div className="flex justify-center">
            <InteractiveEdge
              side="Bottom"
              ariaLabel="Margin bottom"
              value={mBottom}
              accent="orange"
              isHighlighted={activeRing === 'margin' && (marginLinked || activeSide === 'marginBottom')}
              onActiveChange={(on) => {
                setActiveRing(on ? 'margin' : null);
                setActiveSide(on ? 'marginBottom' : null);
              }}
              onCommit={(val) => updateEdge('margin', 'Bottom', marginLinked, val)}
              onError={setError}
            />
          </div>
          <div />
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function InteractiveEdge({
  side,
  ariaLabel,
  value,
  accent,
  isHighlighted,
  onActiveChange,
  onCommit,
  onError,
}: {
  side: Side;
  ariaLabel: string;
  value: unknown;
  accent: 'orange' | 'violet';
  isHighlighted: boolean;
  onActiveChange: (active: boolean) => void;
  onCommit: (val: number | undefined) => void;
  onError: (msg: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(value === undefined ? '' : String(value));
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    setDraft(value === undefined ? '' : String(value));
  }, [value]);

  const isHorizontal = side === 'Left' || side === 'Right';
  const cursorClass = isHorizontal ? 'cursor-ew-resize' : 'cursor-ns-resize';

  const activePillClass =
    accent === 'orange'
      ? isHighlighted
        ? 'bg-orange-500/25 ring-1 ring-orange-400/60'
        : 'hover:bg-orange-500/15'
      : isHighlighted
        ? 'bg-violet-500/25 ring-1 ring-violet-400/60'
        : 'hover:bg-violet-500/15';

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (document.activeElement === inputRef.current) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const startVal = numOrZero(value);
    let moved = false;

    setDragging(true);
    onActiveChange(true);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;

      const delta =
        side === 'Top'
          ? -dy
          : side === 'Bottom'
            ? dy
            : side === 'Left'
              ? -dx
              : dx;
      const next = Math.max(0, Math.round(startVal + delta * 0.5));
      setDraft(String(next));
      onError(null);
      onCommit(next);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDragging(false);
      onActiveChange(false);
      if (!moved) {
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const step = e.shiftKey ? 4 : 1;
    const cur = numOrZero(value);
    const next = Math.max(0, e.key === 'ArrowUp' ? cur + step : cur - step);
    setDraft(String(next));
    onError(null);
    onCommit(next);
  };

  return (
    <div
      onPointerDown={onPointerDown}
      onMouseEnter={() => onActiveChange(true)}
      onMouseLeave={() => {
        if (!dragging) onActiveChange(false);
      }}
      onDoubleClick={() => {
        setDraft('');
        onError(null);
        onCommit(undefined);
      }}
      title="Drag to adjust, click to type, double-click to clear"
      className={`flex items-center justify-center rounded-md px-0.5 transition-all duration-150 ${cursorClass} ${activePillClass}`}
    >
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        placeholder="0"
        value={draft}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          const parsed = parseNumberDraft(raw);
          if (parsed === null) onError('Enter a number');
          else {
            onError(null);
            onCommit(parsed);
          }
        }}
        className={`glass-box-input h-5 w-7 rounded-md border border-transparent bg-transparent text-center font-mono text-[11px] font-semibold text-stone-700 transition focus:bg-white/20 focus:outline-none ${cursorClass}`}
      />
    </div>
  );
}
