
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';

import { AddPanel } from './editor/panels/AddPanel';
import { CodePanel, JsonPanel } from './editor/panels/CodePanel';
import { DesignPanel } from './editor/panels/DesignPanel';
import { LayersPanel } from './editor/panels/LayersPanel';
import { ScreensPanel } from './editor/panels/ScreensPanel';
import { DataPanel } from './editor/panels/DataPanel';
import { ContextualInspector } from './editor/ContextualInspector';
import { Canvas } from './editor/canvas/Canvas';
import { DragGhost } from './editor/canvas/DragGhost';
import { useShortcuts } from './editor/shortcuts';
import { TopBar } from './editor/TopBar';
import { AiModal } from './editor/AiModal';
import { CloudPanel } from './editor/CloudPanel';
import { DiagnosticsDrawer } from './editor/DiagnosticsDrawer';
import { FlowBuilder } from './editor/FlowBuilder';
import { Templates } from './editor/Templates';
import { BuildPanel } from './editor/BuildPanel';
import { WorkspaceDashboard } from './editor/WorkspaceDashboard';
import { useEditorStore } from './editor/store';
import { useUiStore, type LeftTab, type RightTab } from './editor/uiStore';
import { TabBar } from './ui/primitives';

const LEFT_TABS: readonly { value: LeftTab; label: string }[] = [
  { value: 'add', label: 'Add' },
  { value: 'layers', label: 'Layers' },
];

const RIGHT_TABS: readonly { value: RightTab; label: string }[] = [
  { value: 'screens', label: 'Screens' },
  { value: 'data', label: 'Data' },
  { value: 'properties', label: 'Properties' },
  { value: 'code', label: 'Code' },
  { value: 'json', label: 'JSON' },
];

const REGULAR_RIGHT_TABS = RIGHT_TABS.slice(0, 2);

export function App() {
  useShortcuts();

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [buildOpen, setBuildOpen] = useState(false);
  const [flowOpen, setFlowOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const appRef = useRef<HTMLDivElement>(null);
  const mode = useUiStore((s) => s.mode);
  const previewMode = useUiStore((s) => s.previewMode);
  const diagnosticsOpen = useUiStore((s) => s.diagnosticsOpen);
  const theme = useEditorStore((s) => s.project.theme ?? 'light');
  const leftTab = useUiStore((s) => s.leftTab);
  const rightTab = useUiStore((s) => s.rightTab);

  const setLeftTab = useUiStore((s) => s.setLeftTab);
  const setRightTab = useUiStore((s) => s.setRightTab);

  const advanced = mode === 'advanced';
  const isPlay = previewMode === 'play';

  useLayoutEffect(() => {
    const root = appRef.current;
    if (!root) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { overwrite: 'auto' },
      });

      // 1. Sidebars and editor structure rise smoothly from the bottom first
      tl.from('.glass-topbar, .glass-sidebar, [data-entrance="structure"]', {
        y: 48,
        opacity: 0,
        duration: 0.75,
        stagger: 0.07,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      // 2. Phone glides up from the bottom with a subtle 3D turn and silky deceleration
      tl.from(
        '[data-entrance="phone"]',
        {
          y: 90,
          scale: 0.94,
          rotation: -2.5,
          rotationY: -8,
          rotationX: 6,
          transformPerspective: 1200,
          transformOrigin: 'center center',
          opacity: 0,
          duration: 1.05,
          ease: 'expo.out',
          clearProps: 'transform,opacity',
        },
        '-=0.2',
      );

      // 3. Subtle pointer parallax between background pattern and mobile phone
      let parallaxReady = false;
      const phoneEl = root.querySelector<HTMLElement>('[data-entrance="phone"]');
      tl.eventCallback('onComplete', () => {
        parallaxReady = true;
        if (phoneEl) {
          gsap.set(phoneEl, { transformPerspective: 1400, transformOrigin: 'center center' });
        }
      });

      const phoneX = phoneEl ? gsap.quickTo(phoneEl, 'x', { duration: 0.7, ease: 'power3.out' }) : null;
      const phoneY = phoneEl ? gsap.quickTo(phoneEl, 'y', { duration: 0.7, ease: 'power3.out' }) : null;
      const phoneRotY = phoneEl ? gsap.quickTo(phoneEl, 'rotationY', { duration: 0.8, ease: 'power3.out' }) : null;
      const phoneRotX = phoneEl ? gsap.quickTo(phoneEl, 'rotationX', { duration: 0.8, ease: 'power3.out' }) : null;

      const handlePointerMove = (e: PointerEvent) => {
        if (!parallaxReady || e.buttons !== 0) return;
        const rect = root.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;

        phoneX?.(nx * 10);
        phoneY?.(ny * 8);
        phoneRotY?.(nx * 3.5);
        phoneRotX?.(-ny * 3.5);
      };

      const handlePointerLeave = () => {
        if (!parallaxReady) return;
        phoneX?.(0);
        phoneY?.(0);
        phoneRotY?.(0);
        phoneRotX?.(0);
      };

      root.addEventListener('pointermove', handlePointerMove);
      root.addEventListener('pointerleave', handlePointerLeave);

      return () => {
        root.removeEventListener('pointermove', handlePointerMove);
        root.removeEventListener('pointerleave', handlePointerLeave);
      };
    }, appRef);

    return () => ctx.revert();
  }, []);

  if (dashboardOpen) {
    return (
      <>
        <WorkspaceDashboard
          onBackToEditor={() => setDashboardOpen(false)}
          onOpenAuth={() => {
            setDashboardOpen(false);
            setCloudOpen(true);
          }}
          onOpenBuild={() => setBuildOpen(true)}
        />
        {cloudOpen && <CloudPanel onClose={() => setCloudOpen(false)} />}
        {buildOpen && <BuildPanel onClose={() => setBuildOpen(false)} />}
      </>
    );
  }

  return (
    <div
      ref={appRef}
      className="glass-app flex h-full flex-col bg-white text-stone-900"
    >
      <TopBar
        onOpenThemes={() => setThemesOpen(true)}
        onOpenFlow={() => setFlowOpen(true)}
        onOpenCloud={() => setCloudOpen(true)}
        onOpenDashboard={() => setDashboardOpen(true)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">

        {/* Left Sidebar */}
        {!isPlay && (
          <aside
            data-editor-theme={theme}
            className={`glass-sidebar relative flex min-h-0 shrink-0 flex-col overflow-hidden border-r border-stone-200 bg-white transition-[width] duration-200 ease-in-out ${leftCollapsed ? 'w-11' : 'w-72'
              }`}
            aria-label="Library"
          >
            {/* Sidebar Header */}
            <div className="glass-panel-header mb-1 flex h-10 shrink-0 items-center justify-between border-b border-stone-200 px-2">
              {!leftCollapsed && (
                <span className="text-xs font-semibold text-stone-700">
                  Library
                </span>
              )}

              <button
                type="button"
                onClick={() => setLeftCollapsed((prev) => !prev)}
                aria-label={leftCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={leftCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
              >
                {leftCollapsed ? (
                  <PanelLeftOpen size={16} />
                ) : (
                  <PanelLeftClose size={16} />
                )}
              </button>
            </div>

            {/* Sidebar Content */}
            {!leftCollapsed && (
              <>
                {advanced && (
                  <TabBar
                    label="Library"
                    value={leftTab}
                    tabs={LEFT_TABS}
                    onChange={setLeftTab}
                  />
                )}

                <div className="min-h-0 flex-1 overflow-y-auto">
                  {advanced && leftTab === 'layers' ? (
                    <LayersPanel />
                  ) : (
                    <AddPanel />
                  )}
                </div>
              </>
            )}
          </aside>
        )}

        {/* Main Canvas */}
        <main className="glass-workspace flex min-h-0 min-w-0 flex-1 flex-col">
          <Canvas />
          {diagnosticsOpen && <DiagnosticsDrawer />}
        </main>

        {/* AI Assistant Sidebar (left of Right Inspector) */}
        {!isPlay && (
          <aside
            data-editor-theme={theme}
            aria-hidden={!aiOpen}
            inert={!aiOpen}
            className={`flex min-h-0 shrink-0 flex-col overflow-hidden bg-white transition-[width,opacity,margin,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              aiOpen
                ? 'glass-sidebar ml-0 w-[380px] border-l border-stone-200 opacity-100'
                : 'pointer-events-none -ml-3 w-0 border-l-0 opacity-0'
            }`}
          >
            <div
              className={`h-full w-[380px] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                aiOpen ? 'translate-x-0' : 'translate-x-8'
              }`}
            >
              <AiModal
                variant="sidebar"
                isOpen={aiOpen}
                onClose={() => setAiOpen(false)}
                onOpenCloud={() => {
                  setAiOpen(false);
                  setCloudOpen(true);
                }}
              />
            </div>
          </aside>
        )}

        {/* Right Inspector */}
        {!isPlay && (
          <aside
            data-editor-theme={theme}
            className={`glass-sidebar glass-inspector flex shrink-0 flex-col bg-background transition-[width] duration-200 ease-in-out ${rightCollapsed ? 'w-11' : 'w-80'
              }`}
          >
            {/* Header */}
            <div className="glass-panel-header flex h-10 shrink-0 items-center justify-between border-b border-border border-stone-200 px-2">
              {!rightCollapsed && (
                <span className="truncate text-xs font-semibold text-foreground">
                  Inspector
                </span>
              )}

              <button
                type="button"
                onClick={() => setRightCollapsed((prev) => !prev)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                title={rightCollapsed ? 'Expand inspector' : 'Collapse inspector'}
              >
                {rightCollapsed ? (
                  <PanelRightOpen size={16} />
                ) : (
                  <PanelRightClose size={16} />
                )}
              </button>
            </div>

            {!rightCollapsed && (
              <>
                {advanced && (
                  <div className="shrink-0 p-2">
                    <TabBar
                      label="Inspector"
                      tabs={RIGHT_TABS}
                      value={rightTab}
                      onChange={setRightTab}
                    />
                  </div>
                )}

                <div className="min-h-0 flex-1 overflow-y-auto">
                  {!advanced ? (
                    <DesignPanel />
                  ) : rightTab === 'screens' ? (
                    <ScreensPanel />
                  ) : rightTab === 'data' ? (
                    <DataPanel />
                  ) : rightTab === 'properties' ? (
                    <ContextualInspector />
                  ) : rightTab === 'code' ? (
                    <CodePanel />
                  ) : (
                    <JsonPanel />
                  )}
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      <DragGhost />
      {!isPlay && (
        <button
          type="button"
          onClick={() => setAiOpen((prev) => !prev)}
          aria-expanded={aiOpen}
          aria-label={aiOpen ? 'Close AI Assistant' : 'Open AI Assistant'}
          title={aiOpen ? 'Close AI Assistant' : 'Open AI Assistant'}
          className={`fixed bottom-4 left-4 z-40 flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border bg-orange-50 shadow-lg transition-all duration-200 hover:scale-105 hover:bg-orange-100 active:scale-95 ${
            aiOpen
              ? 'border-orange-500 ring-2 ring-orange-400/60'
              : 'border-orange-200'
          }`}
        >
          <img
            src="/favicon.webp"
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover"
          />
        </button>
      )}
      {cloudOpen && <CloudPanel onClose={() => setCloudOpen(false)} />}
      {flowOpen && <FlowBuilder onClose={() => setFlowOpen(false)} />}
      {themesOpen && <Templates onClose={() => setThemesOpen(false)} />}
      {buildOpen && <BuildPanel onClose={() => setBuildOpen(false)} />}
    </div>
  );
}
