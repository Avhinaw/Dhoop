import { useMemo, useState } from 'react';
import { Archive, FileCode2, FolderOpen, LoaderCircle } from 'lucide-react';
import { generateExpoProject } from '@dhoop/codegen';
import { CopyCodeButton } from '../../CopyCodeButton';
import { JsonView } from '../../JsonView';
import { exportActiveCloudProjectZip } from '../CloudPanel';
import { hasSavedSession } from '../cloudApi';
import { useCloudStore } from '../cloudStore';
import { useEditorStore } from '../store';

/** Generated multi-file Expo project viewer, read-only. */
export function CodePanel() {
  const project = useEditorStore((s) => s.project);
  const activeCloudProject = useCloudStore((s) => s.activeProject);
  const canExportCloud = Boolean(activeCloudProject) || hasSavedSession();
  const [selectedFile, setSelectedFile] = useState<string>('App.tsx');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const result = useMemo(() => {
    try {
      return { generated: generateExpoProject(project) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Could not generate code' };
    }
  }, [project]);

  const fileNames = useMemo(
    () =>
      result.generated
        ? Object.keys(result.generated.files).sort((a, b) =>
            a === 'App.tsx' ? -1 : b === 'App.tsx' ? 1 : a.localeCompare(b),
          )
        : [],
    [result.generated],
  );
  const activeFile = fileNames.includes(selectedFile) ? selectedFile : (fileNames[0] ?? 'App.tsx');
  const activeContent = result.generated?.files[activeFile] ?? '';

  const handleDownloadZip = async () => {
    if (!result.generated) return;
    setExporting(true);
    setExportError(null);
    try {
      await exportActiveCloudProjectZip(result.generated.slug);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Could not export ZIP archive.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <FolderOpen className="h-3.5 w-3.5 text-orange-600" aria-hidden />
          <span className="text-xs font-semibold text-stone-700">
            Expo project ({fileNames.length} files)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {result.generated !== undefined && <CopyCodeButton getCode={() => activeContent} compact />}
          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={exporting || !result.generated || !canExportCloud}
            title={
              canExportCloud
                ? 'Save to cloud and download multi-file Expo ZIP'
                : 'Sign in via Projects to download ZIP'
            }
            className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-medium text-orange-700 transition hover:bg-orange-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting ? (
              <LoaderCircle className="h-3 w-3 animate-spin" aria-hidden />
            ) : (
              <Archive className="h-3 w-3" aria-hidden />
            )}
            Export ZIP
          </button>
        </div>
      </div>

      {!canExportCloud && (
        <p className="mb-2 text-[11px] text-stone-500">
          Sign in via <span className="font-medium text-stone-700">Projects</span> to download the full Expo ZIP from the API.
        </p>
      )}

      {exportError && (
        <p role="alert" className="mb-2 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
          {exportError}
        </p>
      )}

      {result.generated !== undefined ? (
        <>
          <div
            role="tablist"
            aria-label="Generated project files"
            className="glass-file-tabs mb-2 flex flex-wrap gap-1.5"
          >
            {fileNames.map((file) => {
              const selected = file === activeFile;
              return (
                <button
                  key={file}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  title={file}
                  onClick={() => setSelectedFile(file)}
                  className={`glass-file-tab inline-flex max-w-full min-w-0 items-center gap-1 overflow-hidden rounded-md px-2 py-1 font-mono text-[11px] transition ${
                    selected
                      ? 'bg-stone-900 font-medium text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200 hover:text-stone-900'
                  }`}
                >
                  <FileCode2 className="h-3 w-3 shrink-0" aria-hidden />
                  <span className="truncate">{file}</span>
                </button>
              );
            })}
          </div>
          <pre className="max-h-[calc(100vh-17rem)] overflow-auto rounded-xl bg-stone-900 p-3 font-mono text-xs leading-relaxed text-stone-100">
            {activeContent}
          </pre>
        </>
      ) : (
        <p role="alert" className="text-sm text-red-600">
          {result.error}
        </p>
      )}
    </div>
  );
}

export function JsonPanel() {
  const project = useEditorStore((s) => s.project);
  return (
    <div className="p-4">
      <div className="mb-2 text-xs font-medium text-stone-600">Project tree (read-only)</div>
      <JsonView value={project} />
    </div>
  );
}
