import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useEditorStore, type ActionResult } from '../editor/store';
import { CustomColorPicker } from './CustomColorPicker';

/** Tracks the error of the last commit so a control can show it under itself. */
export function useCommitError(): [string | null, (result: ActionResult) => void] {
  const [error, setError] = useState<string | null>(null);
  return [error, (result) => setError(result.ok ? null : result.error)];
}

export function Field({ label, error, children }: { label: string; error?: string | null; children: ReactNode }) {
  return (
    <div className="mb-4">
      <div className="mb-1.5 text-xs font-medium text-stone-600">{label}</div>
      {children}
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Accessible name and tooltip. */
  title: string;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | undefined;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="glass-segmented flex rounded-lg bg-stone-100 p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.title}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={`glass-segmented-option flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-transform duration-200 ease-out hover:scale-[1.03] active:scale-[0.97] ${
              active ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="group/slider flex items-center gap-3">
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 flex-1 cursor-pointer accent-orange-600 transition-transform duration-200 ease-out hover:scale-[1.02]"
      />
      <span className="w-7 text-right text-xs tabular-nums text-stone-500 transition-transform duration-200 ease-out group-hover/slider:scale-110">{value}</span>
    </div>
  );
}

const SWATCHES = [
  '#ffffff',
  '#f5f5f4',
  '#a8a29e',
  '#44403c',
  '#1c1917',
  '#ea580c',
  '#f59e0b',
  '#16a34a',
  '#0ea5e9',
  '#6366f1',
  '#ec4899',
  '#dc2626',
];

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | undefined;
  /** `undefined` clears the color. */
  onChange: (value: string | undefined) => void;
}) {
  const paletteEntries = Object.entries(useEditorStore((s) => s.project.designTokens?.colors) ?? {});
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-label={`${label} none`}
          title="None"
          onClick={() => onChange(undefined)}
          className={`h-6 w-6 cursor-pointer rounded-full border text-[10px] leading-none text-stone-400 transition-transform duration-200 ease-out hover:scale-115 active:scale-95 ${
            value === undefined ? 'border-orange-500 ring-2 ring-orange-200' : 'border-stone-300'
          }`}
        >
          ⌀
        </button>
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${label} ${c}`}
            title={c}
            onClick={() => onChange(c)}
            style={{ backgroundColor: c }}
            className={`h-6 w-6 cursor-pointer rounded-full border transition-transform duration-200 ease-out hover:scale-120 hover:shadow-md active:scale-95 ${
              value?.toLowerCase() === c ? 'border-orange-500 ring-2 ring-orange-200' : 'border-stone-300'
            }`}
          />
        ))}
        <CustomColorPicker label={label} value={value} ariaLabel={`${label} custom`} onChange={(hex) => onChange(hex)} />
      </div>
      {paletteEntries.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[10px] font-medium text-stone-400">Palette</span>
          {paletteEntries.map(([name, hex]) => (
            <button
              key={name}
              type="button"
              aria-label={`${label} app palette ${name}`}
              title={`${name} · ${hex}`}
              onClick={() => onChange(hex)}
              style={{ backgroundColor: hex }}
              className={`h-5 w-5 cursor-pointer rounded-full border transition-transform duration-200 ease-out hover:scale-120 hover:shadow-md active:scale-95 ${
                value?.toLowerCase() === hex.toLowerCase() ? 'border-orange-500 ring-2 ring-orange-200' : 'border-stone-300'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const inputClass =
  'w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 transition-all duration-200 ease-out hover:scale-[1.01] focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100';

export function TextField({
  label,
  value,
  multiline,
  onChange,
}: {
  label: string;
  value: string;
  multiline?: boolean;
  onChange: (value: string) => void;
}) {
  // Keep what the person typed even when it was rejected (e.g. an empty button title).
  const [draft, setDraft] = useState(value);
  const lastValue = useRef(value);
  useEffect(() => {
    if (value !== lastValue.current) {
      lastValue.current = value;
      setDraft(value);
    }
  }, [value]);

  const change = (text: string) => {
    setDraft(text);
    onChange(text);
  };

  return multiline ? (
    <textarea aria-label={label} rows={3} className={`${inputClass} resize-y`} value={draft} onChange={(e) => change(e.target.value)} />
  ) : (
    <input aria-label={label} className={inputClass} value={draft} onChange={(e) => change(e.target.value)} />
  );
}

export function IconButton({
  label,
  onClick,
  disabled,
  active,
  children,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-transform duration-200 ease-out enabled:hover:scale-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
        active ? 'bg-orange-100 text-orange-700' : 'text-stone-600'
      }`}
    >
      {children}
    </button>
  );
}

export function TabBar<T extends string>({
  label,
  value,
  tabs,
  onChange,
}: {
  label: string;
  value: T;
  tabs: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex border-b border-stone-200 px-2">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          onClick={() => onChange(t.value)}
          className={`-mb-px cursor-pointer border-b-2 px-3 py-2.5 text-sm font-medium transition-transform duration-200 ease-out hover:scale-[1.03] active:scale-95 ${
            t.value === value ? 'border-orange-600 text-stone-900' : 'border-transparent text-stone-500'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const sectionTitle = 'mb-2 text-[11px] font-semibold uppercase tracking-wider text-stone-400';
