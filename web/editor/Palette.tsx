import { useState } from 'react';
import { listComponents } from '@dhoop/schema';
import { useEditorStore } from './store';

export function Palette() {
  const addComponent = useEditorStore((s) => s.addComponent);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {listComponents().map((def) => (
          <button
            key={def.type}
            type="button"
            aria-label={`Add ${def.label}`}
            onClick={() => {
              const result = addComponent(def.type);
              setError(result.ok ? null : result.error);
            }}
            className="rounded border border-neutral-300 bg-white px-2.5 py-1 text-sm hover:bg-neutral-100"
          >
            + {def.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-neutral-500">
        Adds inside the selected container, or after the selected item.
      </p>
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
