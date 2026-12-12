
import { Archive, Cloud, Download, Redo2, Sun, Undo2 } from 'lucide-react';
import { generateExpoApp, generateExpoProject } from '@dhoop/codegen';
import type { AppTheme } from '@dhoop/schema';
import { CopyCodeButton } from '../CopyCodeButton';
import { IconButton, Segmented, useCommitError } from '../ui/primitives';
import { useEditorStore } from './store';
import { useUiStore, type Mode } from './uiStore';
import { exportActiveCloudProjectZip, saveActiveCloudProject, saveCurrentEditorAsCloudProject } from './CloudPanel';
import { hasSavedSession } from './cloudApi';
import { useCloudStore } from './cloudStore';

export function TopBar({ onOpenThemes, onOpenFlow, onOpenCloud, onOpenBuild }: { onOpenThemes?: () => void; onOpenFlow?: () => void; onOpenCloud?: () => void; onOpenBuild?: () => void }) {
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
  const activeCloudProject = useCloudStore((s) => s.activeProject);
  const saveMessage = useCloudStore((s) => s.saveMessage);

  return (
    <header data-editor-theme={theme} className="glass-topbar relative flex min-h-11 shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-3 py-1.5">

      {/* Branding */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="glass-brand-mark flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-orange-600 text-white">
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
      <div className="glass-topbar-actions flex shrink-0 items-center gap-1">
        <button type="button" onClick={onOpenThemes} className="inline-flex h-8 items-center rounded-lg px-2 text-xs font-medium">
          Themes
        </button>
        <button type="button" onClick={onOpenFlow} className="inline-flex h-8 items-center rounded-lg bg-orange-600 px-2.5 text-xs font-semibold text-white">
          Logic flow
        </button>
        <button
          type="button"
          onClick={onOpenCloud}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
          title="Manage cloud projects and account"
        >
          <Cloud className="h-3.5 w-3.5" aria-hidden />
          Projects
        </button>
        <button
          type="button"
          onClick={() => {
            if (activeCloudProject) {
              void saveActiveCloudProject();
            } else if (hasSavedSession()) {
              void saveCurrentEditorAsCloudProject().catch((error: unknown) => {
                const msg = error instanceof Error ? error.message : 'Save failed';
                useCloudStore.getState().setSaveMessage(`Save failed: ${msg}`);
              });
            } else {
              onOpenCloud?.();
            }
          }}
          className="inline-flex h-8 items-center rounded-lg bg-orange-600 px-2.5 text-xs font-semibold text-white transition hover:bg-orange-700"
          title={
            activeCloudProject
              ? `Save ${activeCloudProject.name} to the Cloud`
              : 'Save current app to the Cloud'
          }
        >
          Save to Cloud
        </button>
        <button
          type="button"
          onClick={() => {
            if (!activeCloudProject && !hasSavedSession()) {
              onOpenCloud?.();
              return;
            }
            const { slug } = generateExpoProject(useEditorStore.getState().project);
            void exportActiveCloudProjectZip(slug).catch((error: unknown) => {
              const msg = error instanceof Error ? error.message : 'Export failed';
              useCloudStore.getState().setSaveMessage(`Save failed: ${msg}`);
            });
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
          title="Export multi-file Expo project ZIP"
        >
          <Archive className="h-3.5 w-3.5" aria-hidden /> Export ZIP
        </button>
        <button
          type="button"
          onClick={() => {
            if (activeCloudProject) {
              onOpenBuild?.();
            } else if (hasSavedSession()) {
              void saveCurrentEditorAsCloudProject()
                .then(() => onOpenBuild?.())
                .catch((error: unknown) => {
                  const msg = error instanceof Error ? error.message : 'Could not save project';
                  useCloudStore.getState().setSaveMessage(`Save failed: ${msg}`);
                });
            } else {
              onOpenCloud?.();
            }
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 text-xs font-semibold text-orange-700 transition hover:bg-orange-100"
          title="Build an Android APK"
        >
          <Download className="h-3.5 w-3.5" /> Build APK
        </button>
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
      {saveMessage && (
        <span role="status" className={`absolute right-20 top-11 z-40 max-w-sm rounded-lg border px-3 py-2 text-[11px] shadow ${
          saveMessage.startsWith('Save failed') ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-700'
        }`}>
          {saveMessage}
        </span>
      )}
    </header>
  );
}
