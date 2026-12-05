import { Redo2, Sun, Undo2 } from 'lucide-react';
import { generateExpoApp } from '@dhoop/codegen';
import type { AppTheme } from '@dhoop/schema';
import { CopyCodeButton } from '../CopyCodeButton';
import { IconButton, Segmented, useCommitError } from '../ui/primitives';
import { useEditorStore } from './store';
import { useUiStore, type Mode } from './uiStore';

export function TopBar() {
  const name = useEditorStore((s) => s.project.name);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const theme = useEditorStore((s) => s.project.theme ?? 'light');
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const setTheme = useEditorStore((s) => s.setTheme);
  const [themeError, reportTheme] = useCommitError();
  const mode = useUiStore((s) => s.mode);
  const setMode = useUiStore((s) => s.setMode);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-stone-200 bg-white px-4">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white">
          <Sun className="h-4 w-4" aria-hidden />
        </div>
        <span className="text-sm font-semibold text-stone-900">Dhoop</span>
        <span className="text-stone-300">/</span>
        <span className="text-sm text-stone-600">{name}</span>
      </div>

      <div>
        <div className="flex items-center gap-3">
          <div className="w-36">
            <Segmented<AppTheme>
              label="Editor and app theme"
              value={theme}
              onChange={(next) => reportTheme(setTheme(next))}
              options={[
                { value: 'light', title: 'Light theme', label: 'Light' },
                { value: 'dark', title: 'Dark theme', label: 'Dark' },
              ]}
            />
          </div>
          <div className="w-64">
            <Segmented<Mode>
              label="Builder mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'regular', title: 'Regular', label: 'Regular' },
                { value: 'advanced', title: 'Advanced', label: 'Advanced' },
              ]}
            />
          </div>
        </div>
        {themeError && <p role="alert" className="mt-1 text-[10px] text-red-600">{themeError}</p>}
      </div>

      <div className="flex items-center gap-1.5">
        <IconButton label="Undo" onClick={undo} disabled={!canUndo}>
          <Undo2 className="h-4 w-4" aria-hidden />
        </IconButton>
        <IconButton label="Redo" onClick={redo} disabled={!canRedo}>
          <Redo2 className="h-4 w-4" aria-hidden />
        </IconButton>
        <div className="ml-2">
          <CopyCodeButton getCode={() => generateExpoApp(useEditorStore.getState().project)} />
        </div>
      </div>
    </header>
  );
}
