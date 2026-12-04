import { useMemo } from 'react';
import { generateExpoApp } from '@dhoop/codegen';
import { CopyCodeButton } from '../../CopyCodeButton';
import { JsonView } from '../../JsonView';
import { useEditorStore } from '../store';

/** Generated Expo `App.tsx`, read-only. */
export function CodePanel() {
  const project = useEditorStore((s) => s.project);
  const result = useMemo(() => {
    try {
      return { code: generateExpoApp(project) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Could not generate code' };
    }
  }, [project]);

  return (
    <div className="p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-medium text-stone-600">App.tsx (Expo)</span>
        {result.code !== undefined && <CopyCodeButton getCode={() => result.code ?? ''} compact />}
      </div>
      {result.code !== undefined ? (
        <pre className="max-h-[calc(100vh-14rem)] overflow-auto rounded-xl bg-stone-900 p-3 font-mono text-xs leading-relaxed text-stone-100">
          {result.code}
        </pre>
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
