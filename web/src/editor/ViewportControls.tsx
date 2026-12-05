
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Segmented } from '../ui/primitives';
import { VIEWPORT_PRESETS, useUiStore, type DeviceType } from './uiStore';

const dimensionInput =
  'w-20 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100';

export function ViewportControls() {
  const deviceType = useUiStore((s) => s.deviceType);
  const presetId = useUiStore((s) => s.viewportPreset);
  const width = useUiStore((s) => s.viewportWidth);
  const height = useUiStore((s) => s.viewportHeight);

  const setDeviceType = useUiStore((s) => s.setDeviceType);
  const setViewportPreset = useUiStore((s) => s.setViewportPreset);
  const setViewportSize = useUiStore((s) => s.setViewportSize);

  const [expanded, setExpanded] = useState(false);
  const [widthDraft, setWidthDraft] = useState(String(width));
  const [heightDraft, setHeightDraft] = useState(String(height));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setWidthDraft(String(width)), [width]);
  useEffect(() => setHeightDraft(String(height)), [height]);

  const commitDimension = (dimension: 'width' | 'height', draft: string) => {
    const value = Number(draft);
    const min = dimension === 'width' ? 240 : 320;
    const max = dimension === 'width' ? 1600 : 2200;

    if (!Number.isInteger(value) || value < min || value > max) {
      setWidthDraft(String(width));
      setHeightDraft(String(height));
      setError(
        `${dimension === 'width' ? 'Width' : 'Height'} must be between ${min} and ${max}px.`
      );
      return;
    }

    setViewportSize(
      dimension === 'width' ? value : width,
      dimension === 'height' ? value : height
    );

    setError(null);
  };

  const changeDeviceType = (type: DeviceType) => {
    setError(null);
    setDeviceType(type);
  };

  const changePreset = (preset: string) => {
    setError(null);
    setViewportPreset(preset);
  };

  return (
    <div
      data-keep-selection
      className="w-full rounded-xl border border-stone-200 bg-white/95 shadow-sm"
    >
      {/* Header / Expand Toggle */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-stone-800">
            Viewport Settings
          </span>

          <span className="rounded-md bg-stone-100 px-2 py-1 text-xs text-stone-600">
            {width} × {height}px
          </span>
        </div>

        {expanded ? (
          <ChevronUp size={18} className="text-stone-500" />
        ) : (
          <ChevronDown size={18} className="text-stone-500" />
        )}
      </button>

      {/* Expandable Content */}
      {expanded && (
        <div className="flex w-full flex-wrap items-end justify-center gap-3 border-t border-stone-200 p-3">
          <div className="w-40">
            <Segmented<DeviceType>
              label="Screen type"
              value={deviceType}
              onChange={changeDeviceType}
              options={[
                { value: 'mobile', title: 'Mobile', label: 'Mobile' },
                { value: 'tablet', title: 'Tablet', label: 'Tablet' },
              ]}
            />
          </div>

          <label className="text-xs font-medium text-stone-600">
            <span className="mb-1 block">Device</span>
            <select
              aria-label="Device preset"
              value={presetId}
              onChange={(event) => changePreset(event.target.value)}
              className="max-w-48 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100"
            >
              {VIEWPORT_PRESETS.filter(
                (preset) => preset.type === deviceType
              ).map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label} · {preset.width} × {preset.height}
                </option>
              ))}
              <option value="custom">Custom size</option>
            </select>
          </label>

          <label className="text-xs font-medium text-stone-600">
            <span className="mb-1 block">Width (px)</span>
            <input
              aria-label="Screen width"
              type="number"
              min={240}
              max={1600}
              step={1}
              value={widthDraft}
              onChange={(event) => setWidthDraft(event.target.value)}
              onBlur={() => commitDimension('width', widthDraft)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              className={dimensionInput}
            />
          </label>

          <label className="text-xs font-medium text-stone-600">
            <span className="mb-1 block">Height (px)</span>
            <input
              aria-label="Screen height"
              type="number"
              min={320}
              max={2200}
              step={1}
              value={heightDraft}
              onChange={(event) => setHeightDraft(event.target.value)}
              onBlur={() => commitDimension('height', heightDraft)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              className={dimensionInput}
            />
          </label>

          {error && (
            <p role="alert" className="basis-full text-center text-xs text-red-600">
              {error}
            </p>
          )}

          {!error && (width > 640 || height > 900) && (
            <p className="basis-full text-center text-[11px] text-stone-400">
              Scroll the canvas to view the full screen.
            </p>
          )}
        </div>
      )}
    </div>
  );
}