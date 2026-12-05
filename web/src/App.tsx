import { AddPanel } from './editor/panels/AddPanel';
import { CodePanel, JsonPanel } from './editor/panels/CodePanel';
import { DesignPanel } from './editor/panels/DesignPanel';
import { LayersPanel } from './editor/panels/LayersPanel';
import { ScreensPanel } from './editor/panels/ScreensPanel';
import { PropertyPanel } from './editor/PropertyPanel';
import { Canvas } from './editor/canvas/Canvas';
import { DragGhost } from './editor/canvas/DragGhost';
import { useShortcuts } from './editor/shortcuts';
import { TopBar } from './editor/TopBar';
import { useEditorStore } from './editor/store';
import { useUiStore, type LeftTab, type RightTab } from './editor/uiStore';
import { TabBar } from './ui/primitives';

const LEFT_TABS: readonly { value: LeftTab; label: string }[] = [
  { value: 'add', label: 'Add' },
  { value: 'layers', label: 'Layers' },
];
const RIGHT_TABS: readonly { value: RightTab; label: string }[] = [
  { value: 'screens', label: 'Screens' },
  { value: 'properties', label: 'Properties' },
  { value: 'code', label: 'Code' },
  { value: 'json', label: 'JSON' },
];
const REGULAR_RIGHT_TABS = RIGHT_TABS.slice(0, 2);

export function App() {
  useShortcuts();
  const mode = useUiStore((s) => s.mode);
  const theme = useEditorStore((s) => s.project.theme ?? 'light');
  const leftTab = useUiStore((s) => s.leftTab);
  const rightTab = useUiStore((s) => s.rightTab);
  const setLeftTab = useUiStore((s) => s.setLeftTab);
  const setRightTab = useUiStore((s) => s.setRightTab);
  const advanced = mode === 'advanced';

  return (
    <div data-editor-theme={theme} className="flex h-full flex-col bg-white text-stone-900">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-72 shrink-0 flex-col border-r border-stone-200 bg-white" aria-label="Library">
          {advanced && <TabBar label="Library" value={leftTab} tabs={LEFT_TABS} onChange={setLeftTab} />}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {advanced && leftTab === 'layers' ? <LayersPanel /> : <AddPanel />}
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <Canvas />
        </main>

        <aside className="flex w-80 shrink-0 flex-col border-l border-stone-200 bg-white" aria-label="Inspector">
          <TabBar
            label="Inspector"
            value={rightTab}
            tabs={advanced ? RIGHT_TABS : REGULAR_RIGHT_TABS}
            onChange={setRightTab}
          />
          <div className="min-h-0 flex-1 overflow-y-auto">
            {rightTab === 'screens' ? (
              <ScreensPanel />
            ) : rightTab === 'properties' ? (
              <>
                <DesignPanel />
                {advanced && (
                  <div className="border-t border-stone-200 p-4">
                    <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      All properties
                    </div>
                    <PropertyPanel />
                  </div>
                )}
              </>
            ) : rightTab === 'code' ? (
              <CodePanel />
            ) : (
              <JsonPanel />
            )}
          </div>
        </aside>
      </div>
      <DragGhost />
    </div>
  );
}
