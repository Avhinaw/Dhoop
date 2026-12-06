import { useEffect, useId, useRef, useState } from 'react';
import type { ActionResult } from './store';

export type FieldKind = 'text' | 'multiline' | 'number' | 'size' | 'color' | 'boolean' | 'select';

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
  'w-full rounded border border-neutral-300 bg-white px-2 py-1 text-sm focus:border-blue-500 focus:outline-none';

/** Turns the text a person typed into the value to store, or an error message. */
function parseDraft(kind: FieldKind, draft: string): { value: unknown } | { error: string } {
  if (kind === 'text' || kind === 'multiline') return { value: draft };
  const trimmed = draft.trim();
  if (trimmed === '') return { value: undefined };
  if (kind === 'color') return { value: trimmed };
  if (kind === 'size' && trimmed.endsWith('%')) return { value: trimmed };
  const n = Number(trimmed);
  return Number.isNaN(n) ? { error: kind === 'size' ? 'Enter a number or a percentage' : 'Enter a number' } : { value: n };
}

const HEX6 = /^#[0-9a-fA-F]{6}$/;

export function FieldInput({ label, kind, value, options, onCommit }: FieldInputProps) {
  const id = useId();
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

  let control;
  if (kind === 'boolean') {
    control = (
      <input
        id={id}
        type="checkbox"
        checked={value === true}
        onChange={(e) => commit(e.target.checked ? true : undefined)}
      />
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
  } else if (kind === 'color') {
    control = (
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          className="h-8 w-10 shrink-0 cursor-pointer rounded border border-neutral-300"
          value={HEX6.test(draft) ? draft : '#000000'}
          onChange={(e) => {
            setDraft(e.target.value);
            commit(e.target.value);
          }}
        />
        <input id={id} className={inputClass} value={draft} onChange={(e) => onText(e.target.value)} />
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
  } else {
    control = (
      <input
        id={id}
        type={kind === 'number' ? 'number' : 'text'}
        step={kind === 'number' ? 'any' : undefined}
        className={inputClass}
        value={draft}
        onChange={(e) => onText(e.target.value)}
      />
    );
  }

  return (
    <div className="mb-2 text-xs text-neutral-600">
      <label htmlFor={id} className="mb-0.5 block">
        {label}
      </label>
      {control}
      {error && (
        <span role="alert" className="mt-0.5 block text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
