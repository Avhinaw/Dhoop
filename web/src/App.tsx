import { generateExpoApp } from '@dhoop/codegen';
import { useEditorStore } from './editor/store';
import { Palette } from './editor/Palette';
import { Preview } from './editor/Preview';
import { PropertyPanel } from './editor/PropertyPanel';
import { TreePanel } from './editor/TreePanel';
import { CopyCodeButton } from './CopyCodeButton';
import { JsonView } from './JsonView';

const heading = 'mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500';

export function App() {
  const project = useEditorStore((s) => s.project);

  return (
    <div className="min-h-screen bg-neutral-100 p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-neutral-800">
          Dhoop <span className="font-normal text-neutral-500">· {project.name}</span>
        </h1>
        <CopyCodeButton getCode={() => generateExpoApp(project)} />
      </div>

      <div className="flex flex-wrap items-start gap-8">
        <aside className="w-64 shrink-0">
          <h2 className={heading}>Add component</h2>
          <Palette />
          <h2 className={`${heading} mt-6`}>Tree</h2>
          <TreePanel />
        </aside>

        <Preview />

        <aside className="min-w-[300px] flex-1">
          <h2 className={heading}>Properties</h2>
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <PropertyPanel />
          </div>
          <h2 className={`${heading} mt-6`}>Project JSON (read-only)</h2>
          <JsonView value={project} />
        </aside>
      </div>
    </div>
  );
}
