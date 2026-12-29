import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, X, XCircle } from 'lucide-react';
import { useLocomotiveScroll } from '../ui/useLocomotiveScroll';
import { analyzeProjectDiagnostics, type DiagnosticIssue } from './diagnostics';
import { useEditorStore } from './store';
import { useUiStore } from './uiStore';

type Filter = 'all' | 'error' | 'warning';

export function DiagnosticsDrawer() {
  const project = useEditorStore((s) => s.project);
  const setActiveScreen = useEditorStore((s) => s.setActiveScreen);
  const selectNode = useEditorStore((s) => s.selectNode);
  const setDiagnosticsOpen = useUiStore((s) => s.setDiagnosticsOpen);
  const setPreviewMode = useUiStore((s) => s.setPreviewMode);
  const [filter, setFilter] = useState<Filter>('all');
  const listScrollRef = useRef<HTMLDivElement>(null);

  const issues = useMemo(() => analyzeProjectDiagnostics(project), [project]);
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const visible = useMemo(
    () => (filter === 'all' ? issues : issues.filter((i) => i.severity === filter)),
    [filter, issues],
  );

  useLocomotiveScroll(listScrollRef, { resizeDeps: [visible.length] }, [filter]);

  const jumpTo = (issue: DiagnosticIssue) => {
    setPreviewMode('edit');
    if (issue.screenId) setActiveScreen(issue.screenId);
    if (issue.nodeId) selectNode(issue.nodeId);
  };

  return (
    <section
      aria-label="Project diagnostics"
      className="flex max-h-64 shrink-0 flex-col border-t border-stone-200 bg-white shadow-[0_-8px_24px_rgba(15,23,42,0.06)]"
    >
      <header className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-stone-900">Diagnostics</span>
          <div className="flex items-center gap-1" role="tablist" aria-label="Filter diagnostics">
            {(
              [
                { id: 'all', label: `All (${issues.length})` },
                { id: 'error', label: `Errors (${errorCount})` },
                { id: 'warning', label: `Warnings (${warningCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                  filter === tab.id
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          aria-label="Close diagnostics"
          onClick={() => setDiagnosticsOpen(false)}
          className="flex h-6 w-6 items-center justify-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-900"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </header>

      <div ref={listScrollRef} className="smooth-scroll min-h-0 flex-1 overflow-y-auto p-2">
        {visible.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-6 text-xs text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            <span>No {filter === 'all' ? 'issues' : `${filter}s`} found in this project.</span>
          </div>
        ) : (
          <ul className="space-y-1">
            {visible.map((issue) => (
              <li key={issue.id}>
                <button
                  type="button"
                  onClick={() => jumpTo(issue)}
                  className="group flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition hover:bg-stone-50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {issue.severity === 'error' ? (
                      <XCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" aria-hidden />
                    )}
                    <span className="shrink-0 rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-stone-600">
                      {issue.category}
                    </span>
                    <span className="truncate text-stone-800">{issue.message}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-[11px] text-stone-400 group-hover:text-orange-600">
                    {issue.screenName && <span>{issue.screenName}</span>}
                    {issue.screenId && <ArrowRight className="h-3.5 w-3.5" aria-hidden />}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
