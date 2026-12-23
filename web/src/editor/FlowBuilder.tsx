import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type WheelEvent } from 'react';
import type { LogicAction, Node } from '@dhoop/schema';
import { EDITOR_ID_PREFIX, NodeRenderer, nodeIdFromDomId } from '@dhoop/renderer';
import {
  ArrowRightCircle,
  Check,
  Clock,
  Eye,
  EyeOff,
  GitBranch,
  Globe,
  LayoutGrid,
  MessageSquare,
  Minus,
  MousePointerClick,
  Palette,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sliders,
  ToggleLeft,
  Trash2,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { PhoneFrame } from '../PhoneFrame';
import { CustomColorPicker } from '../ui/CustomColorPicker';
import { useEditorStore } from './store';
import { useUiStore } from './uiStore';

type Kind = 'tap' | 'if' | 'api' | 'show' | 'hide' | 'style' | 'go' | 'set' | 'toggle' | 'inc' | 'dec' | 'toast' | 'wait';
type Category = 'all' | 'trigger' | 'logic' | 'action';
type Block = { id: string; kind: Kind; x: number; y: number; a: string; b: string };
type Wire = { from: string; port: number; to: string };
type Flow = { blocks: Block[]; wires: Wire[] };
type NamedFlow = { id: string; name: string; flow: Flow };
type FlowCollection = { activeId: string; flows: NamedFlow[] };

type KindMeta = {
  name: string;
  badge: string;
  category: Exclude<Category, 'all'>;
  outs: string[];
  a?: string;
  b?: string;
  icon: LucideIcon;
  accent: string;
  ring: string;
};

const KINDS: Record<Kind, KindMeta> = {
  tap: {
    name: 'When tapped',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'element',
    icon: Zap,
    accent: 'bg-orange-500/20 text-orange-300 border-orange-400/30',
    ring: 'border-orange-400/60',
  },
  if: {
    name: 'If condition',
    badge: 'Logic',
    category: 'logic',
    outs: ['Yes', 'No'],
    a: 'Variable',
    b: 'Equals',
    icon: GitBranch,
    accent: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
    ring: 'border-violet-400/60',
  },
  api: {
    name: 'API call',
    badge: 'Action',
    category: 'action',
    outs: ['Success', 'Error'],
    a: 'request',
    b: 'result',
    icon: Globe,
    accent: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
    ring: 'border-sky-400/60',
  },
  go: {
    name: 'Go to screen',
    badge: 'Action',
    category: 'action',
    outs: ['Then'],
    a: 'screen',
    icon: ArrowRightCircle,
    accent: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
    ring: 'border-indigo-400/60',
  },
  show: {
    name: 'Show element',
    badge: 'Action',
    category: 'action',
    outs: ['Then'],
    a: 'element',
    icon: Eye,
    accent: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
    ring: 'border-emerald-400/60',
  },
  hide: {
    name: 'Hide element',
    badge: 'Action',
    category: 'action',
    outs: ['Then'],
    a: 'element',
    icon: EyeOff,
    accent: 'bg-teal-500/20 text-teal-300 border-teal-400/30',
    ring: 'border-teal-400/60',
  },
  style: {
    name: 'Change style',
    badge: 'Action',
    category: 'action',
    outs: ['Then'],
    a: 'element',
    b: 'Style',
    icon: Palette,
    accent: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
    ring: 'border-rose-400/60',
  },
  set: {
    name: 'Set variable',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    b: 'Value',
    icon: Sliders,
    accent: 'bg-pink-500/20 text-pink-300 border-pink-400/30',
    ring: 'border-pink-400/60',
  },
  toggle: {
    name: 'Toggle state',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    icon: ToggleLeft,
    accent: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/30',
    ring: 'border-fuchsia-400/60',
  },
  inc: {
    name: 'Increment (+1)',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    icon: Plus,
    accent: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30',
    ring: 'border-cyan-400/60',
  },
  dec: {
    name: 'Decrement (-1)',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    icon: Minus,
    accent: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
    ring: 'border-rose-400/60',
  },
  toast: {
    name: 'Show message',
    badge: 'Action',
    category: 'action',
    outs: ['Then'],
    a: 'Message',
    icon: MessageSquare,
    accent: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    ring: 'border-amber-400/60',
  },
  wait: {
    name: 'Delay',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Seconds',
    icon: Clock,
    accent: 'bg-stone-500/25 text-stone-300 border-stone-400/30',
    ring: 'border-stone-400/50',
  },
};

const W = 248;
const H = 104;
const GRID = 16;
const snap = (v: number) => Math.round(v / GRID) * GRID;
const uid = () => Math.random().toString(36).slice(2, 8);
const start = (): Flow => ({ blocks: [{ id: uid(), kind: 'tap', x: 192, y: 48, a: '', b: '' }], wires: [] });
const walk = (node: Node): Node[] => [node, ...node.children.flatMap(walk)];
const parseStyleSpec = (raw: string): { prop: string; value: string } => {
  const idx = raw.indexOf(':');
  if (idx === -1) return { prop: 'color', value: raw || '#ef4444' };
  return { prop: raw.slice(0, idx) || 'color', value: raw.slice(idx + 1) || '#ef4444' };
};

const applyTestVisuals = (
  node: Node,
  hidden: Record<string, boolean>,
  styles: Record<string, Record<string, unknown>>,
): Node => {
  const override = styles[node.id];
  const nextColor = override?.color;
  return {
    ...node,
    ...(override ? { style: { ...node.style, ...override } } : {}),
    ...(typeof nextColor === 'string' && 'color' in node.props
      ? { props: { ...node.props, color: nextColor } }
      : {}),
    children: node.children
      .filter((c) => !hidden[c.id])
      .map((c) => applyTestVisuals(c, hidden, styles)),
  };
};

function actionToBlock(act: LogicAction, x: number, y: number): Block | null {
  const bId = uid();
  if (act.type === 'navigate') return { id: bId, kind: 'go', x, y, a: act.screenId ?? '', b: '' };
  if (act.type === 'showMessage') return { id: bId, kind: 'toast', x, y, a: act.message ?? '', b: '' };
  if (act.type === 'setVariable') return { id: bId, kind: 'set', x, y, a: act.variableId ?? '', b: String(act.value ?? '') };
  if (act.type === 'toggleVariable') return { id: bId, kind: 'toggle', x, y, a: act.variableId ?? '', b: '' };
  if (act.type === 'incrementVariable') return { id: bId, kind: 'inc', x, y, a: act.variableId ?? '', b: '' };
  if (act.type === 'decrementVariable') return { id: bId, kind: 'dec', x, y, a: act.variableId ?? '', b: '' };
  if (act.type === 'wait') return { id: bId, kind: 'wait', x, y, a: String((act.delayMs ?? 1000) / 1000), b: '' };
  if (act.type === 'setVisibility') return { id: bId, kind: act.visible === false ? 'hide' : 'show', x, y, a: act.targetNodeId ?? '', b: '' };
  if (act.type === 'setStyle') return { id: bId, kind: 'style', x, y, a: act.targetNodeId ?? '', b: `${act.styleProp ?? 'color'}:${String(act.value ?? '#ef4444')}` };
  if (act.type === 'apiRequest') return { id: bId, kind: 'api', x, y, a: act.requestId ?? '', b: '' };
  return null;
}

function importFlowsByScreen(project: ReturnType<typeof useEditorStore.getState>['project']): NamedFlow[] {
  const nodeScreenMap = new Map<string, string>();
  for (const screen of project.screens) {
    for (const node of walk(screen.root)) {
      nodeScreenMap.set(node.id, screen.id);
    }
  }

  const screenBuckets = new Map<string, { name: string; blocks: Block[]; wires: Wire[]; col: number }>();
  const multiScreen = { blocks: [] as Block[], wires: [] as Wire[], col: 0 };

  for (const screen of project.screens) {
    for (const node of walk(screen.root)) {
      const actions = node.actions ?? [];
      const navTarget = typeof node.props.navigateTo === 'string' && node.props.navigateTo ? node.props.navigateTo : '';
      const behaviors = node.conditionalBehaviors ?? [];
      const hasNavProp = Boolean(navTarget) && !actions.some((a) => a.type === 'navigate' && a.screenId === navTarget);
      if (actions.length === 0 && !hasNavProp && behaviors.length === 0) continue;

      const touchedScreens = new Set<string>([screen.id]);
      if (hasNavProp) touchedScreens.add(navTarget);
      for (const act of [...actions, ...behaviors.flatMap((b) => b.actions)]) {
        if (act.type === 'navigate' && act.screenId) touchedScreens.add(act.screenId);
        if (act.type === 'setVisibility' && act.targetNodeId) {
          const targetScreen = nodeScreenMap.get(act.targetNodeId);
          if (targetScreen) touchedScreens.add(targetScreen);
        }
      }

      const isMulti = touchedScreens.size >= 2;
      const bucket = isMulti
        ? multiScreen
        : (screenBuckets.get(screen.id) ?? (() => {
            const created = { name: screen.name, blocks: [] as Block[], wires: [] as Wire[], col: 0 };
            screenBuckets.set(screen.id, created);
            return created;
          })());

      const tapId = uid();
      const x = 64 + bucket.col * 304;
      bucket.blocks.push({ id: tapId, kind: 'tap', x, y: 48, a: node.id, b: '' });
      let prevId = tapId;
      let row = 1;

      if (hasNavProp) {
        const goId = uid();
        bucket.blocks.push({ id: goId, kind: 'go', x, y: 48 + row * 160, a: navTarget, b: '' });
        bucket.wires.push({ from: prevId, port: 0, to: goId });
        prevId = goId;
        row += 1;
      }

      for (const act of actions) {
        const blk = actionToBlock(act, x, 48 + row * 160);
        if (!blk) continue;
        bucket.blocks.push(blk);
        bucket.wires.push({ from: prevId, port: 0, to: blk.id });
        prevId = blk.id;
        row += 1;
      }

      for (const beh of behaviors) {
        const ifId = uid();
        bucket.blocks.push({
          id: ifId,
          kind: 'if',
          x,
          y: 48 + row * 160,
          a: beh.condition.path || beh.condition.requestId || 'response',
          b: beh.condition.value ?? beh.condition.operator,
        });
        bucket.wires.push({ from: prevId, port: 0, to: ifId });
        let branchPrev = ifId;
        let branchRow = row + 1;
        for (const act of beh.actions) {
          const blk = actionToBlock(act, x, 48 + branchRow * 160);
          if (!blk) continue;
          bucket.blocks.push(blk);
          bucket.wires.push({ from: branchPrev, port: 0, to: blk.id });
          branchPrev = blk.id;
          branchRow += 1;
        }
        prevId = ifId;
        row = branchRow;
      }

      bucket.col += 1;
    }
  }

  const result: NamedFlow[] = [];
  for (const [screenId, bucket] of screenBuckets.entries()) {
    result.push({ id: `screen-${screenId}`, name: bucket.name, flow: { blocks: bucket.blocks, wires: bucket.wires } });
  }
  if (multiScreen.blocks.length > 0) {
    result.push({ id: 'multi-screen', name: 'Multi-Screen Flows', flow: { blocks: multiScreen.blocks, wires: multiScreen.wires } });
  }
  if (result.length === 0) {
    const first = project.screens[0];
    result.push({ id: `screen-${first?.id ?? 'main'}`, name: first?.name ?? 'Main Flow', flow: start() });
  }
  return result;
}

function normalizeCollection(raw: unknown, project: ReturnType<typeof useEditorStore.getState>['project']): FlowCollection {
  if (raw && typeof raw === 'object' && 'flows' in raw && Array.isArray((raw as FlowCollection).flows) && (raw as FlowCollection).flows.length > 0) {
    const col = raw as FlowCollection;
    const first = col.flows[0]!;
    const activeExists = col.flows.some((f) => f.id === col.activeId);
    return { activeId: activeExists ? col.activeId : first.id, flows: col.flows };
  }
  if (raw && typeof raw === 'object' && 'blocks' in raw && Array.isArray((raw as Flow).blocks)) {
    const id = 'app-logic';
    return { activeId: id, flows: [{ id, name: 'App Logic', flow: raw as Flow }] };
  }
  const flows = importFlowsByScreen(project);
  return { activeId: flows[0]!.id, flows };
}

export function FlowBuilder({ onClose }: { onClose: () => void }) {
  const project = useEditorStore((s) => s.project);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const deviceType = useUiStore((s) => s.deviceType);
  const viewportWidth = useUiStore((s) => s.viewportWidth);
  const viewportHeight = useUiStore((s) => s.viewportHeight);
  const storageKey = `dhoop-flow:${project.name}`;
  const [collection, setCollection] = useState<FlowCollection>(() => {
    try {
      if (project.flow) return normalizeCollection(project.flow, project);
      const saved = localStorage.getItem(storageKey);
      return normalizeCollection(saved ? JSON.parse(saved) : null, project);
    } catch {
      return normalizeCollection(null, project);
    }
  });
  const activeNamedFlow = collection.flows.find((f) => f.id === collection.activeId) ?? collection.flows[0];
  const flow = activeNamedFlow?.flow ?? start();
  const setFlow = (updater: Flow | ((prev: Flow) => Flow)) => {
    setCollection((prev) => ({
      ...prev,
      flows: prev.flows.map((item) =>
        item.id === prev.activeId
          ? { ...item, flow: typeof updater === 'function' ? updater(item.flow) : updater }
          : item,
      ),
    }));
  };
  const [creatingFlow, setCreatingFlow] = useState(false);
  const [newFlowName, setNewFlowName] = useState('');
  const [renamingFlow, setRenamingFlow] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [category, setCategory] = useState<Category>('all');
  const [link, setLink] = useState<{ from: string; port: number; dragging: boolean } | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(() => flow.blocks[0]?.id ?? null);
  const [selectedWire, setSelectedWire] = useState<{ from: string; port: number } | null>(null);
  const [pickingForBlockId, setPickingForBlockId] = useState<string | null>(null);
  const [pickHint, setPickHint] = useState<string | null>(null);
  const [phonePos, setPhonePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [phoneDrag, setPhoneDrag] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [screenFilter, setScreenFilter] = useState<string>('all');
  const [elementQuery, setElementQuery] = useState<string>('');
  const [drag, setDrag] = useState<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [panning, setPanning] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [log, setLog] = useState<string[]>([]);
  const [lit, setLit] = useState<string[]>([]);
  const [activeBlock, setActiveBlock] = useState<string | null>(null);
  const [testingPhone, setTestingPhone] = useState(false);
  const [testScreenId, setTestScreenId] = useState<string>(() => activeScreenId || project.screens[0]?.id || '');
  const [testToast, setTestToast] = useState<string | null>(null);
  const [testHidden, setTestHidden] = useState<Record<string, boolean>>({});
  const [testStyles, setTestStyles] = useState<Record<string, Record<string, unknown>>>({});
  const [testHighlightId, setTestHighlightId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const runTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (runTimerRef.current !== null) window.clearTimeout(runTimerRef.current);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(collection));
    } catch {
      /* storage unavailable */
    }
  }, [collection, storageKey]);

  const elements = project.screens.flatMap((s) =>
    walk(s.root).slice(1).map((n) => ({
      value: n.id,
      screenId: s.id,
      type: n.type,
      label: `${s.name}: [${n.type}] ${String(n.props.title ?? n.props.text ?? n.id)}`,
      shortLabel: `[${n.type}] ${String(n.props.title ?? n.props.text ?? n.id)}`,
    })),
  );
  const screens = project.screens.map((s) => ({ value: s.id, label: s.name }));
  const requests = (project.apiRequests ?? []).map((r) => ({ value: r.id, label: r.name }));
  const variables = (project.variables ?? []).map((v) => ({ value: v.id, label: v.name }));

  const [pickingScreenId, setPickingScreenId] = useState<string>(() => activeScreenId || project.screens[0]?.id || '');

  const startPickingFromScreen = (blockId: string) => {
    setPickHint(null);
    setPickingScreenId(activeScreenId || project.screens[0]?.id || '');
    setPickingForBlockId(blockId);
  };

  const handleScreenElementClick = (event: MouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (!pickingForBlockId) return;
    const target = event.target instanceof Element ? event.target : null;
    const hit = target?.closest(`[id^="${EDITOR_ID_PREFIX}"]`);
    if (!hit) return;
    const pickedId = nodeIdFromDomId(hit.id);
    if (!pickedId) return;
    const block = flow.blocks.find((b) => b.id === pickingForBlockId);
    const picked = elements.find((el) => el.value === pickedId);
    if (!block || !picked) return;
    setFlow((f) => ({
      ...f,
      blocks: f.blocks.map((b) => (b.id === pickingForBlockId ? { ...b, a: pickedId } : b)),
    }));
    setPickingForBlockId(null);
    setPickHint(null);
  };

  const apply = () => {
    const { updateLogic, updateProjectFoundation } = useEditorStore.getState();
    const nodes = project.screens.flatMap((s) => walk(s.root));
    const notes: string[] = [];
    const perNodeActions = new Map<string, LogicAction[]>();

    for (const named of collection.flows) {
      const f = named.flow;
      const next = (id: string, port = 0) => f.blocks.find((b) => b.id === f.wires.find((w) => w.from === id && w.port === port)?.to);

      const compileLinear = (
        startBlock: Block | undefined,
        seen: Set<string>,
        trigger: LogicAction['trigger'],
      ): LogicAction[] => {
        const result: LogicAction[] = [];
        for (let b = startBlock; b && !seen.has(b.id); b = next(b.id)) {
          seen.add(b.id);
          const base = { id: `flow-${b.id}`, trigger };
          if (b.kind === 'go' && b.a) {
            result.push({ ...base, type: 'navigate', screenId: b.a });
          } else if (b.kind === 'toast') {
            result.push({ ...base, type: 'showMessage', message: b.a || 'Done' });
          } else if (b.kind === 'set' && b.a) {
            result.push({ ...base, type: 'setVariable', variableId: b.a, value: b.b });
          } else if (b.kind === 'toggle' && b.a) {
            result.push({ ...base, type: 'toggleVariable', variableId: b.a });
          } else if (b.kind === 'inc' && b.a) {
            result.push({ ...base, type: 'incrementVariable', variableId: b.a });
          } else if (b.kind === 'dec' && b.a) {
            result.push({ ...base, type: 'decrementVariable', variableId: b.a });
          } else if (b.kind === 'wait') {
            const seconds = Math.max(0, Number(b.a) || 1);
            result.push({ ...base, type: 'wait', delayMs: Math.round(seconds * 1000) });
          } else if ((b.kind === 'show' || b.kind === 'hide') && b.a) {
            result.push({ ...base, type: 'setVisibility', targetNodeId: b.a, visible: b.kind === 'show' });
          } else if (b.kind === 'style' && b.a) {
            const spec = parseStyleSpec(b.b);
            result.push({ ...base, type: 'setStyle', targetNodeId: b.a, styleProp: spec.prop, value: spec.value });
          } else if (b.kind === 'api' && b.a) {
            const ok = next(b.id, 0);
            const fail = next(b.id, 1);
            result.push({
              ...base,
              type: 'apiRequest',
              requestId: b.a,
              ...(ok?.kind === 'go' && ok.a ? { screenId: ok.a } : {}),
              ...(fail?.kind === 'toast' ? { message: fail.a || 'Request failed' } : {}),
            });
            break;
          } else if (b.kind === 'if') {
            const yesActions = compileLinear(next(b.id, 0), new Set(seen), trigger);
            result.push(...yesActions);
            break;
          } else {
            notes.push(`[${named.name}] Skipped incomplete "${KINDS[b.kind].name}" block.`);
            break;
          }
        }
        return result;
      };

      f.blocks.filter((b) => b.kind === 'tap').forEach((tap) => {
        const node = nodes.find((n) => n.id === tap.a);
        if (!node) {
          return void notes.push(`[${named.name}] Not saved: "When tapped" needs a target element.`);
        }
        const trigger: LogicAction['trigger'] =
          tap.b === 'onDoublePress' || tap.b === 'onLongPress' ? tap.b : 'onPress';
        const seen = new Set<string>();
        const actions = compileLinear(next(tap.id), seen, trigger);
        if (node.props.navigateTo) notes.push(`[${named.name}] Element also has its own "navigate to" setting.`);
        const existing = perNodeActions.get(node.id) ?? [];
        perNodeActions.set(node.id, [...existing, ...actions]);
      });
    }

    for (const [nodeId, actions] of perNodeActions.entries()) {
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) continue;
      const result = updateLogic(node.id, actions, node.conditionalBehaviors ?? []);
      notes.push(result.ok ? `Saved ${actions.length} action(s) to ${node.type}.` : result.error);
    }

    const saved = updateProjectFoundation({ flow: collection });
    setLog(saved.ok ? notes : [...notes, saved.error]);
  };

  const createNamedFlow = () => {
    const trimmed = newFlowName.trim();
    if (!trimmed) return;
    const id = `flow-${uid()}`;
    const fresh = start();
    setCollection((prev) => ({
      activeId: id,
      flows: [...prev.flows, { id, name: trimmed, flow: fresh }],
    }));
    setSelectedBlockId(fresh.blocks[0]?.id ?? null);
    setSelectedWire(null);
    setLit([]);
    setLog([]);
    setCreatingFlow(false);
    setNewFlowName('');
  };

  const commitRenameFlow = () => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      setCollection((prev) => ({
        ...prev,
        flows: prev.flows.map((f) => (f.id === prev.activeId ? { ...f, name: trimmed } : f)),
      }));
    }
    setRenamingFlow(false);
  };

  const deleteActiveFlow = () => {
    if (collection.flows.length <= 1) return;
    setCollection((prev) => {
      const remaining = prev.flows.filter((f) => f.id !== prev.activeId);
      const nextActive = remaining[0];
      if (!nextActive) return prev;
      setSelectedBlockId(nextActive.flow.blocks[0]?.id ?? null);
      return { activeId: nextActive.id, flows: remaining };
    });
    setSelectedWire(null);
    setLit([]);
    setLog([]);
  };

  const syncFromApp = () => {
    const syncedFlows = importFlowsByScreen(project);
    setCollection((prev) => {
      const customFlows = prev.flows.filter((f) => !f.id.startsWith('screen-') && f.id !== 'multi-screen' && f.id !== 'app-logic');
      const merged = [...syncedFlows, ...customFlows];
      const nextActive = merged.some((f) => f.id === prev.activeId) ? prev.activeId : syncedFlows[0]!.id;
      const activeObj = merged.find((f) => f.id === nextActive);
      setSelectedBlockId(activeObj?.flow.blocks[0]?.id ?? null);
      return { activeId: nextActive, flows: merged };
    });
    setSelectedWire(null);
    setLit([]);
    setLog([`Synced ${syncedFlows.length} screen/multi-screen flow(s) from app logic.`]);
  };

  const patch = (id: string, change: Partial<Block>) =>
    setFlow((f) => ({ ...f, blocks: f.blocks.map((b) => (b.id === id ? { ...b, ...change } : b)) }));

  const add = (kind: Kind, pos?: { x: number; y: number }) => {
    const newId = uid();
    setFlow((f) => {
      const selected = f.blocks.find((b) => b.id === selectedBlockId);
      const x = pos ? snap(Math.max(0, pos.x - W / 2)) : selected ? selected.x : snap(192 + (f.blocks.length % 3) * 288);
      const y = pos ? snap(Math.max(0, pos.y - H / 2)) : selected ? selected.y + 160 : snap(48 + Math.floor(f.blocks.length / 3) * 160);
      const nextWires =
        !pos && selected && kind !== 'tap' && !f.wires.some((w) => w.from === selected.id && w.port === 0)
          ? [...f.wires, { from: selected.id, port: 0, to: newId }]
          : f.wires;
      return { blocks: [...f.blocks, { id: newId, kind, a: '', b: '', x, y }], wires: nextWires };
    });
    setSelectedBlockId(newId);
    setSelectedWire(null);
  };

  const remove = (id: string) => {
    setFlow((f) => ({ blocks: f.blocks.filter((b) => b.id !== id), wires: f.wires.filter((w) => w.from !== id && w.to !== id) }));
    if (selectedBlockId === id) setSelectedBlockId(null);
  };

  const connect = (to: string) => {
    if (!link || link.from === to) return;
    setFlow((f) => ({
      ...f,
      wires: [...f.wires.filter((w) => w.from !== link.from || w.port !== link.port), { from: link.from, port: link.port, to }],
    }));
    setLink(null);
    setCursor(null);
  };

  const autoLayout = () => {
    setFlow((f) => {
      const placed = new Map<string, { x: number; y: number }>();
      const roots = f.blocks.filter((b) => b.kind === 'tap');
      const queue: Array<{ id: string; col: number; row: number }> = roots.map((r, i) => ({ id: r.id, col: i, row: 0 }));
      const rowCols: Record<number, number> = {};
      while (queue.length > 0) {
        const cur = queue.shift()!;
        if (placed.has(cur.id)) continue;
        const col = Math.max(cur.col, rowCols[cur.row] ?? 0);
        rowCols[cur.row] = col + 1;
        placed.set(cur.id, { x: 64 + col * 288, y: 48 + cur.row * 160 });
        const outs = f.wires.filter((w) => w.from === cur.id).sort((a, b) => a.port - b.port);
        outs.forEach((w, idx) => queue.push({ id: w.to, col: col + idx, row: cur.row + 1 }));
      }
      let extraCol = Object.values(rowCols).reduce((m, v) => Math.max(m, v), 0);
      f.blocks.forEach((b) => {
        if (!placed.has(b.id)) {
          placed.set(b.id, { x: 64 + extraCol * 288, y: 48 });
          extraCol += 1;
        }
      });
      return { ...f, blocks: f.blocks.map((b) => ({ ...b, ...(placed.get(b.id) ?? {}) })) };
    });
    setPan({ x: 0, y: 0 });
  };

  const clampPan = (x: number, y: number, z = zoom) => {
    const r = canvasRef.current?.getBoundingClientRect();
    if (!r) return { x: Math.min(0, x), y: Math.min(0, y) };
    const maxX = flow.blocks.reduce((m, b) => Math.max(m, b.x + W + 48), 0);
    const maxY = flow.blocks.reduce((m, b) => Math.max(m, b.y + H + 64), 0);
    const minX = Math.min(0, r.width - maxX * z);
    const minY = Math.min(0, r.height - maxY * z);
    return { x: Math.max(minX, Math.min(0, x)), y: Math.max(minY, Math.min(0, y)) };
  };

  const applyZoom = (nextZoom: number) => {
    const clampedZ = Math.min(1.75, Math.max(0.5, Number(nextZoom.toFixed(2))));
    setZoom(clampedZ);
    setPan((p) => clampPan(p.x, p.y, clampedZ));
  };

  const toCanvas = (clientX: number, clientY: number) => {
    const r = canvasRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return { x: (clientX - r.left - pan.x) / zoom, y: (clientY - r.top - pan.y) / zoom };
  };

  const handleCanvasPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (link) setCursor(toCanvas(e.clientX, e.clientY));
    if (drag) {
      const nx = snap(Math.max(0, drag.origX + (e.clientX - drag.startX) / zoom));
      const ny = snap(Math.max(0, drag.origY + (e.clientY - drag.startY) / zoom));
      patch(drag.id, { x: nx, y: ny });
      return;
    }
    if (panning) {
      setPan(clampPan(panning.origX + (e.clientX - panning.startX), panning.origY + (e.clientY - panning.startY)));
    }
  };

  const handleCanvasPointerUp = () => {
    setDrag(null);
    setPanning(null);
    if (link?.dragging) {
      setLink(null);
      setCursor(null);
    }
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      applyZoom(zoom + (e.deltaY < 0 ? 0.1 : -0.1));
    } else {
      setPan((p) => clampPan(p.x - e.deltaX, p.y - e.deltaY));
    }
  };

  const stopTest = () => {
    if (runTimerRef.current !== null) {
      window.clearTimeout(runTimerRef.current);
      runTimerRef.current = null;
    }
    setTestingPhone(false);
    setActiveBlock(null);
    setTestToast(null);
    setTestHighlightId(null);
  };

  const run = (onlyTapBlockId?: string) => {
    if (runTimerRef.current !== null) {
      window.clearTimeout(runTimerRef.current);
      runTimerRef.current = null;
    }
    const vars: Record<string, string> = {};
    const steps: Array<{ block: Block; line: string; delay: number }> = [];
    const seen: string[] = [];
    const visit = (id: string) => {
      const block = flow.blocks.find((b) => b.id === id);
      if (!block) return;
      if (seen.includes(id)) {
        steps.push({ block, line: 'Stopped: the flow loops back on itself.', delay: 300 });
        return;
      }
      seen.push(id);
      const { kind, a, b } = block;
      const target = [...elements, ...screens, ...requests, ...variables].find((o) => o.value === a)?.label ?? (a || '(not set)');
      let port = 0;
      if (kind === 'if') port = (vars[a] ?? '') === b ? 0 : 1;
      if (kind === 'api') port = b === 'error' ? 1 : 0;
      if (kind === 'set') vars[a] = b;
      if (kind === 'toggle') vars[a] = vars[a] === 'true' ? 'false' : 'true';
      if (kind === 'inc') vars[a] = String((Number(vars[a]) || 0) + 1);
      if (kind === 'dec') vars[a] = String((Number(vars[a]) || 0) - 1);
      const tapSuffix = kind === 'tap' ? (b === 'onDoublePress' ? ' (2x)' : b === 'onLongPress' ? ' (Hold)' : '') : '';
      const line = `${KINDS[kind].name}${tapSuffix}: ${target}${kind === 'set' || kind === 'toggle' || kind === 'inc' || kind === 'dec' ? ` = ${vars[a] ?? '""'}` : ''}${kind === 'if' || kind === 'api' ? ` → ${KINDS[kind].outs[port]}` : ''}`;
      const delay = kind === 'wait' ? Math.min(1400, Math.max(350, (Number(a) || 1) * 500)) : 520;
      steps.push({ block, line, delay });
      const next = flow.wires.find((w) => w.from === id && w.port === port);
      if (next) visit(next.to);
    };
    const findRootTap = (startId: string): Block | undefined => {
      const visited = new Set<string>();
      let cur = flow.blocks.find((b) => b.id === startId);
      while (cur && !visited.has(cur.id)) {
        if (cur.kind === 'tap') return cur;
        visited.add(cur.id);
        const incoming = flow.wires.find((w) => w.to === cur!.id);
        cur = incoming ? flow.blocks.find((b) => b.id === incoming.from) : undefined;
      }
      return undefined;
    };

    const selectedRoot = !onlyTapBlockId && selectedBlockId ? findRootTap(selectedBlockId) : undefined;
    const roots = onlyTapBlockId
      ? flow.blocks.filter((b) => b.id === onlyTapBlockId)
      : selectedRoot
        ? [selectedRoot]
        : flow.blocks.filter((b) => b.kind === 'tap');
    roots.forEach((b) => visit(b.id));
    if (steps.length === 0) {
      setLog(['Add a "When tapped" block to test run.']);
      setLit([]);
      setActiveBlock(null);
      return;
    }

    const firstTap = roots[0];
    const firstEl = firstTap ? elements.find((el) => el.value === firstTap.a) : undefined;
    setTestScreenId(firstEl?.screenId ?? (activeScreenId || project.screens[0]?.id || ''));
    setTestHidden({});
    setTestStyles({});
    setTestToast(null);
    setTestHighlightId(null);
    setTestingPhone(true);
    setLog([]);
    setLit([]);

    const advance = (idx: number) => {
      const step = steps[idx];
      if (!step) {
        setActiveBlock(null);
        setTestHighlightId(null);
        return;
      }
      const { block, line, delay } = step;
      setActiveBlock(block.id);
      setLit((prev) => (prev.includes(block.id) ? prev : [...prev, block.id]));
      setLog((prev) => [...prev, line]);

      if (block.kind === 'tap' && block.a) {
        const el = elements.find((item) => item.value === block.a);
        if (el) setTestScreenId(el.screenId);
        setTestHighlightId(block.a);
      } else {
        setTestHighlightId(null);
      }
      if (block.kind === 'go' && block.a) {
        setTestScreenId(block.a);
      } else if (block.kind === 'show' && block.a) {
        setTestHidden((h) => ({ ...h, [block.a]: false }));
      } else if (block.kind === 'hide' && block.a) {
        setTestHidden((h) => ({ ...h, [block.a]: true }));
      } else if (block.kind === 'style' && block.a) {
        const spec = parseStyleSpec(block.b);
        const isNum = ['opacity', 'borderRadius', 'borderWidth', 'fontSize', 'padding'].includes(spec.prop);
        setTestStyles((prev) => ({
          ...prev,
          [block.a]: { ...(prev[block.a] ?? {}), [spec.prop]: isNum ? Number(spec.value) || 0 : spec.value },
        }));
      } else if (block.kind === 'toast') {
        setTestToast(block.a || 'Done');
      }

      runTimerRef.current = window.setTimeout(() => advance(idx + 1), delay);
    };
    advance(0);
  };

  const portX = (block: Block, port: number) => {
    const count = KINDS[block.kind].outs.length;
    if (count === 1) return block.x + W / 2;
    return block.x + (port === 0 ? W * 0.32 : W * 0.68);
  };

  const describeBlock = (block: Block) => {
    const def = KINDS[block.kind];
    const lookup = [...elements, ...screens, ...requests, ...variables].find((o) => o.value === block.a)?.label;
    if (block.kind === 'tap') {
      const mode = block.b === 'onDoublePress' ? '2x · ' : block.b === 'onLongPress' ? 'Hold · ' : '';
      return `${mode}${lookup || 'Choose element'}`;
    }
    if (block.kind === 'api') return lookup ? `${lookup} (${block.b === 'error' ? 'Error' : 'Success'})` : 'Select API request';
    if (block.kind === 'style') {
      const spec = parseStyleSpec(block.b);
      return lookup ? `${lookup} · ${spec.prop}: ${spec.value}` : `Set ${spec.prop}: ${spec.value}`;
    }
    if (block.kind === 'set') return lookup || block.a ? `${lookup ?? block.a} = ${block.b || '""'}` : 'Set variable';
    if (block.kind === 'toggle') return lookup || block.a ? `Toggle ${lookup ?? block.a}` : 'Toggle variable';
    if (block.kind === 'inc') return lookup || block.a ? `${lookup ?? block.a} + 1` : 'Increment variable';
    if (block.kind === 'dec') return lookup || block.a ? `${lookup ?? block.a} - 1` : 'Decrement variable';
    if (block.kind === 'if') return lookup || block.a ? `If ${lookup ?? block.a} == ${block.b || '""'}` : 'Configure condition';
    if (block.kind === 'wait') return `Wait ${block.a || '1'}s`;
    if (block.kind === 'toast') return block.a || 'Enter message';
    return lookup || `Choose ${def.a ?? 'target'}`;
  };

  const selectedBlock = flow.blocks.find((b) => b.id === selectedBlockId) ?? null;
  const isElementPicker = selectedBlock ? KINDS[selectedBlock.kind].a === 'element' : false;
  const isVarBlock = selectedBlock
    ? ['set', 'if', 'toggle', 'inc', 'dec'].includes(selectedBlock.kind)
    : false;
  const selectedOptions = selectedBlock
    ? selectedBlock.kind === 'tap' || KINDS[selectedBlock.kind].a === 'element'
      ? elements
          .filter((el) => screenFilter === 'all' || el.screenId === screenFilter)
          .filter((el) => !elementQuery.trim() || el.label.toLowerCase().includes(elementQuery.trim().toLowerCase()))
          .map((el) => ({ value: el.value, label: screenFilter === 'all' ? el.label : el.shortLabel }))
      : KINDS[selectedBlock.kind].a === 'screen'
        ? screens
        : KINDS[selectedBlock.kind].a === 'request'
          ? requests
          : isVarBlock && variables.length > 0
            ? variables
            : null
    : null;

  const pill = 'inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 transition hover:border-white/30 hover:bg-white/15';
  const fieldClass = 'w-full rounded-xl border border-white/15 bg-[#161214]/90 px-3 py-2 text-xs text-stone-100 placeholder:text-stone-400 focus:border-orange-400 focus:outline-none';
  const pickingBlock = pickingForBlockId ? flow.blocks.find((b) => b.id === pickingForBlockId) ?? null : null;
  const pickingScreen = project.screens.find((s) => s.id === pickingScreenId) ?? project.screens[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Logic flow"
      tabIndex={-1}
      ref={(el) => {
        if (el && !el.contains(document.activeElement)) el.focus();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          if (pickingForBlockId) {
            setPickingForBlockId(null);
            setPickHint(null);
          } else if (testingPhone) {
            stopTest();
          } else if (link) {
            setLink(null);
            setCursor(null);
          } else if (selectedBlockId || selectedWire) {
            setSelectedBlockId(null);
            setSelectedWire(null);
          } else {
            onClose();
          }
          return;
        }
        const tag = (e.target as HTMLElement)?.tagName;
        if ((e.key === 'Delete' || e.key === 'Backspace') && tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
          if (selectedWire) {
            setFlow((f) => ({ ...f, wires: f.wires.filter((w) => !(w.from === selectedWire.from && w.port === selectedWire.port)) }));
            setSelectedWire(null);
          } else if (selectedBlockId) {
            remove(selectedBlockId);
          }
        }
      }}
      className="flow-builder fixed inset-0 z-[105] flex flex-col gap-3 overflow-hidden bg-[#141012]/72 p-3 text-stone-100 backdrop-blur-[3px]"
    >
      {/* Top Bar */}
      <header className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-[#1c1719]/85 px-4 py-2.5 shadow-lg">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-white/55">Logic Flow</span>
          <span className="text-white/35">/</span>
          <strong className="font-semibold text-white">{project.name}</strong>
          <span className="text-white/35">/</span>
          {renamingFlow ? (
            <form
              className="flex items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                commitRenameFlow();
              }}
            >
              <input
                aria-label="Flow name"
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onBlur={commitRenameFlow}
                className="w-36 rounded-lg border border-orange-400/60 bg-[#161214] px-2 py-1 text-xs text-white focus:outline-none"
              />
              <button type="submit" aria-label="Save flow name" className="rounded p-1 text-emerald-300 hover:bg-white/10">
                <Check size={13} />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-1">
              <select
                aria-label="Select automation flow"
                value={collection.activeId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const target = collection.flows.find((f) => f.id === nextId);
                  setCollection((prev) => ({ ...prev, activeId: nextId }));
                  setSelectedBlockId(target?.flow.blocks[0]?.id ?? null);
                  setSelectedWire(null);
                  setLit([]);
                  setLog([]);
                }}
                className="rounded-lg border border-white/15 bg-[#161214]/90 px-2.5 py-1 text-xs font-medium text-white focus:border-orange-400 focus:outline-none"
              >
                {collection.flows.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Rename flow"
                title="Rename flow"
                className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                onClick={() => {
                  setRenameDraft(activeNamedFlow?.name ?? 'Flow');
                  setRenamingFlow(true);
                }}
              >
                <Pencil size={12} />
              </button>
              {collection.flows.length > 1 && (
                <button
                  type="button"
                  aria-label="Delete flow"
                  title="Delete flow"
                  className="rounded-lg p-1.5 text-rose-300/75 hover:bg-rose-500/15 hover:text-rose-200"
                  onClick={deleteActiveFlow}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          )}
          {creatingFlow ? (
            <form
              className="flex items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                createNamedFlow();
              }}
            >
              <input
                aria-label="New flow name"
                autoFocus
                placeholder="e.g. Login Flow"
                value={newFlowName}
                onChange={(e) => setNewFlowName(e.target.value)}
                className="w-36 rounded-lg border border-orange-400/60 bg-[#161214] px-2 py-1 text-xs text-white placeholder:text-white/40 focus:outline-none"
              />
              <button type="submit" className="rounded-full bg-orange-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-orange-500">
                Create
              </button>
              <button type="button" onClick={() => { setCreatingFlow(false); setNewFlowName(''); }} className="rounded p-1 text-white/60 hover:text-white">
                <X size={12} />
              </button>
            </form>
          ) : (
            <button type="button" className={pill} onClick={() => setCreatingFlow(true)}>
              <Plus size={13} /> New Flow
            </button>
          )}
        </div>
        <span className="flex-1" />
        <button type="button" className={pill} onClick={syncFromApp} title="Pull all existing app actions, navigation & conditions into this flow">
          <RefreshCw size={13} /> Sync from app
        </button>
        <button type="button" className={pill} onClick={autoLayout}>
          <LayoutGrid size={13} /> Auto-layout
        </button>
        <button type="button" className={pill} onClick={() => run()}>
          <Play size={13} /> Test Flow
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-full bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-orange-500"
          onClick={apply}
        >
          <Save size={13} /> Save to app
        </button>
        <button type="button" className={pill} onClick={() => { setFlow(start()); setLog([]); setLit([]); setSelectedBlockId(null); }}>
          <Trash2 size={13} /> Clear
        </button>
        <button type="button" className={pill} onClick={onClose}>
          <X size={13} /> Close
        </button>
      </header>

      {/* 3-Pane Studio */}
      <div className="flex min-h-0 flex-1 gap-3">
        {/* Left Node Palette */}
        <aside className="flex w-64 shrink-0 flex-col gap-3 overflow-hidden rounded-2xl border border-white/15 bg-[#1c1719]/85 p-3 shadow-xl">
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-black/25 p-1 text-[11px] font-medium">
            {(['all', 'trigger', 'logic', 'action'] as Category[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg py-1.5 capitalize transition ${category === cat ? 'bg-white/15 text-white shadow-sm' : 'text-white/55 hover:text-white/85'}`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-2 overflow-y-auto pr-0.5">
            {(Object.keys(KINDS) as Kind[])
              .filter((k) => category === 'all' || KINDS[k].category === category)
              .map((k) => {
                const def = KINDS[k];
                const Icon = def.icon;
                return (
                  <button
                    key={k}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/dhoop-flow-kind', k);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => add(k)}
                    className="group relative flex cursor-grab flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] p-3 text-center transition hover:border-white/25 hover:bg-white/[0.1] active:cursor-grabbing"
                  >
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-white/10 p-0.5 text-white/60 opacity-0 transition group-hover:opacity-100">
                      <Plus size={11} />
                    </span>
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${def.accent}`}>
                      <Icon size={17} />
                    </span>
                    <span className="text-[11px] font-medium leading-tight text-stone-200">{def.name}</span>
                  </button>
                );
              })}
          </div>
          <p className="text-[11px] leading-relaxed text-white/50">
            Drag or click a tile to add it. Drag bottom dots to connect blocks.
          </p>
        </aside>

        {/* Center Flow Canvas */}
        <div
          ref={canvasRef}
          className="relative min-h-0 min-w-0 flex-1 cursor-grab overflow-hidden rounded-2xl border border-white/15 bg-[#191416]/70 active:cursor-grabbing"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(255, 255, 255, 0.18) 1.2px, transparent 1.2px), repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.03) 0px, rgba(255, 255, 255, 0.01) 4px, transparent 10px, rgba(0, 0, 0, 0.04) 16px, rgba(255, 255, 255, 0.02) 18px)',
            backgroundSize: `${22 * zoom}px ${22 * zoom}px, 18px 100%`,
            backgroundPosition: `${pan.x}px ${pan.y}px, 0 0`,
          }}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('application/dhoop-flow-kind')) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
            }
          }}
          onDrop={(e) => {
            const droppedKind = e.dataTransfer.getData('application/dhoop-flow-kind') as Kind;
            if (!droppedKind || !(droppedKind in KINDS)) return;
            e.preventDefault();
            add(droppedKind, toCanvas(e.clientX, e.clientY));
          }}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasLayer === 'true') {
              setSelectedBlockId(null);
              setSelectedWire(null);
              if (link && !link.dragging) {
                setLink(null);
                setCursor(null);
              }
              setPanning({ startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y });
            }
          }}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerLeave={handleCanvasPointerUp}
          onWheel={handleWheel}
        >
          <div
            data-canvas-layer="true"
            className="relative h-full w-full origin-top-left overflow-visible"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          >
            <svg data-canvas-layer="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
              {flow.wires.map((w) => {
                const from = flow.blocks.find((b) => b.id === w.from);
                const to = flow.blocks.find((b) => b.id === w.to);
                if (!from || !to) return null;
                const x1 = portX(from, w.port);
                const y1 = from.y + H;
                const x2 = to.x + W / 2;
                const y2 = to.y;
                const isLit = lit.includes(w.from) && lit.includes(w.to);
                const isSelected = selectedWire?.from === w.from && selectedWire?.port === w.port;
                const d = `M${x1} ${y1} C${x1} ${y1 + 44} ${x2} ${y2 - 44} ${x2} ${y2}`;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                return (
                  <g key={`${w.from}-${w.port}`} className="pointer-events-auto">
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBlockId(null);
                        setSelectedWire({ from: w.from, port: w.port });
                      }}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={isSelected ? '#fb7185' : isLit ? '#d9ff5c' : 'rgba(255,255,255,0.38)'}
                      strokeWidth={isSelected || isLit ? 3 : 2}
                      className="pointer-events-none transition-colors"
                    />
                    <g
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isSelected) {
                          setFlow((f) => ({ ...f, wires: f.wires.filter((x) => !(x.from === w.from && x.port === w.port)) }));
                          setSelectedWire(null);
                        } else {
                          setSelectedBlockId(null);
                          setSelectedWire({ from: w.from, port: w.port });
                        }
                      }}
                    >
                      <circle cx={mx} cy={my} r={9} fill={isSelected ? '#e11d48' : '#262023'} stroke="rgba(255,255,255,0.28)" strokeWidth={1.5} />
                      <text x={mx} y={my + 3.5} textAnchor="middle" fill="#fff" fontSize={11} fontWeight="bold">
                        {isSelected ? '×' : '•'}
                      </text>
                    </g>
                  </g>
                );
              })}
              {link && cursor && (() => {
                const from = flow.blocks.find((b) => b.id === link.from);
                if (!from) return null;
                const x1 = portX(from, link.port);
                const y1 = from.y + H;
                return (
                  <path
                    d={`M${x1} ${y1} C${x1} ${y1 + 44} ${cursor.x} ${cursor.y - 44} ${cursor.x} ${cursor.y}`}
                    fill="none"
                    stroke="#d9ff5c"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                  />
                );
              })()}
            </svg>

            {flow.blocks.map((block) => {
              const def = KINDS[block.kind];
              const Icon = def.icon;
              const isSelected = selectedBlockId === block.id;
              const isActive = activeBlock === block.id;
              return (
                <div
                  key={block.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedBlockId(block.id);
                    setSelectedWire(null);
                  }}
                  onPointerUp={(e) => {
                    if (link?.dragging && block.kind !== 'tap' && link.from !== block.id) {
                      e.stopPropagation();
                      connect(block.id);
                    }
                  }}
                  className={`absolute flex flex-col justify-between rounded-2xl border bg-[#251f22]/95 p-3 shadow-xl shadow-black/35 transition-shadow ${isActive ? 'border-lime-300 ring-2 ring-lime-300/60' : isSelected ? `${def.ring} ring-2 ring-white/20` : 'border-white/15'}`}
                  style={{ left: block.x, top: block.y, width: W, height: H, outline: lit.includes(block.id) && !isActive ? '1.5px solid #d9ff5c' : undefined }}
                >
                  {block.kind !== 'tap' && (
                    <button
                      type="button"
                      aria-label={`Connect into ${def.name}`}
                      onPointerUp={(e) => {
                        if (link) {
                          e.stopPropagation();
                          connect(block.id);
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        connect(block.id);
                      }}
                      className={`absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-[#191416] transition ${link && link.from !== block.id ? 'scale-125 bg-lime-300 ring-2 ring-lime-300/50' : 'bg-white/40 hover:scale-110 hover:bg-white/80'}`}
                    />
                  )}

                  <div
                    className="flex cursor-move touch-none select-none items-center justify-between text-[11px] font-medium text-white/60"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedBlockId(block.id);
                      setSelectedWire(null);
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDrag({ id: block.id, startX: e.clientX, startY: e.clientY, origX: block.x, origY: block.y });
                    }}
                  >
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-white/75">
                      {def.badge}
                      {block.kind === 'tap' && block.b === 'onDoublePress' && ' · 2x'}
                      {block.kind === 'tap' && block.b === 'onLongPress' && ' · Hold'}
                    </span>
                    <button
                      type="button"
                      aria-label={`Delete ${def.name}`}
                      className="rounded p-0.5 text-white/40 hover:bg-white/10 hover:text-white"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => remove(block.id)}
                    >
                      <X size={12} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${def.accent}`}>
                      <Icon size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-white">{def.name}</div>
                      <div className="truncate text-[11px] text-white/55">{describeBlock(block)}</div>
                    </div>
                  </div>

                  {def.outs.map((out, port) => {
                    const leftPct = def.outs.length === 1 ? '50%' : port === 0 ? '32%' : '68%';
                    return (
                      <button
                        key={out}
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setCursor(toCanvas(e.clientX, e.clientY));
                          setLink({ from: block.id, port, dragging: true });
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setCursor(toCanvas(e.clientX, e.clientY));
                          setLink({ from: block.id, port, dragging: false });
                        }}
                        className="absolute -bottom-2.5 flex -translate-x-1/2 flex-col items-center gap-0.5 text-[10px] font-medium text-white/65 hover:text-white"
                        style={{ left: leftPct }}
                      >
                        <span className={`h-4 w-4 rounded-full border-2 border-[#191416] transition ${link?.from === block.id && link.port === port ? 'scale-125 bg-lime-300' : 'bg-violet-400 hover:scale-110'}`} />
                        {def.outs.length > 1 && <span className="rounded bg-[#191416]/90 px-1 text-[9px]">{out}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full border border-white/15 bg-[#251f22]/95 px-2 py-1 text-xs text-stone-100 shadow-lg">
            <button type="button" aria-label="Zoom out" className="rounded px-2 py-0.5 hover:bg-white/10" onClick={() => applyZoom(zoom - 0.15)}>−</button>
            <button type="button" aria-label="Reset view" className="rounded px-2 py-0.5 font-mono text-[11px] hover:bg-white/10" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>{Math.round(zoom * 100)}%</button>
            <button type="button" aria-label="Zoom in" className="rounded px-2 py-0.5 hover:bg-white/10" onClick={() => applyZoom(zoom + 0.15)}>+</button>
          </div>
        </div>

        {/* Right Setup Inspector */}
        <aside className="flex w-72 shrink-0 flex-col gap-4 overflow-y-auto rounded-2xl border border-white/15 bg-[#1c1719]/85 p-4 shadow-xl">
          {selectedBlock ? (() => {
            const def = KINDS[selectedBlock.kind];
            const Icon = def.icon;
            const outWires = flow.wires.filter((w) => w.from === selectedBlock.id);
            return (
              <>
                <div className="flex items-center gap-3 border-b border-white/10 pb-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${def.accent}`}>
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">{def.name}</div>
                    <div className="text-[11px] text-white/55">{def.badge} node</div>
                  </div>
                </div>

                <div className="space-y-3">
                  {def.a && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">{def.a}</span>
                        {isElementPicker && (
                          <button
                            type="button"
                            onClick={() => startPickingFromScreen(selectedBlock.id)}
                            className="inline-flex items-center gap-1 rounded-full border border-orange-400/40 bg-orange-500/15 px-2.5 py-1 text-[11px] font-medium text-orange-200 transition hover:bg-orange-500/25"
                          >
                            <MousePointerClick size={12} /> Pick from screen
                          </button>
                        )}
                      </div>
                      {isElementPicker && (
                        <div className="space-y-1.5">
                          {project.screens.length > 1 && (
                            <select
                              aria-label="Filter by screen"
                              value={screenFilter}
                              onChange={(e) => setScreenFilter(e.target.value)}
                              className={fieldClass}
                            >
                              <option value="all">All screens</option>
                              {screens.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                            </select>
                          )}
                          <div className="relative">
                            <Search size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/40" />
                            <input
                              aria-label="Search elements"
                              placeholder="Search elements..."
                              value={elementQuery}
                              onChange={(e) => setElementQuery(e.target.value)}
                              className={`${fieldClass} pl-7`}
                            />
                          </div>
                        </div>
                      )}
                      {selectedOptions ? (
                        <select
                          aria-label={def.name}
                          value={selectedBlock.a}
                          onChange={(e) => patch(selectedBlock.id, { a: e.target.value })}
                          className={fieldClass}
                        >
                          <option value="">Choose {def.a}</option>
                          {selectedOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      ) : (
                        <input
                          aria-label={def.a}
                          placeholder={`Enter ${def.a.toLowerCase()}...`}
                          value={selectedBlock.a}
                          onChange={(e) => patch(selectedBlock.id, { a: e.target.value })}
                          className={fieldClass}
                        />
                      )}
                    </div>
                  )}

                  {selectedBlock.kind === 'tap' ? (
                    <label className="block space-y-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Tap type</span>
                      <select
                        aria-label="Tap type"
                        value={selectedBlock.b || 'onPress'}
                        onChange={(e) => patch(selectedBlock.id, { b: e.target.value === 'onPress' ? '' : e.target.value })}
                        className={fieldClass}
                      >
                        <option value="onPress">Single tap (1x)</option>
                        <option value="onDoublePress">Double tap (2x · e.g. Like)</option>
                        <option value="onLongPress">Long press (Hold)</option>
                      </select>
                    </label>
                  ) : selectedBlock.kind === 'style' ? (() => {
                    const spec = parseStyleSpec(selectedBlock.b);
                    const sliderRanges: Record<string, { label: string; min: number; max: number; step: number; unit: string; def: string }> = {
                      opacity: { label: 'Opacity', min: 0, max: 1, step: 0.05, unit: '', def: '0.5' },
                      borderRadius: { label: 'Corner radius', min: 0, max: 48, step: 1, unit: 'px', def: '16' },
                      borderWidth: { label: 'Border width', min: 0, max: 8, step: 1, unit: 'px', def: '2' },
                      fontSize: { label: 'Font size', min: 10, max: 48, step: 1, unit: 'px', def: '18' },
                      padding: { label: 'Padding', min: 0, max: 40, step: 2, unit: 'px', def: '12' },
                    };
                    const slider = sliderRanges[spec.prop];
                    const isColor = !slider;
                    return (
                      <div className="space-y-3">
                        <label className="block space-y-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Style property</span>
                          <select
                            aria-label="Style property"
                            value={spec.prop}
                            onChange={(e) => {
                              const nextProp = e.target.value;
                              const nextRange = sliderRanges[nextProp];
                              const nextVal = nextRange ? nextRange.def : (spec.value.startsWith('#') ? spec.value : '#ef4444');
                              patch(selectedBlock.id, { b: `${nextProp}:${nextVal}` });
                            }}
                            className={fieldClass}
                          >
                            <option value="color">Text / Icon color</option>
                            <option value="backgroundColor">Background color</option>
                            <option value="borderColor">Border color</option>
                            <option value="opacity">Opacity</option>
                            <option value="borderRadius">Corner radius</option>
                            <option value="borderWidth">Border width</option>
                            <option value="fontSize">Font size</option>
                            <option value="padding">Padding</option>
                          </select>
                        </label>
                        {isColor ? (
                          <div className="space-y-2">
                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-white/55">Color</span>
                            <CustomColorPicker
                              label={spec.prop === 'backgroundColor' ? 'Background color' : spec.prop === 'borderColor' ? 'Border color' : 'Text / Icon color'}
                              value={spec.value}
                              ariaLabel="Pick color"
                              onChange={(hex) => patch(selectedBlock.id, { b: `${spec.prop}:${hex}` })}
                            />
                          </div>
                        ) : (
                          <label className="block space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">{slider.label}</span>
                              <span className="font-mono text-[11px] text-orange-300">{spec.value}{slider.unit}</span>
                            </div>
                            <input
                              type="range"
                              aria-label={slider.label}
                              min={slider.min}
                              max={slider.max}
                              step={slider.step}
                              value={Number(spec.value) || slider.min}
                              onChange={(e) => patch(selectedBlock.id, { b: `${spec.prop}:${e.target.value}` })}
                              className="w-full cursor-pointer accent-orange-500"
                            />
                          </label>
                        )}
                      </div>
                    );
                  })() : selectedBlock.kind === 'api' ? (
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Test simulation</span>
                      <button
                        type="button"
                        className="w-full rounded-xl border border-white/15 bg-[#161214]/90 px-3 py-2 text-left text-xs text-stone-200 hover:bg-white/10"
                        onClick={() => patch(selectedBlock.id, { b: selectedBlock.b === 'error' ? '' : 'error' })}
                      >
                        Test as: <span className={selectedBlock.b === 'error' ? 'font-semibold text-rose-400' : 'font-semibold text-emerald-400'}>{selectedBlock.b === 'error' ? 'Error' : 'Success'}</span>
                      </button>
                    </div>
                  ) : def.b ? (
                    <label className="block space-y-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">{def.b}</span>
                      <input
                        aria-label={def.b}
                        placeholder={`Enter ${def.b.toLowerCase()}...`}
                        value={selectedBlock.b}
                        onChange={(e) => patch(selectedBlock.id, { b: e.target.value })}
                        className={fieldClass}
                      />
                    </label>
                  ) : null}
                </div>

                {outWires.length > 0 && (
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Connections</span>
                    {outWires.map((w) => {
                      const target = flow.blocks.find((b) => b.id === w.to);
                      return (
                        <div key={`${w.from}-${w.port}`} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs">
                          <span className="truncate text-white/80">
                            {def.outs[w.port]} → {target ? KINDS[target.kind].name : 'Unknown'}
                          </span>
                          <button
                            type="button"
                            className="text-[11px] text-rose-300 hover:text-rose-200"
                            onClick={() => setFlow((f) => ({ ...f, wires: f.wires.filter((x) => !(x.from === w.from && x.port === w.port)) }))}
                          >
                            Unlink
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-auto pt-2">
                  <button
                    type="button"
                    onClick={() => remove(selectedBlock.id)}
                    className="w-full rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
                  >
                    Delete block
                  </button>
                </div>
              </>
            );
          })() : (
            <div className="space-y-2 text-xs text-white/60">
              <div className="text-sm font-semibold text-white">Setup</div>
              <p>Select any block on the canvas to configure its properties and connections.</p>
            </div>
          )}

          {log.length > 0 && (
            <div className="space-y-1.5 border-t border-white/10 pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Run output</span>
              <ol className="max-h-36 list-decimal space-y-1 overflow-y-auto pl-4 text-[11px] text-stone-200" aria-live="polite">
                {log.map((l, i) => <li key={i}>{l}</li>)}
              </ol>
            </div>
          )}
        </aside>
      </div>

      {/* Draggable Floating Phone (Pick from screen OR Live Test Flow) */}
      {(pickingBlock || testingPhone) && (() => {
        const isPick = Boolean(pickingBlock);
        const currentScreenId = isPick ? pickingScreenId : testScreenId;
        const currentScreen = project.screens.find((s) => s.id === currentScreenId) ?? project.screens[0];
        const renderedRoot = currentScreen
          ? isPick
            ? currentScreen.root
            : applyTestVisuals(currentScreen.root, testHidden, testStyles)
          : null;

        const handleTestTap = (event: MouseEvent<HTMLDivElement>, trigger: 'onPress' | 'onDoublePress' = 'onPress') => {
          event.stopPropagation();
          const target = event.target instanceof Element ? event.target : null;
          const hit = target?.closest(`[id^="${EDITOR_ID_PREFIX}"]`);
          if (!hit) return;
          const tappedId = nodeIdFromDomId(hit.id);
          if (!tappedId) return;
          const matchingTap = flow.blocks.find(
            (b) => b.kind === 'tap' && b.a === tappedId && (b.b || 'onPress') === trigger,
          );
          if (matchingTap) run(matchingTap.id);
        };

        return (
          <div className="pointer-events-none fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div
              className="pointer-events-auto flex flex-col items-center gap-2"
              style={{ transform: `translate(${phonePos.x}px, ${phonePos.y}px)` }}
            >
              <div
                className="flex cursor-move touch-none select-none items-center gap-2 rounded-full border border-white/20 bg-[#1c1719]/90 px-3 py-1 text-xs text-white shadow-lg backdrop-blur-md"
                onPointerDown={(e) => {
                  if ((e.target as HTMLElement).closest('button, select')) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setPhoneDrag({ startX: e.clientX, startY: e.clientY, origX: phonePos.x, origY: phonePos.y });
                }}
                onPointerMove={(e) => {
                  if (!phoneDrag) return;
                  setPhonePos({
                    x: phoneDrag.origX + (e.clientX - phoneDrag.startX),
                    y: phoneDrag.origY + (e.clientY - phoneDrag.startY),
                  });
                }}
                onPointerUp={() => setPhoneDrag(null)}
                onPointerCancel={() => setPhoneDrag(null)}
              >
                {isPick ? (
                  <MousePointerClick size={14} className="shrink-0 text-orange-400" />
                ) : (
                  <Play size={13} className="shrink-0 text-lime-300" />
                )}
                <span>
                  {isPick
                    ? (pickHint ?? 'Drag to move • Tap any element')
                    : (activeBlock ? 'Running flow on screen...' : 'Drag to move • Tap wired elements or Replay')}
                </span>
                {!isPick && (
                  <button
                    type="button"
                    onClick={() => run()}
                    className="rounded-full border border-lime-300/40 bg-lime-400/15 px-2 py-0.5 text-[11px] font-medium text-lime-200 hover:bg-lime-400/25"
                  >
                    Replay
                  </button>
                )}
                {project.screens.length > 1 && (
                  <select
                    aria-label="Screen preview"
                    value={currentScreenId}
                    onChange={(e) => (isPick ? setPickingScreenId(e.target.value) : setTestScreenId(e.target.value))}
                    className="rounded-full border border-white/15 bg-black/40 px-2 py-0.5 text-[11px] text-white focus:outline-none"
                  >
                    {project.screens.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                )}
                <button
                  type="button"
                  aria-label="Close phone preview"
                  onClick={() => (isPick ? (setPickingForBlockId(null), setPickHint(null)) : stopTest())}
                  className="rounded-full p-0.5 text-white/70 hover:bg-white/15 hover:text-white"
                >
                  <X size={13} />
                </button>
              </div>

              <div
                className="relative origin-top"
                style={{
                  transform: 'scale(0.72)',
                  marginBottom: `-${Math.round(viewportHeight * 0.28)}px`,
                }}
              >
                <PhoneFrame width={viewportWidth} height={viewportHeight} deviceType={deviceType}>
                  <div
                    className="relative flex flex-1 cursor-pointer flex-col"
                    onClick={isPick ? handleScreenElementClick : (e) => handleTestTap(e, 'onPress')}
                    onDoubleClick={isPick ? undefined : (e) => handleTestTap(e, 'onDoublePress')}
                  >
                    {renderedRoot ? (
                      <NodeRenderer
                        node={renderedRoot}
                        editor={{ selectedId: isPick ? (pickingBlock?.a || null) : testHighlightId }}
                        theme="light"
                        root
                      />
                    ) : (
                      <p>No screens</p>
                    )}
                    {!isPick && testToast && (
                      <div className="pointer-events-none absolute inset-x-4 bottom-6 z-20 rounded-xl bg-stone-900/95 px-3 py-2 text-center text-xs font-medium text-white shadow-lg">
                        {testToast}
                      </div>
                    )}
                  </div>
                </PhoneFrame>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
