
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, LayoutGrid, Pencil, Play, Redo2, Undo2, XCircle } from 'lucide-react';
import type { AppTheme } from '@dhoop/schema';
import dhoopLogo from '../assets/Dhoop Builder Sunset Logo_withou.webp';
import { LoadingScreen } from '../ui/LoadingScreen';
import { IconButton, Segmented, useCommitError } from '../ui/primitives';
import { analyzeProjectDiagnostics } from './diagnostics';
import { useEditorStore } from './store';
import { useUiStore, type Mode, type PreviewMode } from './uiStore';
import { saveActiveCloudProject, saveCurrentEditorAsCloudProject } from './CloudPanel';
import { hasSavedSession } from './cloudApi';
import { useCloudStore } from './cloudStore';

export function TopBar({
  onOpenThemes,
  onOpenFlow,
  onOpenCloud,
  onOpenDashboard,
}: {
  onOpenThemes?: () => void;
  onOpenFlow?: () => void;
  onOpenCloud?: () => void;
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
  const setProjectName = useEditorStore((s) => s.setProjectName);
  const setTheme = useEditorStore((s) => s.setTheme);

  const isFocusedRef = useRef(false);
  const [draftName, setDraftName] = useState(name);
  useEffect(() => {
    if (!isFocusedRef.current) setDraftName(name);
  }, [name]);

  const [themeError, reportTheme] = useCommitError();
  const [savingCloud, setSavingCloud] = useState(false);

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
        <img
          src={dhoopLogo}
          alt="Dhoop logo"
          className="h-9 w-auto max-w-[140px] shrink-0 rounded-md object-contain"
        />

        <span className="text-xs font-medium text-amber-500/75">/</span>

        <div
          title="Click to rename project"
          className="relative inline-grid max-w-[200px] items-center overflow-hidden rounded transition-colors hover:bg-orange-500/10 focus-within:bg-orange-500/10 focus-within:ring-1 focus-within:ring-orange-400/70"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none col-start-1 row-start-1 whitespace-pre px-1.5 py-0.5 text-xs font-semibold ${
              draftName
                ? 'bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 bg-clip-text text-transparent'
                : 'text-amber-500/50'
            }`}
          >
            {draftName || 'Project name'}
          </span>
          <input
            type="text"
            aria-label="Project name"
            value={draftName}
            maxLength={100}
            onFocus={() => {
              isFocusedRef.current = true;
            }}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={() => {
              isFocusedRef.current = false;
              const trimmed = draftName.trim();
              if (trimmed) {
                setProjectName(trimmed);
                setDraftName(trimmed);
              } else {
                setDraftName(name);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setDraftName(name);
                e.currentTarget.blur();
              }
            }}
            className="glass-box-input col-start-1 row-start-1 w-full min-w-0 bg-transparent px-1.5 py-0.5 text-xs font-semibold text-transparent caret-orange-500 selection:bg-orange-500/20 selection:text-orange-600 focus:outline-none"
          />
        </div>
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
                { value: 'light', title: 'Light theme', label: 'Dhoop' },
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
          data-severity={errorCount > 0 ? 'error' : warningCount > 0 ? 'warning' : 'ok'}
          title="Toggle live project diagnostics"
          className={`glass-diagnostics-btn inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium transition ${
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
        <button
          type="button"
          onClick={onOpenFlow}
          className="inline-flex h-8 items-center rounded-lg bg-orange-600 px-2.5 text-xs font-semibold text-white"
        >
          Logic flow
        </button>
        <button
          type="button"
          disabled={savingCloud}
          onClick={() => {
            if (activeCloudProject) {
              setSavingCloud(true);
              void saveActiveCloudProject().finally(() => setSavingCloud(false));
            } else if (hasSavedSession()) {
              setSavingCloud(true);
              void saveCurrentEditorAsCloudProject()
                .catch((error: unknown) => {
                  const msg = error instanceof Error ? error.message : 'Save failed';
                  useCloudStore.getState().setSaveMessage(`Save failed: ${msg}`);
                })
                .finally(() => setSavingCloud(false));
            } else {
              onOpenCloud?.();
            }
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-orange-600 px-2.5 text-xs font-semibold text-white transition hover:bg-orange-700 disabled:opacity-70"
          title={
            activeCloudProject
              ? `Save ${activeCloudProject.name} to the Cloud`
              : 'Save current app to the Cloud'
          }
        >
          {savingCloud && (
            <span className="glass-loader-ring h-3 w-3 shrink-0 rounded-full" aria-hidden="true" />
          )}
          {savingCloud ? 'Saving…' : 'Save to Cloud'}
        </button>
        <IconButton label="Undo" onClick={undo} disabled={!canUndo}>
          <Undo2 className="h-3.5 w-3.5" aria-hidden />
        </IconButton>

        <IconButton label="Redo" onClick={redo} disabled={!canRedo}>
          <Redo2 className="h-3.5 w-3.5" aria-hidden />
        </IconButton>
      </div>
      {savingCloud && (
        <div className="pointer-events-none absolute right-20 top-12 z-40">
          <LoadingScreen variant="pill" title="Saving to Dhoop Cloud…" />
        </div>
      )}
      {!savingCloud && saveMessage && (
        <span role="status" className={`absolute right-20 top-11 z-40 max-w-sm rounded-lg border px-3 py-2 text-[11px] shadow ${
          saveMessage.startsWith('Save failed') ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-700'
        }`}>
          {saveMessage}
        </span>
      )}
    </header>
  );
}
