import { useEffect, useState } from 'react';
import { Link2, Unlink2 } from 'lucide-react';
import { CustomColorPicker } from '../ui/CustomColorPicker';
import type { ActionResult } from './store';

interface BorderControlProps {
  style: Record<string, unknown>;
  onCommit: (patch: Record<string, unknown>) => ActionResult;
  showRadius?: boolean;
}

const WIDTH_SIDES = [
  { key: 'borderTopWidth', label: 'T', aria: 'Top border width' },
  { key: 'borderRightWidth', label: 'R', aria: 'Right border width' },
  { key: 'borderBottomWidth', label: 'B', aria: 'Bottom border width' },
  { key: 'borderLeftWidth', label: 'L', aria: 'Left border width' },
] as const;

const RADIUS_CORNERS = [
  { key: 'borderTopLeftRadius', label: 'TL', aria: 'Top-left border radius' },
  { key: 'borderTopRightRadius', label: 'TR', aria: 'Top-right border radius' },
  { key: 'borderBottomLeftRadius', label: 'BL', aria: 'Bottom-left border radius' },
  { key: 'borderBottomRightRadius', label: 'BR', aria: 'Bottom-right border radius' },
] as const;

function numOrZero(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}

function parseNumberDraft(raw: string): number | undefined | null {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const n = Number(trimmed);
  return Number.isNaN(n) ? null : n;
}

/**
 * Compact interactive Border control combining live preview, unified or per-corner
 * radius, unified or per-side width, and border color in one space-saving card.
 */
export function BorderControl({ style, onCommit, showRadius = true }: BorderControlProps) {
  const radius = style.borderRadius;
  const width = style.borderWidth;
  const color = typeof style.borderColor === 'string' ? style.borderColor : '';

  const [perSideWidth, setPerSideWidth] = useState(() =>
    WIDTH_SIDES.some((s) => style[s.key] !== undefined),
  );
  const [perCornerRadius, setPerCornerRadius] = useState(() =>
    RADIUS_CORNERS.some((c) => style[c.key] !== undefined),
  );

  const [radiusDraft, setRadiusDraft] = useState(radius === undefined ? '' : String(radius));
  const [widthDraft, setWidthDraft] = useState(width === undefined ? '' : String(width));
  const [activeTarget, setActiveTarget] = useState<string | null>(null);
  const [activeCorner, setActiveCorner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRadiusDraft(radius === undefined ? '' : String(radius));
  }, [radius]);

  useEffect(() => {
    setWidthDraft(width === undefined ? '' : String(width));
  }, [width]);

  const commit = (patch: Record<string, unknown>) => {
    const res = onCommit(patch);
    setError(res.ok ? null : res.error);
  };

  const applyUnifiedWidth = (val: number | undefined) => {
    commit({
      borderWidth: val,
      borderTopWidth: undefined,
      borderRightWidth: undefined,
      borderBottomWidth: undefined,
      borderLeftWidth: undefined,
    });
  };

  const applyUnifiedRadius = (val: number | undefined) => {
    commit({
      borderRadius: val,
      borderTopLeftRadius: undefined,
      borderTopRightRadius: undefined,
      borderBottomRightRadius: undefined,
      borderBottomLeftRadius: undefined,
    });
  };

  const startScrub = (
    e: React.PointerEvent,
    target: string,
    startVal: number,
    max: number,
    corner?: (typeof RADIUS_CORNERS)[number]['key'],
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    setActiveTarget(target);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      let delta = dx * 0.2;
      if (target === 'radius') {
        if (corner === 'borderTopLeftRadius') delta = (dx + dy) * 0.4;
        else if (corner === 'borderTopRightRadius') delta = (-dx + dy) * 0.4;
        else if (corner === 'borderBottomLeftRadius') delta = (dx - dy) * 0.4;
        else if (corner === 'borderBottomRightRadius') delta = (-dx - dy) * 0.4;
        else delta = (-dx + dy) * 0.4;
      }
      const next = Math.min(max, Math.max(0, Math.round(startVal + delta)));
      if (target === 'radius') {
        if (corner) {
          setPerCornerRadius(true);
          commit({ [corner]: next });
        } else {
          setRadiusDraft(String(next));
          applyUnifiedRadius(next);
        }
      } else {
        setWidthDraft(String(next));
        applyUnifiedWidth(next);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setActiveTarget(null);
      setActiveCorner(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const visualWidth = numOrZero(width);
  const wTop = numOrZero(style.borderTopWidth ?? width);
  const wRight = numOrZero(style.borderRightWidth ?? width);
  const wBottom = numOrZero(style.borderBottomWidth ?? width);
  const wLeft = numOrZero(style.borderLeftWidth ?? width);
  const anyWidth = Math.max(wTop, wRight, wBottom, wLeft) > 0;

  const rTL = Math.min(24, Math.max(0, numOrZero(style.borderTopLeftRadius ?? radius)));
  const rTR = Math.min(24, Math.max(0, numOrZero(style.borderTopRightRadius ?? radius)));
  const rBL = Math.min(24, Math.max(0, numOrZero(style.borderBottomLeftRadius ?? radius)));
  const rBR = Math.min(24, Math.max(0, numOrZero(style.borderBottomRightRadius ?? radius)));

  const previewBorderColor = color || 'rgba(255, 255, 255, 0.45)';
  const clampVisW = (w: number) => (anyWidth ? Math.min(8, Math.max(0, w)) : 1);

  return (
    <div className="mb-3 select-none">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-medium text-neutral-700">Border</span>
      </div>

      <div className="rounded-[14px] border border-white/20 bg-black/10 p-2.5">
        <div className="flex items-center gap-3">
          {/* Interactive live preview box */}
          <div
            onPointerDown={(e) => startScrub(e, 'width', visualWidth, 12)}
            title="Drag horizontally to adjust border width"
            className={`relative flex h-14 w-14 shrink-0 cursor-ew-resize items-center justify-center bg-white/[0.06] transition-shadow ${
              activeTarget === 'width' ? 'ring-2 ring-orange-400/70' : ''
            }`}
            style={{
              borderTopLeftRadius: `${rTL}px`,
              borderTopRightRadius: `${rTR}px`,
              borderBottomLeftRadius: `${rBL}px`,
              borderBottomRightRadius: `${rBR}px`,
              borderTopWidth: `${clampVisW(wTop)}px`,
              borderRightWidth: `${clampVisW(wRight)}px`,
              borderBottomWidth: `${clampVisW(wBottom)}px`,
              borderLeftWidth: `${clampVisW(wLeft)}px`,
              borderStyle: anyWidth ? 'solid' : 'dashed',
              borderColor: anyWidth ? previewBorderColor : 'rgba(255, 255, 255, 0.25)',
            }}
          >
            {showRadius &&
              (
                [
                  {
                    key: 'borderTopLeftRadius',
                    pos: '-left-1 -top-1 cursor-nwse-resize',
                    aria: 'Drag to adjust top-left border radius',
                    val: numOrZero(style.borderTopLeftRadius ?? radius),
                  },
                  {
                    key: 'borderTopRightRadius',
                    pos: '-right-1 -top-1 cursor-nesw-resize',
                    aria: 'Drag to adjust top-right border radius',
                    val: numOrZero(style.borderTopRightRadius ?? radius),
                  },
                  {
                    key: 'borderBottomLeftRadius',
                    pos: '-left-1 -bottom-1 cursor-nesw-resize',
                    aria: 'Drag to adjust bottom-left border radius',
                    val: numOrZero(style.borderBottomLeftRadius ?? radius),
                  },
                  {
                    key: 'borderBottomRightRadius',
                    pos: '-right-1 -bottom-1 cursor-nwse-resize',
                    aria: 'Drag to adjust bottom-right border radius',
                    val: numOrZero(style.borderBottomRightRadius ?? radius),
                  },
                ] as const
              ).map((dot) => {
                const active = activeTarget === 'radius' && (activeCorner === null || activeCorner === dot.key);
                return (
                  <button
                    key={dot.key}
                    type="button"
                    aria-label={dot.aria}
                    title={dot.aria}
                    onPointerDown={(e) => {
                      setActiveCorner(dot.key);
                      startScrub(e, 'radius', dot.val, 48, dot.key);
                    }}
                    className={`absolute h-2.5 w-2.5 rounded-full border border-white/85 bg-violet-400 shadow transition-transform hover:scale-125 ${dot.pos} ${
                      active ? 'scale-125 ring-2 ring-violet-300' : ''
                    }`}
                  />
                );
              })}
            <span className="pointer-events-none font-mono text-[9px] text-stone-400">
              {perSideWidth ? `${wTop}·${wRight}·${wBottom}·${wLeft}` : `${visualWidth}px`}
            </span>
          </div>

          {/* Compact numeric + color controls */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className={`grid gap-1.5 ${showRadius ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {/* Width + per-side toggle */}
              <div
                className={`flex items-center justify-between gap-1 rounded-lg border px-1.5 py-1 text-[11px] transition ${
                  activeTarget === 'width'
                    ? 'border-orange-400/70 bg-orange-500/10'
                    : 'border-white/15 bg-white/[0.05]'
                }`}
              >
                <span
                  onPointerDown={(e) => startScrub(e, 'width', visualWidth, 12)}
                  className="cursor-ew-resize text-stone-400"
                  title="Drag to adjust width"
                >
                  W
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Border width"
                  placeholder="0"
                  disabled={perSideWidth}
                  value={perSideWidth ? '·' : widthDraft}
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                    e.preventDefault();
                    const next = Math.min(12, Math.max(0, visualWidth + (e.key === 'ArrowUp' ? 1 : -1)));
                    setWidthDraft(String(next));
                    applyUnifiedWidth(next);
                  }}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setWidthDraft(raw);
                    const parsed = parseNumberDraft(raw);
                    if (parsed === null) setError('Enter a number');
                    else applyUnifiedWidth(parsed);
                  }}
                  className="glass-box-input w-7 bg-transparent text-right font-mono text-xs font-medium text-stone-700 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setPerSideWidth((prev) => !prev)}
                  title={perSideWidth ? 'Switch to single width' : 'Edit each side width separately'}
                  aria-label="Toggle per-side border width"
                  aria-pressed={perSideWidth}
                  className={`flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded transition ${
                    perSideWidth
                      ? 'bg-orange-500/25 text-orange-400'
                      : 'text-stone-400 hover:text-white'
                  }`}
                >
                  {perSideWidth ? <Unlink2 className="h-2.5 w-2.5" /> : <Link2 className="h-2.5 w-2.5" />}
                </button>
              </div>

              {/* Radius + per-corner toggle */}
              {showRadius && (
                <div
                  className={`flex items-center justify-between gap-1 rounded-lg border px-1.5 py-1 text-[11px] transition ${
                    activeTarget === 'radius'
                      ? 'border-violet-400/70 bg-violet-500/10'
                      : 'border-white/15 bg-white/[0.05]'
                  }`}
                >
                  <span
                    onPointerDown={(e) => startScrub(e, 'radius', numOrZero(radius), 48)}
                    className="cursor-ew-resize text-stone-400"
                    title="Drag to adjust radius"
                  >
                    R
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label="Border radius"
                    placeholder="0"
                    disabled={perCornerRadius}
                    value={perCornerRadius ? '·' : radiusDraft}
                    onKeyDown={(e) => {
                      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                      e.preventDefault();
                      const step = e.shiftKey ? 4 : 1;
                      const next = Math.min(
                        48,
                        Math.max(0, numOrZero(radius) + (e.key === 'ArrowUp' ? step : -step)),
                      );
                      setRadiusDraft(String(next));
                      applyUnifiedRadius(next);
                    }}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setRadiusDraft(raw);
                      const parsed = parseNumberDraft(raw);
                      if (parsed === null) setError('Enter a number');
                      else applyUnifiedRadius(parsed);
                    }}
                    className="glass-box-input w-7 bg-transparent text-right font-mono text-xs font-medium text-stone-700 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setPerCornerRadius((prev) => !prev)}
                    title={perCornerRadius ? 'Switch to single radius' : 'Edit each corner radius separately'}
                    aria-label="Toggle per-corner border radius"
                    aria-pressed={perCornerRadius}
                    className={`flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded transition ${
                      perCornerRadius
                        ? 'bg-violet-500/25 text-violet-300'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    {perCornerRadius ? <Unlink2 className="h-2.5 w-2.5" /> : <Link2 className="h-2.5 w-2.5" />}
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <CustomColorPicker
                label="Border color"
                value={color}
                ariaLabel="Border color picker"
                onChange={(hex) => commit({ borderColor: hex })}
              />
              <input
                type="text"
                aria-label="Border color"
                placeholder="#color"
                value={color}
                onChange={(e) => commit({ borderColor: e.target.value.trim() || undefined })}
                className="glass-box-input min-w-0 flex-1 rounded-lg border border-white/15 bg-white/[0.05] px-2 py-1 font-mono text-[11px] text-stone-700 focus:border-white/35 focus:outline-none"
              />
              {color && (
                <button
                  type="button"
                  onClick={() => commit({ borderColor: undefined })}
                  className="cursor-pointer text-[10px] text-stone-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Expanded per-side widths */}
        {perSideWidth && (
          <div className="mt-2 grid grid-cols-4 gap-1 border-t border-white/10 pt-2">
            {WIDTH_SIDES.map((s) => (
              <MiniNumberInput
                key={s.key}
                label={s.label}
                ariaLabel={s.aria}
                value={style[s.key] ?? width}
                max={12}
                onCommit={(val) => commit({ [s.key]: val })}
                onError={setError}
              />
            ))}
          </div>
        )}

        {/* Expanded per-corner radii */}
        {showRadius && perCornerRadius && (
          <div className="mt-2 grid grid-cols-4 gap-1 border-t border-white/10 pt-2">
            {RADIUS_CORNERS.map((c) => (
              <MiniNumberInput
                key={c.key}
                label={c.label}
                ariaLabel={c.aria}
                value={style[c.key] ?? radius}
                max={48}
                onCommit={(val) => commit({ [c.key]: val })}
                onError={setError}
              />
            ))}
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function MiniNumberInput({
  label,
  ariaLabel,
  value,
  max,
  onCommit,
  onError,
}: {
  label: string;
  ariaLabel: string;
  value: unknown;
  max: number;
  onCommit: (val: number | undefined) => void;
  onError: (msg: string | null) => void;
}) {
  const [draft, setDraft] = useState(value === undefined ? '' : String(value));

  useEffect(() => {
    setDraft(value === undefined ? '' : String(value));
  }, [value]);

  return (
    <label className="flex items-center justify-between gap-0.5 rounded-md border border-white/15 bg-white/[0.05] px-1.5 py-0.5 text-[10px]">
      <span className="text-stone-400">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        placeholder="0"
        value={draft}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          const next = Math.min(max, Math.max(0, numOrZero(value) + (e.key === 'ArrowUp' ? 1 : -1)));
          setDraft(String(next));
          onError(null);
          onCommit(next);
        }}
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
        className="glass-box-input w-7 bg-transparent text-right font-mono text-[11px] text-stone-700 focus:outline-none"
      />
    </label>
  );
}
