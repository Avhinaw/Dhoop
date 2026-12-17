import { useState } from 'react';
import { useEditorStore } from './store';

export const FONT_FAMILY_PRESETS: readonly { value: string; label: string }[] = [
  { value: 'System', label: 'System' },
  { value: 'sans-serif', label: 'Sans Serif' },
  { value: 'serif', label: 'Serif' },
  { value: 'monospace', label: 'Monospace' },
  { value: 'Inter', label: 'Inter' },
  { value: 'Roboto', label: 'Roboto' },
  { value: 'Georgia', label: 'Georgia' },
  { value: 'Courier New', label: 'Courier New' },
];

const CUSTOM_SENTINEL = '__custom__';

const selectClass =
  'w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 transition-all duration-200 ease-out hover:scale-[1.01] focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100';

export function FontFamilyPicker({
  id,
  label,
  value,
  onChange,
}: {
  id?: string;
  label: string;
  value: string | undefined;
  /** Pass `undefined` to clear back to default. */
  onChange: (value: string | undefined) => void;
}) {
  const assets = useEditorStore((s) => s.project.assets);
  const fontAssets = (assets ?? []).filter((asset) => asset.kind === 'font');
  const presetValues = new Set([
    ...FONT_FAMILY_PRESETS.map((p) => p.value),
    ...fontAssets.map((a) => a.name),
  ]);
  const isCustomValue = value !== undefined && value !== '' && !presetValues.has(value);
  const [customOpen, setCustomOpen] = useState(isCustomValue);
  const showCustom = customOpen || isCustomValue;

  return (
    <div className="space-y-1.5">
      <select
        id={id}
        aria-label={label}
        className={selectClass}
        value={showCustom ? CUSTOM_SENTINEL : (value ?? '')}
        style={value ? { fontFamily: value } : undefined}
        onChange={(event) => {
          const next = event.target.value;
          if (next === '') {
            setCustomOpen(false);
            onChange(undefined);
          } else if (next === CUSTOM_SENTINEL) {
            setCustomOpen(true);
          } else {
            setCustomOpen(false);
            onChange(next);
          }
        }}
      >
        <option value="">Default</option>
        {FONT_FAMILY_PRESETS.map((preset) => (
          <option key={preset.value} value={preset.value} style={{ fontFamily: preset.value }}>
            {preset.label}
          </option>
        ))}
        {fontAssets.length > 0 && (
          <optgroup label="Uploaded fonts">
            {fontAssets.map((asset) => (
              <option key={asset.id} value={asset.name} style={{ fontFamily: asset.name }}>
                {asset.name}
              </option>
            ))}
          </optgroup>
        )}
        <option value={CUSTOM_SENTINEL}>Custom font...</option>
      </select>
      {showCustom && (
        <input
          type="text"
          aria-label={`${label} custom`}
          placeholder="e.g. Poppins, Playfair Display"
          className={selectClass}
          value={value ?? ''}
          onChange={(event) => {
            const trimmed = event.target.value.trim();
            onChange(trimmed === '' ? undefined : event.target.value);
          }}
        />
      )}
    </div>
  );
}
