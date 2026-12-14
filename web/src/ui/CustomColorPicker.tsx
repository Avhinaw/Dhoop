import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Pipette, Plus, X } from 'lucide-react';
import { useEditorStore } from '../editor/store';

const HEX6 = /^#[0-9a-fA-F]{6}$/;

const THEME_ACCENTS = [
  '#8b5cf6',
  '#ec4899',
  '#d9ff5c',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#f8fafc',
  '#111827',
];

interface Hsv {
  /** 0..360 */
  h: number;
  /** 0..100 */
  s: number;
  /** 0..100 */
  v: number;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function hexToHsv(hex: string): Hsv {
  const clean = HEX6.test(hex) ? hex.slice(1) : '8b5cf6';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return { h, s, v };
}

function hsvToHex({ h, s, v }: Hsv): string {
  const sNorm = clamp(s, 0, 100) / 100;
  const vNorm = clamp(v, 0, 100) / 100;
  const c = vNorm * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = vNorm - c;

  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Theme-matched glassmorphic custom color selector with 2D saturation/brightness
 * pad, hue spectrum bar, hex input, and quick theme accents.
 */
export function CustomColorPicker({
  label,
  value,
  ariaLabel,
  onChange,
}: {
  label: string;
  value: string | undefined;
  ariaLabel?: string;
  onChange: (hex: string) => void;
}) {
  const designTokens = useEditorStore((s) => s.project.designTokens);
  const updateProjectFoundation = useEditorStore((s) => s.updateProjectFoundation);
  const paletteEntries = Object.entries(designTokens?.colors ?? {});

  const validHex = value && HEX6.test(value) ? value : '#8b5cf6';
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(validHex));
  const [hexDraft, setHexDraft] = useState(validHex);
  const [paletteName, setPaletteName] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = 240;
    const height = popoverRef.current?.offsetHeight || 390;
    const margin = 12;

    const maxLeft = Math.max(margin, window.innerWidth - width - margin);
    const left = clamp(rect.right - width, margin, maxLeft);

    const fitsBelow = rect.bottom + 8 + height <= window.innerHeight - margin;
    const top = fitsBelow
      ? rect.bottom + 8
      : Math.max(margin, rect.top - height - 8);

    setCoords({ top, left });
  }, []);

  useEffect(() => {
    if (value && HEX6.test(value)) {
      setHsv(hexToHsv(value));
      setHexDraft(value);
    }
  }, [value]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const commitHsv = (next: Hsv) => {
    setHsv(next);
    const hex = hsvToHex(next);
    setHexDraft(hex);
    onChange(hex);
  };

  const updateSvFromPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const s = clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100);
    const v = clamp((1 - (e.clientY - rect.top) / rect.height) * 100, 0, 100);
    commitHsv({ ...hsv, s, v });
  };

  const updateHueFromPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const h = clamp(((e.clientX - rect.left) / rect.width) * 360, 0, 359.9);
    commitHsv({ ...hsv, h });
  };

  const handleHexInput = (text: string) => {
    setHexDraft(text);
    const normalized = text.startsWith('#') ? text : `#${text}`;
    if (HEX6.test(normalized)) {
      setHsv(hexToHsv(normalized));
      onChange(normalized.toLowerCase());
    }
  };

  const saveToPalette = () => {
    const existing = designTokens?.colors ?? {};
    let key = paletteName.trim();
    if (!key) {
      let idx = paletteEntries.length + 1;
      while (existing[`color-${idx}`]) idx += 1;
      key = `color-${idx}`;
    }
    updateProjectFoundation({
      designTokens: {
        colors: { ...existing, [key]: validHex.toLowerCase() },
        spacing: designTokens?.spacing ?? {},
        radii: designTokens?.radii ?? {},
        typography: designTokens?.typography ?? {},
      },
    });
    setPaletteName('');
  };

  const removeFromPalette = (key: string) => {
    const nextColors = { ...(designTokens?.colors ?? {}) };
    delete nextColors[key];
    updateProjectFoundation({
      designTokens: {
        colors: nextColors,
        spacing: designTokens?.spacing ?? {},
        radii: designTokens?.radii ?? {},
        typography: designTokens?.typography ?? {},
      },
    });
  };

  const portalTarget = rootRef.current?.closest('.glass-app') ?? document.body;

  const popover = open ? (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`${label} color selector`}
      style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
      className="glass-color-popover fixed z-[200] w-60 rounded-2xl border border-white/20 p-3 shadow-2xl"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wide text-white/90">{label}</span>
        <button
          type="button"
          aria-label="Close color selector"
          onClick={() => setOpen(false)}
          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-white/70 transition-transform duration-200 ease-out hover:scale-110 active:scale-95"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>

      {/* 2D Saturation / Brightness pad */}
      <div
        role="slider"
        aria-label={`${label} saturation and brightness`}
        aria-valuetext={`Saturation ${Math.round(hsv.s)}%, Brightness ${Math.round(hsv.v)}%`}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateSvFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) updateSvFromPointer(e);
        }}
        className="glass-color-pad relative mb-3 h-32 w-full cursor-crosshair overflow-hidden rounded-xl border border-white/20 shadow-inner select-none touch-none"
        style={{
          backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
          backgroundImage:
            'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)',
        }}
      >
        <div
          className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.45)] transition-transform duration-75"
          style={{
            left: `${hsv.s}%`,
            top: `${100 - hsv.v}%`,
            backgroundColor: validHex,
          }}
        />
      </div>

      {/* Hue spectrum bar */}
      <div
        role="slider"
        aria-label={`${label} hue`}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateHueFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) updateHueFromPointer(e);
        }}
        className="relative mb-3 h-3 w-full cursor-pointer rounded-full border border-white/20 shadow-inner select-none touch-none"
        style={{
          background:
            'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
        }}
      >
        <div
          className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md"
          style={{
            left: `${(hsv.h / 360) * 100}%`,
            backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
          }}
        />
      </div>

      {/* Hex readout + input */}
      <div className="mb-2.5 flex items-center gap-2">
        <span
          className="glass-color-preview h-7 w-7 shrink-0 rounded-lg border border-white/25 shadow-inner"
          style={{ backgroundColor: validHex }}
        />
        <input
          type="text"
          aria-label={`${label} hex`}
          value={hexDraft}
          onChange={(e) => handleHexInput(e.target.value)}
          placeholder="#8b5cf6"
          className="w-full rounded-lg border border-white/20 bg-black/30 px-2 py-1 font-mono text-xs text-white focus:outline-none"
        />
      </div>

      {/* Theme-matched accent swatches */}
      <div className="mb-3 flex items-center justify-between gap-1">
        {THEME_ACCENTS.map((accent) => (
          <button
            key={accent}
            type="button"
            aria-label={`${label} theme ${accent}`}
            title={accent}
            onClick={() => {
              const next = hexToHsv(accent);
              setHsv(next);
              setHexDraft(accent);
              onChange(accent);
            }}
            className={`h-5 w-5 cursor-pointer rounded-full border border-white/30 transition-transform duration-200 ease-out hover:scale-120 active:scale-95 ${
              validHex.toLowerCase() === accent ? 'ring-2 ring-[#d9ff5c]' : ''
            }`}
            style={{ backgroundColor: accent }}
          />
        ))}
      </div>

      {/* App-wide custom color palette */}
      <div className="border-t border-white/15 pt-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-white/70">
            App palette
          </span>
          <span className="text-[10px] text-white/50">{paletteEntries.length} saved</span>
        </div>
        {paletteEntries.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {paletteEntries.map(([name, hex]) => (
              <div key={name} className="group/swatch relative">
                <button
                  type="button"
                  aria-label={`${label} palette ${name}`}
                  title={`${name} · ${hex}`}
                  onClick={() => {
                    if (HEX6.test(hex)) {
                      setHsv(hexToHsv(hex));
                      setHexDraft(hex);
                    }
                    onChange(hex);
                  }}
                  className={`h-5 w-5 cursor-pointer rounded-full border border-white/35 transition-transform duration-200 ease-out hover:scale-120 active:scale-95 ${
                    validHex.toLowerCase() === hex.toLowerCase() ? 'ring-2 ring-[#d9ff5c]' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
                <button
                  type="button"
                  aria-label={`Remove palette color ${name}`}
                  title={`Remove ${name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFromPalette(name);
                  }}
                  className="absolute -top-1 -right-1 hidden h-3.5 w-3.5 cursor-pointer items-center justify-center rounded-full bg-black/80 text-[9px] text-white group-hover/swatch:flex hover:scale-110"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            aria-label={`${label} palette name`}
            value={paletteName}
            onChange={(e) => setPaletteName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                saveToPalette();
              }
            }}
            placeholder="Palette name (optional)"
            className="min-w-0 flex-1 rounded-lg border border-white/20 bg-black/30 px-2 py-1 text-[11px] text-white placeholder:text-white/40 focus:outline-none"
          />
          <button
            type="button"
            aria-label={`Save ${label} to app palette`}
            title="Save current color to app palette"
            onClick={saveToPalette}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-white/15 px-2 py-1 text-[11px] font-medium text-white transition-transform duration-200 ease-out hover:scale-105 active:scale-95"
          >
            <Plus className="h-3 w-3" aria-hidden />
            Save
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel ?? `${label} custom`}
        aria-expanded={open}
        title="Custom color"
        onClick={() => setOpen((prev) => !prev)}
        className="glass-color-trigger inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-2 text-[11px] font-medium text-stone-700 shadow-sm transition-transform duration-200 ease-out hover:scale-105 active:scale-95"
      >
        <span
          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/40 shadow-inner"
          style={{
            background: value && HEX6.test(value)
              ? value
              : 'conic-gradient(from 0deg, #8b5cf6, #ec4899, #f59e0b, #10b981, #0ea5e9, #8b5cf6)',
          }}
        />
        <Pipette className="h-3 w-3 opacity-75" aria-hidden />
      </button>

      {popover && createPortal(popover, portalTarget)}
    </div>
  );
}
