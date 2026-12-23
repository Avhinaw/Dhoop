import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type WheelEvent } from 'react';
import type { LogicAction, Node } from '@dhoop/schema';
import { EDITOR_ID_PREFIX, NodeRenderer, nodeIdFromDomId } from '@dhoop/renderer';
import {
  ArrowRightCircle,
  Clock,
  Eye,
  EyeOff,
  GitBranch,
  Globe,
  LayoutGrid,
  MessageSquare,
  MousePointerClick,
  Play,
  Plus,
  Save,
  Search,
  Sliders,
  Trash2,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { PhoneFrame } from '../PhoneFrame';
import { useEditorStore } from './store';
import { useUiStore } from './uiStore';

type Kind = 'tap' | 'if' | 'api' | 'show' | 'hide' | 'go' | 'set' | 'toast' | 'wait';
type Category = 'all' | 'trigger' | 'logic' | 'action';
type Block = { id: string; kind: Kind; x: number; y: number; a: string; b: string };
type Wire = { from: string; port: number; to: string };
type Flow = { blocks: Block[]; wires: Wire[] };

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

function importFromProject(project: ReturnType<typeof useEditorStore.getState>['project']): Flow {
  const blocks: Block[] = [];
  const wires: Wire[] = [];
  let col = 0;
  for (const screen of project.screens) {
    for (const node of walk(screen.root)) {
      if ((node.type === 'Button' || node.type === 'Pressable') && node.actions && node.actions.length > 0) {
        const tapId = uid();
        const x = 64 + col * 304;
        blocks.push({ id: tapId, kind: 'tap', x, y: 48, a: node.id, b: '' });
        let prevId = tapId;
        node.actions.forEach((act, idx) => {
          const y = 48 + (idx + 1) * 160;
          const bId = uid();
          if (act.type === 'navigate') blocks.push({ id: bId, kind: 'go', x, y, a: act.screenId ?? '', b: '' });
          else if (act.type === 'showMessage') blocks.push({ id: bId, kind: 'toast', x, y, a: act.message ?? '', b: '' });
          else if (act.type === 'setVariable') blocks.push({ id: bId, kind: 'set', x, y, a: act.variableId ?? '', b: String(act.value ?? '') });
          else if (act.type === 'wait') blocks.push({ id: bId, kind: 'wait', x, y, a: String((act.delayMs ?? 1000) / 1000), b: '' });
          else if (act.type === 'setVisibility') blocks.push({ id: bId, kind: act.visible === false ? 'hide' : 'show', x, y, a: act.targetNodeId ?? '', b: '' });
          else if (act.type === 'apiRequest') blocks.push({ id: bId, kind: 'api', x, y, a: act.requestId ?? '', b: '' });
          else return;
          wires.push({ from: prevId, port: 0, to: bId });
          prevId = bId;
        });
        col += 1;
      }
    }
  }
  return blocks.length > 0 ? { blocks, wires } : start();
}

export function FlowBuilder({ onClose }: { onClose: () => void }) {
  const project = useEditorStore((s) => s.project);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const deviceType = useUiStore((s) => s.deviceType);
  const viewportWidth = useUiStore((s) => s.viewportWidth);
  const viewportHeight = useUiStore((s) => s.viewportHeight);
  const storageKey = `dhoop-flow:${project.name}`;
  const [flow, setFlow] = useState<Flow>(() => {
    try {
      if (project.flow) return project.flow as Flow;
      const saved = localStorage.getItem(storageKey);
      return saved ? (JSON.parse(saved) as Flow) : importFromProject(project);
    } catch {
      return start();
    }
  });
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
  const canvasRef = useRef<HTMLDivElement>(null);
  const runTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (runTimerRef.current !== null) window.clearTimeout(runTimerRef.current);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(flow));
    } catch {
      /* storage unavailable */
    }
  }, [flow, storageKey]);

  const elements = project.screens.flatMap((s) =>
    walk(s.root).slice(1).map((n) => ({
      value: n.id,
      screenId: s.id,
      type: n.type,
      label: `${s.name}: [${n.type}] ${String(n.props.title ?? n.props.text ?? n.id)}`,
      shortLabel: `[${n.type}] ${String(n.props.title ?? n.props.text ?? n.id)}`,
    })),
  );
  const tappableElements = elements.filter((e) => e.type === 'Button' || e.type === 'Pressable');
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
    if (block.kind === 'tap' && picked.type !== 'Button' && picked.type !== 'Pressable') {
      setPickHint(`Selected [${picked.type}] — click a Button or Pressable on the screen.`);
      return;
    }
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
    const next = (id: string, port = 0) => flow.blocks.find((b) => b.id === flow.wires.find((w) => w.from === id && w.port === port)?.to);
    const notes: string[] = [];

    const compileLinear = (startBlock: Block | undefined, seen: Set<string>): LogicAction[] => {
      const result: LogicAction[] = [];
      for (let b = startBlock; b && !seen.has(b.id); b = next(b.id)) {
        seen.add(b.id);
        const base = { id: `flow-${b.id}`, trigger: 'onPress' as const };
        if (b.kind === 'go' && b.a) {
          result.push({ ...base, type: 'navigate', screenId: b.a });
        } else if (b.kind === 'toast') {
          result.push({ ...base, type: 'showMessage', message: b.a || 'Done' });
        } else if (b.kind === 'set' && b.a) {
          result.push({ ...base, type: 'setVariable', variableId: b.a, value: b.b });
        } else if (b.kind === 'wait') {
          const seconds = Math.max(0, Number(b.a) || 1);
          result.push({ ...base, type: 'wait', delayMs: Math.round(seconds * 1000) });
        } else if ((b.kind === 'show' || b.kind === 'hide') && b.a) {
          result.push({ ...base, type: 'setVisibility', targetNodeId: b.a, visible: b.kind === 'show' });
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
          const yesActions = compileLinear(next(b.id, 0), new Set(seen));
          result.push(...yesActions);
          break;
        } else {
          notes.push(`Skipped incomplete "${KINDS[b.kind].name}" block.`);
          break;
        }
      }
      return result;
    };

    flow.blocks.filter((b) => b.kind === 'tap').forEach((tap) => {
      const node = nodes.find((n) => n.id === tap.a);
      if (!node || (node.type !== 'Button' && node.type !== 'Pressable')) {
        return void notes.push('Not saved: "When tapped" needs a Button or Pressable.');
      }
      const seen = new Set<string>();
      const actions = compileLinear(next(tap.id), seen);
      if (node.props.navigateTo) notes.push('This element also has its own "navigate to" setting. Clear it to avoid a double jump.');
      const result = updateLogic(node.id, actions, node.conditionalBehaviors ?? []);
      notes.push(result.ok ? `Saved ${actions.length} action(s) to ${node.type}.` : result.error);
    });
    const saved = updateProjectFoundation({ flow });
    setLog(saved.ok ? notes : [...notes, saved.error]);
  };

  const patch = (id: string, change: Partial<Block>) =>
    setFlow((f) => ({ ...f, blocks: f.blocks.map((b) => (b.id === id ? { ...b, ...change } : b)) }));

  const add = (kind: Kind) => {
    const newId = uid();
    setFlow((f) => {
      const selected = f.blocks.find((b) => b.id === selectedBlockId);
      const x = selected ? selected.x : snap(192 + (f.blocks.length % 3) * 288);
      const y = selected ? selected.y + 160 : snap(48 + Math.floor(f.blocks.length / 3) * 160);
      const nextWires =
        selected && kind !== 'tap' && !f.wires.some((w) => w.from === selected.id && w.port === 0)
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

  const run = () => {
    if (runTimerRef.current !== null) {
      window.clearTimeout(runTimerRef.current);
      runTimerRef.current = null;
    }
    const vars: Record<string, string> = {};
    const steps: Array<{ id: string; line: string; delay: number }> = [];
    const seen: string[] = [];
    const visit = (id: string) => {
      const block = flow.blocks.find((b) => b.id === id);
      if (!block) return;
      if (seen.includes(id)) {
        steps.push({ id, line: 'Stopped: the flow loops back on itself.', delay: 250 });
        return;
      }
      seen.push(id);
      const { kind, a, b } = block;
      const target = [...elements, ...screens, ...requests, ...variables].find((o) => o.value === a)?.label ?? (a || '(not set)');
      let port = 0;
      if (kind === 'if') port = (vars[a] ?? '') === b ? 0 : 1;
      if (kind === 'api') port = b === 'error' ? 1 : 0;
      if (kind === 'set') vars[a] = b;
      const line = `${KINDS[kind].name}: ${target}${kind === 'set' ? ` = ${b || '""'}` : ''}${kind === 'if' || kind === 'api' ? ` → ${KINDS[kind].outs[port]}` : ''}`;
      const delay = kind === 'wait' ? Math.min(1200, Math.max(250, (Number(a) || 1) * 400)) : 320;
      steps.push({ id, line, delay });
      const next = flow.wires.find((w) => w.from === id && w.port === port);
      if (next) visit(next.to);
    };
    flow.blocks.filter((b) => b.kind === 'tap').forEach((b) => visit(b.id));
    if (steps.length === 0) {
      setLog(['Add a "When tapped" block to test run.']);
      setLit([]);
      setActiveBlock(null);
      return;
    }
    setLog([]);
    setLit([]);
    const advance = (idx: number) => {
      const step = steps[idx];
      if (!step) {
        setActiveBlock(null);
        return;
      }
      setActiveBlock(step.id);
      setLit((prev) => (prev.includes(step.id) ? prev : [...prev, step.id]));
      setLog((prev) => [...prev, step.line]);
      runTimerRef.current = window.setTimeout(() => advance(idx + 1), step.delay);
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
    if (block.kind === 'api') return lookup ? `${lookup} (${block.b === 'error' ? 'Error' : 'Success'})` : 'Select API request';
    if (block.kind === 'set') return lookup || block.a ? `${lookup ?? block.a} = ${block.b || '""'}` : 'Set variable';
    if (block.kind === 'if') return lookup || block.a ? `If ${lookup ?? block.a} == ${block.b || '""'}` : 'Configure condition';
    if (block.kind === 'wait') return `Wait ${block.a || '1'}s`;
    if (block.kind === 'toast') return block.a || 'Enter message';
    return lookup || `Choose ${def.a ?? 'target'}`;
  };

  const selectedBlock = flow.blocks.find((b) => b.id === selectedBlockId) ?? null;
  const isElementPicker = selectedBlock ? KINDS[selectedBlock.kind].a === 'element' : false;
  const selectedOptions = selectedBlock
    ? selectedBlock.kind === 'tap' || KINDS[selectedBlock.kind].a === 'element'
      ? (selectedBlock.kind === 'tap' ? tappableElements : elements)
          .filter((el) => screenFilter === 'all' || el.screenId === screenFilter)
          .filter((el) => !elementQuery.trim() || el.label.toLowerCase().includes(elementQuery.trim().toLowerCase()))
          .map((el) => ({ value: el.value, label: screenFilter === 'all' ? el.label : el.shortLabel }))
      : KINDS[selectedBlock.kind].a === 'screen'
        ? screens
        : KINDS[selectedBlock.kind].a === 'request'
          ? requests
          : (selectedBlock.kind === 'set' || selectedBlock.kind === 'if') && variables.length > 0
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
        </div>
        <span className="flex-1" />
        <button type="button" className={pill} onClick={autoLayout}>
          <LayoutGrid size={13} /> Auto-layout
        </button>
        <button type="button" className={pill} onClick={run}>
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
                    onClick={() => add(k)}
                    className="group relative flex flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] p-3 text-center transition hover:border-white/25 hover:bg-white/[0.1]"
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
            Click a tile to add it. Drag bottom dots to connect blocks.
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

                  {selectedBlock.kind === 'api' ? (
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

      {/* Draggable Floating Phone Picker directly above Logic Flow (no background dimming) */}
      {pickingBlock && (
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
              <MousePointerClick size={14} className="shrink-0 text-orange-400" />
              <span>{pickHint ?? (pickingBlock.kind === 'tap' ? 'Drag to move • Tap a Button or Pressable' : 'Drag to move • Tap any element')}</span>
              {project.screens.length > 1 && (
                <select
                  aria-label="Screen to pick from"
                  value={pickingScreenId}
                  onChange={(e) => setPickingScreenId(e.target.value)}
                  className="rounded-full border border-white/15 bg-black/40 px-2 py-0.5 text-[11px] text-white focus:outline-none"
                >
                  {project.screens.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              )}
              <button
                type="button"
                aria-label="Close screen picker"
                onClick={() => { setPickingForBlockId(null); setPickHint(null); }}
                className="rounded-full p-0.5 text-white/70 hover:bg-white/15 hover:text-white"
              >
                <X size={13} />
              </button>
            </div>

            <div
              className="origin-top"
              style={{
                transform: 'scale(0.72)',
                marginBottom: `-${Math.round(viewportHeight * 0.28)}px`,
              }}
            >
              <PhoneFrame width={viewportWidth} height={viewportHeight} deviceType={deviceType}>
                <div className="flex flex-1 cursor-pointer flex-col" onClick={handleScreenElementClick}>
                  {pickingScreen ? (
                    <NodeRenderer
                      node={pickingScreen.root}
                      editor={{ selectedId: pickingBlock.a || null }}
                      theme="light"
                      root
                    />
                  ) : (
                    <p>No screens</p>
                  )}
                </div>
              </PhoneFrame>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
