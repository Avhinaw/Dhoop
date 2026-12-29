import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Check, Plus, Trash2 } from 'lucide-react';
import type { Screen } from '@dhoop/schema';
import { NodeRenderer } from '@dhoop/renderer';
import { useEditorStore } from '../store';

const PREVIEW_WIDTH = 300;
const PREVIEW_HEIGHT = 650;

export function ScreensPanel() {
  const screens = useEditorStore((s) => s.project.screens);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const theme = useEditorStore((s) => s.project.theme ?? 'light');
  const addScreen = useEditorStore((s) => s.addScreen);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-stone-900">Screens</h2>
          <p className="mt-1 text-xs uppercase tracking-wide text-stone-500">{screens.length} screens</p>
        </div>
        <button
          type="button"
          aria-label="Add screen"
          onClick={() => {
            const result = addScreen();
            setError(result.ok ? null : result.error);
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add screen
        </button>
      </div>

      <ul aria-label="App screens" className="grid grid-cols-2 gap-x-3 gap-y-4">
        {screens.map((screen) => (
          <ScreenRow
            key={screen.id}
            screen={screen}
            active={screen.id === activeScreenId}
            theme={theme}
            canDelete={screens.length > 1}
          />
        ))}
      </ul>

      {error && (
        <p role="alert" className="mt-3 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function ScreenRow({
  screen,
  active,
  theme,
  canDelete,
}: {
  screen: Screen;
  active: boolean;
  theme: 'light' | 'dark';
  canDelete: boolean;
}) {
  const setActiveScreen = useEditorStore((s) => s.setActiveScreen);
  const renameScreen = useEditorStore((s) => s.renameScreen);
  const deleteScreen = useEditorStore((s) => s.deleteScreen);
  const saveAsSymbol = useEditorStore((s) => s.saveAsSymbol);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(0.35);
  const [name, setName] = useState(screen.name);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview) return;

    const updateScale = () => {
      if (preview.clientWidth > 0) setPreviewScale(preview.clientWidth / PREVIEW_WIDTH);
    };
    updateScale();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateScale);
    observer.observe(preview);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setName(screen.name);
    setError(null);
  }, [screen.name]);

  const saveName = () => {
    if (name.trim() === screen.name) {
      setName(screen.name);
      setError(null);
      return;
    }

    const result = renameScreen(screen.id, name);
    if (result.ok) {
      setName(name.trim());
      setError(null);
    } else {
      setError(result.error);
    }
  };

  return (
    <li className="min-w-0">
      <div className="relative">
        <div
          ref={previewRef}
          aria-hidden="true"
          className={`relative w-full overflow-hidden rounded-[22px] border ${
            active ? 'border-orange-500 ring-2 ring-orange-500/25' : 'border-stone-300'
          } bg-white`}
          style={{ aspectRatio: PREVIEW_WIDTH / PREVIEW_HEIGHT }}
          data-mobile-preview
        >
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: PREVIEW_WIDTH,
              height: PREVIEW_HEIGHT,
              transform: `scale(${previewScale})`,
            }}
          >
            <NodeRenderer node={screen.root} root theme="light" />
          </div>
          {screen.root.children.length === 0 && (
            <div className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center">
              <span className="rounded-lg bg-stone-100 px-3 py-5 text-center text-[10px] text-stone-500">
                Not drawn yet
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          aria-label={`Select screen ${screen.name}`}
          aria-pressed={active}
          onClick={() => setActiveScreen(screen.id)}
          className="absolute inset-0 z-10 rounded-[22px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500"
        />
        <button
          type="button"
          aria-label={`Save ${screen.name} as reusable component`}
          title="Save page as reusable component"
          onClick={() => {
            saveAsSymbol(screen.root.id, `${screen.name} Page`);
            setSaved(true);
            window.setTimeout(() => setSaved(false), 1200);
          }}
          className="glass-card-action absolute right-10 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-stone-300 bg-white/90 text-stone-600 shadow-sm hover:bg-orange-50 hover:text-orange-700"
        >
          {saved ? <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden /> : <BookmarkPlus className="h-3.5 w-3.5" aria-hidden />}
        </button>
        <button
          type="button"
          aria-label={`Delete ${screen.name} screen`}
          title={canDelete ? 'Delete screen' : 'An app must have at least one screen'}
          disabled={!canDelete}
          onClick={() => {
            const result = deleteScreen(screen.id);
            setError(result.ok ? null : result.error);
          }}
          className="glass-card-action absolute right-2 top-2 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-stone-300 bg-white/90 text-stone-600 shadow-sm hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>

      <label className="mt-2 block">
        <input
          aria-label={`Rename ${screen.name}`}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          onBlur={saveName}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
            if (event.key === 'Escape') {
              setName(screen.name);
              setError(null);
            }
          }}
          className="w-full truncate border-b border-transparent bg-transparent px-0 py-1 text-sm font-medium text-stone-800 outline-none focus:border-orange-500"
        />
      </label>
      <p className="text-[11px] text-stone-500">
        {screen.root.children.length} {screen.root.children.length === 1 ? 'element' : 'elements'}
        {active && <span className="float-right text-orange-700">Current</span>}
      </p>
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}
