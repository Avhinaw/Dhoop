import { generateExpoApp } from '@dhoop/codegen';
import { NodeRenderer } from '@dhoop/renderer';
import { sampleProject } from '@dhoop/schema';
import { CopyCodeButton } from './CopyCodeButton';
import { JsonView } from './JsonView';
import { PhoneFrame } from './PhoneFrame';

export function App() {
  const screen = sampleProject.screens[0];

  return (
    <div className="min-h-screen bg-neutral-100 p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-neutral-800">
          Dhoop <span className="font-normal text-neutral-500">· {sampleProject.name}</span>
        </h1>
        <CopyCodeButton getCode={() => generateExpoApp(sampleProject)} />
      </div>
      <div className="flex flex-wrap items-start gap-10">
        <PhoneFrame>{screen ? <NodeRenderer node={screen.root} /> : <p>No screens</p>}</PhoneFrame>
        <div className="min-w-[320px] flex-1">
          <h2 className="mb-2 text-sm font-medium text-neutral-600">Project tree (read-only)</h2>
          <JsonView value={sampleProject} />
        </div>
      </div>
    </div>
  );
}
