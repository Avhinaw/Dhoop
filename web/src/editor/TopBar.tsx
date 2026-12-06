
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
    <header data-editor-theme={theme} className="flex min-h-11 shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-3 py-1.5">

      {/* Branding */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-orange-600 text-white">
          <Sun className="h-3.5 w-3.5" aria-hidden />
        </div>

        <span className="text-xs font-bold text-stone-900">
          Dhoop
        </span>

        <span className="text-stone-300">/</span>

        <span className="truncate text-xs text-stone-600">
          {name}
        </span>
      </div>

      {/* Theme and Builder Mode */}
      <div className="flex shrink-0 flex-col items-center">
        <div className="flex items-center gap-2">
          <div className="w-32">
            <Segmented<AppTheme>
              label="Editor theme"
              value={theme}
              onChange={(next) => reportTheme(setTheme(next))}
              options={[
                { value: 'light', title: 'Light theme', label: 'Light' },
                { value: 'dark', title: 'Dark theme', label: 'Dark' },
              ]}
            />
          </div>

          <div className="w-52">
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

        {themeError && (
          <p role="alert" className="absolute top-full z-50 mt-1 rounded bg-white px-2 py-1 text-[10px] text-red-600 shadow">
            {themeError}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex shrink-0 items-center gap-1">
        <IconButton label="Undo" onClick={undo} disabled={!canUndo}>
          <Undo2 className="h-3.5 w-3.5" aria-hidden />
        </IconButton>

        <IconButton label="Redo" onClick={redo} disabled={!canRedo}>
          <Redo2 className="h-3.5 w-3.5" aria-hidden />
        </IconButton>

        <div className="ml-1">
          <CopyCodeButton
            getCode={() =>
              generateExpoApp(useEditorStore.getState().project)
            }
          />
        </div>
      </div>
    </header>
  );
}
