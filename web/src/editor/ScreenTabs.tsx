import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useEditorStore } from './store';

export function ScreenTabs() {
  const screens = useEditorStore((s) => s.project.screens);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const setActiveScreen = useEditorStore((s) => s.setActiveScreen);
  const addScreen = useEditorStore((s) => s.addScreen);
  const deleteScreen = useEditorStore((s) => s.deleteScreen);
  const [error, setError] = useState<string | null>(null);
  const activeScreen = screens.find((screen) => screen.id === activeScreenId) ?? screens[0];

  return (
    <div className="shrink-0 border-b border-stone-200 bg-white">
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto px-3 py-2" role="tablist" aria-label="Screens">
        {screens.map((screen) => (
          <button
            key={screen.id}
            type="button"
            role="tab"
            aria-selected={screen.id === activeScreen?.id}
            onClick={() => setActiveScreen(screen.id)}
            className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
              screen.id === activeScreen?.id
                ? 'bg-orange-100 text-orange-800'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {screen.name}
          </button>
        ))}
        <button
          type="button"
          aria-label="Add screen"
          title="Add screen"
          onClick={() => {
            const result = addScreen();
            setError(result.ok ? null : result.error);
          }}
          className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add screen
        </button>
        {activeScreen && (
          <button
            type="button"
            aria-label={`Delete ${activeScreen.name} screen`}
            title={screens.length === 1 ? 'An app must have at least one screen' : 'Delete screen'}
            disabled={screens.length <= 1}
            onClick={() => {
              const result = deleteScreen(activeScreen.id);
              setError(result.ok ? null : result.error);
            }}
            className="ml-auto flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-xs text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
            Delete screen
          </button>
        )}
      </div>
      {error && <p role="alert" className="px-4 pb-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
