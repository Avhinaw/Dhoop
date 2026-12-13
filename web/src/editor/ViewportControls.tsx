
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { Segmented } from '../ui/primitives';
import { VIEWPORT_PRESETS, useUiStore, type DeviceType } from './uiStore';

const compactInput =
  'h-8 rounded-md border border-stone-300 bg-white px-2 text-xs text-stone-900 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-100';

export function ViewportControls({ onFit }: { onFit?: () => void }) {
  const deviceType = useUiStore((s) => s.deviceType);
  const presetId = useUiStore((s) => s.viewportPreset);
  const width = useUiStore((s) => s.viewportWidth);
  const height = useUiStore((s) => s.viewportHeight);
  const canvasZoom = useUiStore((s) => s.canvasZoom);

  const setDeviceType = useUiStore((s) => s.setDeviceType);
  const setViewportPreset = useUiStore((s) => s.setViewportPreset);
  const setViewportSize = useUiStore((s) => s.setViewportSize);
  const setCanvasZoom = useUiStore((s) => s.setCanvasZoom);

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
      className="glass-viewport w-full rounded-lg border border-stone-200 bg-white/95 shadow-sm"
    >
      {/* Compact Header */}
      <div className="flex w-full items-center justify-between gap-2 px-3 py-1.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="glass-viewport-trigger flex flex-1 items-center justify-between gap-2 rounded-lg text-left transition-colors"
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-stone-800">
              Viewport
            </span>

            <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">
              {width} × {height}px
            </span>
          </div>

          {expanded ? (
            <ChevronUp size={15} className="text-stone-500" />
          ) : (
            <ChevronDown size={15} className="text-stone-500" />
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1 border-l border-stone-200 pl-2" aria-label="Zoom controls">
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => setCanvasZoom(canvasZoom - 0.1)}
            disabled={canvasZoom <= 0.4}
            className="flex h-6 w-6 items-center justify-center rounded text-stone-600 hover:bg-stone-100 disabled:opacity-40"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            aria-label="Reset zoom"
            title="Reset to 100%"
            onClick={() => setCanvasZoom(1)}
            className="min-w-10 rounded px-1 py-0.5 text-center font-mono text-[11px] font-medium text-stone-700 hover:bg-stone-100"
          >
            {Math.round(canvasZoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => setCanvasZoom(canvasZoom + 0.1)}
            disabled={canvasZoom >= 1.5}
            className="flex h-6 w-6 items-center justify-center rounded text-stone-600 hover:bg-stone-100 disabled:opacity-40"
          >
            <ZoomIn size={14} />
          </button>
          {onFit && (
            <button
              type="button"
              aria-label="Fit phone to screen"
              title="Fit full phone in screen"
              onClick={onFit}
              className="inline-flex h-6 items-center gap-1 rounded border border-stone-200 px-1.5 text-[10px] font-medium text-stone-600 hover:bg-stone-100"
            >
              <Maximize2 size={11} />
              Fit
            </button>
          )}
        </div>
      </div>

      {/* Compact Expandable Controls */}
      {expanded && (
        <div className="flex w-full flex-wrap items-end justify-center gap-2 border-t border-stone-200 px-2 py-2">

          <div className="w-32">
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

          <label className="flex flex-col gap-1 text-[10px] font-medium text-stone-600">
            Device
            <select
              aria-label="Device preset"
              value={presetId}
              onChange={(event) => changePreset(event.target.value)}
              className={`${compactInput} max-w-40`}
            >
              {VIEWPORT_PRESETS.filter(
                (preset) => preset.type === deviceType
              ).map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label} · {preset.width} × {preset.height}
                </option>
              ))}
              <option value="custom">Custom Size</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[10px] font-medium text-stone-600">
            Width (px)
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
              className={`${compactInput} w-[68px]`}
            />
          </label>

          <label className="flex flex-col gap-1 text-[10px] font-medium text-stone-600">
            Height (px)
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
              className={`${compactInput} w-[68px]`}
            />
          </label>

          {error && (
            <p role="alert" className="basis-full text-center text-[10px] text-red-600">
              {error}
            </p>
          )}

          {!error && (width > 640 || height > 900) && (
            <p className="basis-full text-center text-[10px] text-stone-400">
              Scroll canvas to view the full screen.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
