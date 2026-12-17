import { useEffect, useId, useRef, useState } from 'react';
import { CustomColorPicker } from '../ui/CustomColorPicker';
import { FontFamilyPicker } from './FontFamilyPicker';
import { useEditorStore, type ActionResult } from './store';

export type FieldKind = 'text' | 'multiline' | 'number' | 'size' | 'color' | 'boolean' | 'select' | 'font';

interface FieldInputProps {
  label: string;
  kind: FieldKind;
  /** Current value in the tree; only read when the field mounts. */
  value: unknown;
  options?: readonly string[];
  /** Pass `undefined` to clear the value. */
  onCommit: (value: unknown) => ActionResult;
}

const inputClass =
  'w-full rounded border border-neutral-300 bg-white px-2 py-1 text-sm transition-all duration-200 ease-out hover:scale-[1.01] focus:border-blue-500 focus:outline-none';

/** Turns the text a person typed into the value to store, or an error message. */
function parseDraft(kind: FieldKind, draft: string): { value: unknown } | { error: string } {
  if (kind === 'text' || kind === 'multiline') return { value: draft };
  const trimmed = draft.trim();
  if (trimmed === '') return { value: undefined };
  if (kind === 'color' || kind === 'font') return { value: trimmed };
  if (kind === 'size' && trimmed.endsWith('%')) return { value: trimmed };
  const n = Number(trimmed);
  return Number.isNaN(n) ? { error: kind === 'size' ? 'Enter a number or a percentage' : 'Enter a number' } : { value: n };
}

const SWATCHES = ['#ffffff', '#111827', '#8b5cf6', '#ec4899', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6'];

/** Slider range for a numeric field, guessed from its label: [min, max, step, resting value]. */
function rangeFor(label: string): [number, number, number, number] {
  if (/opacity/i.test(label)) return [0, 1, 0.05, 1];
  if (/border width/i.test(label)) return [0, 12, 1, 0];
  if (/flex/i.test(label)) return [0, 5, 1, 0];
  if (/font size/i.test(label)) return [8, 72, 1, 16];
  if (/line height/i.test(label)) return [12, 96, 1, 22];
  if (/letter spacing/i.test(label)) return [-4, 16, 0.5, 0];
  return [0, 64, 1, 0];
}

const chip = 'cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-transform duration-200 ease-out hover:scale-105 active:scale-95';

export function FieldInput({ label, kind, value, options, onCommit }: FieldInputProps) {
  const id = useId();
  const paletteEntries = Object.entries(useEditorStore((s) => s.project.designTokens?.colors) ?? {});
  const [draft, setDraft] = useState(value === undefined ? '' : String(value));
  const [error, setError] = useState<string | null>(null);
  // Last value this field itself wrote, so only outside changes (e.g. undo) reset the draft.
  const written = useRef<unknown>(value);
  useEffect(() => {
    if (value !== written.current) {
      written.current = value;
      setDraft(value === undefined ? '' : String(value));
    }
  }, [value]);

  const commit = (next: unknown) => {
    const result = onCommit(next);
    if (result.ok) written.current = next;
    setError(result.ok ? null : result.error);
  };

  const onText = (text: string) => {
    setDraft(text);
    const parsed = parseDraft(kind, text);
    if ('error' in parsed) setError(parsed.error);
    else commit(parsed.value);
  };

  const pick = (next: string) => {
    setDraft(next);
    onText(next);
  };

  let control;
  if (kind === 'boolean') {
    const isOn = value === true;
    return (
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-neutral-600">
        <label htmlFor={id} className="cursor-pointer select-none">
          {label}
        </label>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={isOn}
          aria-label={label}
          onClick={() => commit(isOn ? false : true)}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
            isOn ? 'bg-orange-600' : 'bg-stone-300'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
              isOn ? 'translate-x-4.5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
    );
  } else if (kind === 'select' && options && options.length <= 5) {
    control = (
      <div role="radiogroup" aria-label={label} className="flex bg-stone-100 p-0.5">
        {options.map((o) => (
          // Tapping the active chip clears the value back to the default.
          <button key={o} type="button" role="radio" aria-checked={value === o} className={chip} onClick={() => commit(value === o ? undefined : o)}>
            {o}
          </button>
        ))}
      </div>
    );
  } else if (kind === 'select') {
    control = (
      <select
        id={id}
        className={inputClass}
        value={value === undefined ? '' : String(value)}
        onChange={(e) => commit(e.target.value === '' ? undefined : e.target.value)}
      >
        <option value="">(default)</option>
        {options?.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  } else if (kind === 'font') {
    control = (
      <FontFamilyPicker
        id={id}
        label={label}
        value={typeof value === 'string' ? value : undefined}
        onChange={(next) => {
          setDraft(next ?? '');
          commit(next);
        }}
      />
    );
  } else if (kind === 'color') {
    control = (
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full justify-between">
          {SWATCHES.map((c) => (
            <button key={c} type="button" aria-label={`${label} ${c}`} aria-pressed={draft === c} onClick={() => pick(c)}
              className={`h-6 w-6 cursor-pointer rounded-full border border-white/40 transition-transform duration-200 ease-out hover:scale-120 hover:shadow-md active:scale-95 ${draft === c ? 'ring-2 ring-white' : ''}`} style={{ backgroundColor: c }} />
          ))}
        </div>
        <CustomColorPicker
          label={label}
          value={draft}
          ariaLabel={`${label} picker`}
          onChange={(hex) => {
            setDraft(hex);
            commit(hex);
          }}
        />
        <input id={id} className={`${inputClass} !w-28`} value={draft} onChange={(e) => onText(e.target.value)} />
        {paletteEntries.length > 0 && (
          <div className="flex w-full flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-medium text-stone-400">Palette</span>
            {paletteEntries.map(([name, hex]) => (
              <button
                key={name}
                type="button"
                aria-label={`${label} app palette ${name}`}
                title={`${name} · ${hex}`}
                onClick={() => pick(hex)}
                className={`h-5 w-5 cursor-pointer rounded-full border border-white/40 transition-transform duration-200 ease-out hover:scale-120 hover:shadow-md active:scale-95 ${
                  draft.toLowerCase() === hex.toLowerCase() ? 'ring-2 ring-white' : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        )}
      </div>
    );
  } else if (kind === 'multiline') {
    control = (
      <textarea
        id={id}
        className={inputClass}
        rows={4}
        value={draft}
        onChange={(e) => onText(e.target.value)}
      />
    );
  } else if (kind === 'number') {
    const [min, max, step, rest] = rangeFor(label);
    control = (
      <div className="flex items-center gap-2">
        <input type="range" aria-label={`${label} slider`} className="min-w-0 flex-1 cursor-pointer transition-transform duration-200 ease-out hover:scale-[1.02]" min={min} max={max} step={step}
          value={draft === '' ? rest : Number(draft)} onChange={(e) => pick(e.target.value)} />
        <input id={id} type="number" step="any" className={`${inputClass} !w-16`} value={draft} placeholder="Auto" onChange={(e) => onText(e.target.value)} />
      </div>
    );
  } else if (kind === 'size') {
    control = (
      <div className="flex items-center gap-1">
        {['50%', '100%'].map((v) => (
          <button key={v} type="button" aria-label={`${label} ${v}`} className={`${chip} border border-stone-300`} onClick={() => pick(v)}>
            {v}
          </button>
        ))}
        <button type="button" aria-label={`${label} auto`} className={`${chip} border border-stone-300`} onClick={() => pick('')}>Auto</button>
        <input id={id} className={`${inputClass} min-w-0`} value={draft} placeholder="px" onChange={(e) => onText(e.target.value)} />
      </div>
    );
  } else {
    control = (
      <input
        id={id}
        type="text"
        className={inputClass}
        value={draft}
        onChange={(e) => onText(e.target.value)}
      />
    );
  }

  return (
    <div className="mb-2 text-xs text-neutral-600">
      <div className="mb-0.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="block">
          {label}
        </label>
        {value !== undefined && value !== '' && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            title={`Clear ${label}`}
            onClick={() => {
              setDraft('');
              commit(undefined);
            }}
            className="cursor-pointer text-[11px] font-medium text-stone-400 transition-transform duration-200 ease-out hover:scale-105 active:scale-95"
          >
            Clear
          </button>
        )}
      </div>
      {control}
      {error && (
        <span role="alert" className="mt-0.5 block text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
