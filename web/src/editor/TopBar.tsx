
import { useMemo } from 'react';
import { AlertTriangle, Archive, CheckCircle2, Cloud, Download, LayoutGrid, Pencil, Play, Redo2, Sun, Undo2, XCircle } from 'lucide-react';
import { generateExpoApp, generateExpoProject } from '@dhoop/codegen';
import type { AppTheme } from '@dhoop/schema';
import { CopyCodeButton } from '../CopyCodeButton';
import { IconButton, Segmented, useCommitError } from '../ui/primitives';
import { analyzeProjectDiagnostics } from './diagnostics';
import { useEditorStore } from './store';
import { useUiStore, type Mode, type PreviewMode } from './uiStore';
import { exportActiveCloudProjectZip, saveActiveCloudProject, saveCurrentEditorAsCloudProject } from './CloudPanel';
import { hasSavedSession } from './cloudApi';
import { useCloudStore } from './cloudStore';

export function TopBar({
  onOpenThemes,
  onOpenFlow,
  onOpenCloud,
  onOpenBuild,
  onOpenDashboard,
}: {
  onOpenThemes?: () => void;
  onOpenFlow?: () => void;
  onOpenCloud?: () => void;
  onOpenBuild?: () => void;
  onOpenDashboard?: () => void;
}) {
  const project = useEditorStore((s) => s.project);
  const name = project.name;
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const theme = useEditorStore((s) => s.project.theme ?? 'light');

  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const setTheme = useEditorStore((s) => s.setTheme);

  const [themeError, reportTheme] = useCommitError();

  const mode = useUiStore((s) => s.mode);
  const setMode = useUiStore((s) => s.setMode);
  const previewMode = useUiStore((s) => s.previewMode);
  const setPreviewMode = useUiStore((s) => s.setPreviewMode);
  const diagnosticsOpen = useUiStore((s) => s.diagnosticsOpen);
  const setDiagnosticsOpen = useUiStore((s) => s.setDiagnosticsOpen);
  const activeCloudProject = useCloudStore((s) => s.activeProject);
  const saveMessage = useCloudStore((s) => s.saveMessage);

  const diagnostics = useMemo(() => analyzeProjectDiagnostics(project), [project]);
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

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

          <div className="w-36">
            <Segmented<PreviewMode>
              label="Canvas mode"
              value={previewMode}
              onChange={(next) =>
                setPreviewMode(next, project.navigation?.initialScreenId ?? activeScreenId)
              }
              options={[
                {
                  value: 'edit',
                  title: 'Edit design',
                  label: (
                    <>
                      <Pencil className="h-3 w-3" aria-hidden /> Edit
                    </>
                  ),
                },
                {
                  value: 'play',
                  title: 'Interactive Play preview',
                  label: (
                    <>
                      <Play className="h-3 w-3" aria-hidden /> Play
                    </>
                  ),
                },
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
        <button
          type="button"
          onClick={() => setDiagnosticsOpen(!diagnosticsOpen)}
          aria-pressed={diagnosticsOpen}
          title="Toggle live project diagnostics"
          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition ${
            errorCount > 0
              ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
              : warningCount > 0
                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
          }`}
        >
          {errorCount > 0 ? (
            <XCircle className="h-3.5 w-3.5" aria-hidden />
          ) : warningCount > 0 ? (
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
          )}
          <span>{diagnostics.length}</span>
        </button>
        <button
          type="button"
          onClick={onOpenDashboard}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
          title="Open Workspace Dashboard"
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
          Dashboard
        </button>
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
