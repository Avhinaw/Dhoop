import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type WheelEvent } from 'react';
import { styleFields, type LogicAction, type Node, type StyleField } from '@dhoop/schema';
import { EDITOR_ID_PREFIX, NodeRenderer, nodeIdFromDomId } from '@dhoop/renderer';
import {
  ArrowLeftCircle,
  ArrowRightCircle,
  Bell,
  Check,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileInput,
  GitBranch,
  Globe,
  LayoutGrid,
  ListChecks,
  LoaderCircle,
  MessageSquare,
  Minus,
  MousePointerClick,
  Palette,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Rocket,
  Save,
  Search,
  Send,
  Shield,
  Sliders,
  Sparkles,
  Timer,
  ToggleLeft,
  Trash2,
  Wand2,
  Wifi,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { PhoneFrame } from '../PhoneFrame';
import { useLocomotiveScroll } from '../ui/useLocomotiveScroll';
import { generateAiFlow } from './aiApi';
import { hasSavedSession } from './cloudApi';
import { ContextualInspector } from './ContextualInspector';
import { FieldInput } from './FieldInput';
import { useEditorStore } from './store';
import { useUiStore } from './uiStore';

type TriggerKind =
  | 'tap'
  | 'load'
  | 'change'
  | 'submit'
  | 'appLaunch'
  | 'itemSelect'
  | 'apiResponse'
  | 'timer'
  | 'notification'
  | 'varChange'
  | 'navigateEvent'
  | 'visibilityEvent'
  | 'permission'
  | 'network';
type Kind =
  | TriggerKind
  | 'if'
  | 'elseIf'
  | 'switchCase'
  | 'andGate'
  | 'orGate'
  | 'notGate'
  | 'api'
  | 'show'
  | 'hide'
  | 'style'
  | 'go'
  | 'back'
  | 'openUrl'
  | 'createVar'
  | 'set'
  | 'getVar'
  | 'updateVar'
  | 'deleteVar'
  | 'toggle'
  | 'inc'
  | 'dec'
  | 'arrayPush'
  | 'arrayRemove'
  | 'objGet'
  | 'objSet'
  | 'dataOp'
  | 'loop'
  | 'toast'
  | 'wait';

const TRIGGER_TO_SCHEMA: Record<TriggerKind, LogicAction['trigger']> = {
  tap: 'onPress',
  load: 'onLoad',
  change: 'onChange',
  submit: 'onSubmit',
  appLaunch: 'onAppLaunch',
  itemSelect: 'onItemSelect',
  apiResponse: 'onApiResponse',
  timer: 'onTimer',
  notification: 'onNotification',
  varChange: 'onVariableChange',
  navigateEvent: 'onNavigate',
  visibilityEvent: 'onVisibilityChange',
  permission: 'onPermissionChange',
  network: 'onNetworkChange',
};
const isTriggerKind = (k: Kind): k is TriggerKind => k in TRIGGER_TO_SCHEMA;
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
  load: {
    name: 'When screen loads',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'screen',
    icon: Sparkles,
    accent: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    ring: 'border-amber-400/60',
  },
  change: {
    name: 'When input changes',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'element',
    icon: FileInput,
    accent: 'bg-yellow-500/20 text-yellow-300 border-yellow-400/30',
    ring: 'border-yellow-400/60',
  },
  submit: {
    name: 'When submitted',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'element',
    icon: Send,
    accent: 'bg-lime-500/20 text-lime-300 border-lime-400/30',
    ring: 'border-lime-400/60',
  },
  appLaunch: {
    name: 'On app launch',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    icon: Rocket,
    accent: 'bg-orange-500/20 text-orange-300 border-orange-400/30',
    ring: 'border-orange-400/60',
  },
  itemSelect: {
    name: 'On item selection',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'element',
    icon: ListChecks,
    accent: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    ring: 'border-amber-400/60',
  },
  apiResponse: {
    name: 'On API response',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'request',
    icon: Globe,
    accent: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
    ring: 'border-sky-400/60',
  },
  timer: {
    name: 'On timer',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'Seconds',
    icon: Timer,
    accent: 'bg-teal-500/20 text-teal-300 border-teal-400/30',
    ring: 'border-teal-400/60',
  },
  notification: {
    name: 'On notification',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    icon: Bell,
    accent: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
    ring: 'border-rose-400/60',
  },
  varChange: {
    name: 'On variable change',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'Variable',
    icon: Sliders,
    accent: 'bg-pink-500/20 text-pink-300 border-pink-400/30',
    ring: 'border-pink-400/60',
  },
  navigateEvent: {
    name: 'On page navigation',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'screen',
    icon: ArrowRightCircle,
    accent: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
    ring: 'border-indigo-400/60',
  },
  visibilityEvent: {
    name: 'On visibility change',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'element',
    icon: Eye,
    accent: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
    ring: 'border-emerald-400/60',
  },
  permission: {
    name: 'On permission change',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    a: 'Permission',
    icon: Shield,
    accent: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
    ring: 'border-violet-400/60',
  },
  network: {
    name: 'On network change',
    badge: 'Trigger',
    category: 'trigger',
    outs: ['Then'],
    icon: Wifi,
    accent: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30',
    ring: 'border-cyan-400/60',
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
  elseIf: {
    name: 'Else If',
    badge: 'Logic',
    category: 'logic',
    outs: ['Yes', 'No'],
    a: 'Variable',
    b: 'Equals',
    icon: GitBranch,
    accent: 'bg-purple-500/20 text-purple-300 border-purple-400/30',
    ring: 'border-purple-400/60',
  },
  switchCase: {
    name: 'Switch',
    badge: 'Logic',
    category: 'logic',
    outs: ['Case 1', 'Case 2', 'Default'],
    a: 'Variable',
    b: 'Cases (a,b)',
    icon: GitBranch,
    accent: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
    ring: 'border-indigo-400/60',
  },
  andGate: {
    name: 'AND Gate',
    badge: 'Logic',
    category: 'logic',
    outs: ['Yes', 'No'],
    a: 'Condition A (var=val)',
    b: 'Condition B (var=val)',
    icon: GitBranch,
    accent: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
    ring: 'border-sky-400/60',
  },
  orGate: {
    name: 'OR Gate',
    badge: 'Logic',
    category: 'logic',
    outs: ['Yes', 'No'],
    a: 'Condition A (var=val)',
    b: 'Condition B (var=val)',
    icon: GitBranch,
    accent: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30',
    ring: 'border-cyan-400/60',
  },
  notGate: {
    name: 'NOT Gate',
    badge: 'Logic',
    category: 'logic',
    outs: ['Yes', 'No'],
    a: 'Variable',
    icon: GitBranch,
    accent: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
    ring: 'border-rose-400/60',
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
  createVar: {
    name: 'Create variable',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Name',
    b: 'Initial value',
    icon: Plus,
    accent: 'bg-pink-500/20 text-pink-300 border-pink-400/30',
    ring: 'border-pink-400/60',
  },
  getVar: {
    name: 'Get variable',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    b: 'Store as',
    icon: Search,
    accent: 'bg-pink-500/20 text-pink-300 border-pink-400/30',
    ring: 'border-pink-400/60',
  },
  updateVar: {
    name: 'Update variable',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    b: 'New value',
    icon: Pencil,
    accent: 'bg-pink-500/20 text-pink-300 border-pink-400/30',
    ring: 'border-pink-400/60',
  },
  deleteVar: {
    name: 'Delete variable',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    icon: Trash2,
    accent: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
    ring: 'border-rose-400/60',
  },
  arrayPush: {
    name: 'Append to array',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    b: 'Item value',
    icon: ListChecks,
    accent: 'bg-teal-500/20 text-teal-300 border-teal-400/30',
    ring: 'border-teal-400/60',
  },
  arrayRemove: {
    name: 'Remove from array',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    b: 'Item / Index',
    icon: Minus,
    accent: 'bg-teal-500/20 text-teal-300 border-teal-400/30',
    ring: 'border-teal-400/60',
  },
  objGet: {
    name: 'Get object prop',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    b: 'prop:targetVar',
    icon: Search,
    accent: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    ring: 'border-amber-400/60',
  },
  objSet: {
    name: 'Set object prop',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    b: 'prop:value',
    icon: Sliders,
    accent: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    ring: 'border-amber-400/60',
  },
  dataOp: {
    name: 'Operation',
    badge: 'Logic',
    category: 'logic',
    outs: ['Then'],
    a: 'Variable',
    b: 'Operation',
    icon: Sparkles,
    accent: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
    ring: 'border-indigo-400/60',
  },
  loop: {
    name: 'Loop',
    badge: 'Logic',
    category: 'logic',
    outs: ['Body', 'Done'],
    a: 'Variable',
    b: 'Loop config',
    icon: Repeat,
    accent: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
    ring: 'border-emerald-400/60',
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
  back: {
    name: 'Go back',
    badge: 'Action',
    category: 'action',
    outs: ['Then'],
    icon: ArrowLeftCircle,
    accent: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
    ring: 'border-indigo-400/60',
  },
  openUrl: {
    name: 'Open URL',
    badge: 'Action',
    category: 'action',
    outs: ['Then'],
    a: 'URL',
    icon: ExternalLink,
    accent: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
    ring: 'border-sky-400/60',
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
  if (raw.startsWith('{')) {
    try {
      const obj = JSON.parse(raw) as Record<string, unknown>;
      const firstKey = Object.keys(obj)[0] ?? 'color';
      return { prop: firstKey, value: String(obj[firstKey] ?? '#ef4444') };
    } catch {
      /* fallback */
    }
  }
  const idx = raw.indexOf(':');
  if (idx === -1) return { prop: 'color', value: raw || '#ef4444' };
  return { prop: raw.slice(0, idx) || 'color', value: raw.slice(idx + 1) || '#ef4444' };
};

const parseStylePatch = (raw: string): Record<string, unknown> => {
  if (!raw) return {};
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  const spec = parseStyleSpec(raw);
  const field = styleFields.find((f) => f.key === spec.prop);
  return { [spec.prop]: field?.kind === 'number' ? (spec.value === '' ? undefined : Number(spec.value) || 0) : spec.value };
};

const serializeStylePatch = (patchObj: Record<string, unknown>): string => {
  const entries = Object.entries(patchObj).filter(([, v]) => v !== undefined && v !== '');
  if (entries.length === 0) return '';
  if (entries.length === 1) return `${entries[0]![0]}:${String(entries[0]![1])}`;
  return JSON.stringify(Object.fromEntries(entries));
};

type IfOperator = 'equals' | 'notEquals' | 'greaterThan' | 'lessThan' | 'contains' | 'startsWith' | 'endsWith' | 'isEmpty' | 'isNull';
const IF_OPS: readonly IfOperator[] = ['equals', 'notEquals', 'greaterThan', 'lessThan', 'contains', 'startsWith', 'endsWith', 'isEmpty', 'isNull'];
const parseIfSpec = (raw: string): { op: IfOperator; value: string } => {
  const idx = raw.indexOf(':');
  if (idx !== -1) {
    const maybeOp = raw.slice(0, idx) as IfOperator;
    if (IF_OPS.includes(maybeOp)) return { op: maybeOp, value: raw.slice(idx + 1) };
  }
  return { op: 'equals', value: raw };
};
const evalIfCondition = (actual: string | undefined, op: IfOperator, expected: string): boolean => {
  const str = actual ?? '';
  if (op === 'equals') return str === expected;
  if (op === 'notEquals') return str !== expected;
  if (op === 'contains') return str.toLowerCase().includes(expected.toLowerCase());
  if (op === 'startsWith') return str.toLowerCase().startsWith(expected.toLowerCase());
  if (op === 'endsWith') return str.toLowerCase().endsWith(expected.toLowerCase());
  if (op === 'isEmpty') return str.trim() === '';
  if (op === 'isNull') return actual === undefined || str === '' || str.toLowerCase() === 'null';
  if (op === 'greaterThan') return Number(str) > Number(expected);
  if (op === 'lessThan') return Number(str) < Number(expected);
  return false;
};
const evalPair = (expr: string, vars: Record<string, string>): boolean => {
  const idx = expr.indexOf('=');
  if (idx === -1) return Boolean(vars[expr.trim()] && vars[expr.trim()] !== 'false' && vars[expr.trim()] !== '0');
  const k = expr.slice(0, idx).trim();
  const v = expr.slice(idx + 1).trim();
  return (vars[k] ?? '') === v;
};

type DataOpCategory = 'String' | 'Number' | 'Array' | 'Object' | 'Date';
type DataOpSpec = { cat: DataOpCategory; op: string; arg: string; target: string };

const DATA_OP_CATALOG: Record<DataOpCategory, readonly { id: string; label: string; argHint?: string }[]> = {
  String: [
    { id: 'concat', label: 'Concatenate', argHint: 'Text to append' },
    { id: 'split', label: 'Split', argHint: 'Separator (e.g. ,)' },
    { id: 'replace', label: 'Replace', argHint: 'old->new' },
    { id: 'trim', label: 'Trim' },
    { id: 'upper', label: 'Convert to uppercase' },
    { id: 'lower', label: 'Convert to lowercase' },
    { id: 'indexOf', label: 'Find substring', argHint: 'Substring to find' },
  ],
  Number: [
    { id: 'add', label: 'Add', argHint: 'Number to add' },
    { id: 'subtract', label: 'Subtract', argHint: 'Number to subtract' },
    { id: 'multiply', label: 'Multiply', argHint: 'Multiplier' },
    { id: 'divide', label: 'Divide', argHint: 'Divisor' },
    { id: 'modulo', label: 'Modulo', argHint: 'Divisor' },
    { id: 'round', label: 'Round', argHint: 'Decimals (default 0)' },
    { id: 'min', label: 'Min', argHint: 'Compare number' },
    { id: 'max', label: 'Max', argHint: 'Compare number' },
    { id: 'percent', label: 'Percentage', argHint: 'Total (or %)' },
  ],
  Array: [
    { id: 'map', label: 'Map', argHint: 'Property or prefix' },
    { id: 'filter', label: 'Filter', argHint: 'Match text' },
    { id: 'find', label: 'Find', argHint: 'Match text' },
    { id: 'sort', label: 'Sort', argHint: 'asc or desc' },
    { id: 'reduce', label: 'Reduce (Sum/Join)', argHint: 'sum or join' },
    { id: 'length', label: 'Length' },
    { id: 'includes', label: 'Includes', argHint: 'Value to check' },
    { id: 'reverse', label: 'Reverse' },
    { id: 'unique', label: 'Unique' },
  ],
  Object: [
    { id: 'merge', label: 'Merge objects', argHint: 'JSON object' },
    { id: 'getKey', label: 'Get key', argHint: 'Key name' },
    { id: 'setKey', label: 'Set key', argHint: 'key:value' },
    { id: 'removeKey', label: 'Remove key', argHint: 'Key name' },
    { id: 'getKeys', label: 'Get keys' },
    { id: 'toJson', label: 'Convert to JSON' },
  ],
  Date: [
    { id: 'now', label: 'Get current date' },
    { id: 'addDays', label: 'Add days', argHint: 'Days (e.g. 7)' },
    { id: 'subDays', label: 'Subtract days', argHint: 'Days (e.g. 7)' },
    { id: 'compareDates', label: 'Compare dates', argHint: 'Other ISO date' },
    { id: 'formatDate', label: 'Format date', argHint: 'short, iso, or time' },
    { id: 'diffDays', label: 'Calculate date difference', argHint: 'Other ISO date' },
  ],
};

const parseDataOpSpec = (raw: string): DataOpSpec => {
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as Partial<DataOpSpec>;
      const cat = parsed.cat && parsed.cat in DATA_OP_CATALOG ? parsed.cat : 'String';
      return {
        cat,
        op: parsed.op || DATA_OP_CATALOG[cat][0]!.id,
        arg: parsed.arg ?? '',
        target: parsed.target ?? '',
      };
    } catch {
      /* fallback */
    }
  }
  return { cat: 'String', op: 'concat', arg: '', target: '' };
};

const evaluateDataOp = (spec: DataOpSpec, rawInput: string): string => {
  const { cat, op, arg } = spec;
  if (cat === 'String') {
    if (op === 'concat') return `${rawInput}${arg}`;
    if (op === 'split') return JSON.stringify(rawInput.split(arg || ','));
    if (op === 'replace') {
      const [from, to = ''] = arg.split('->');
      return from ? rawInput.split(from).join(to) : rawInput;
    }
    if (op === 'trim') return rawInput.trim();
    if (op === 'upper') return rawInput.toUpperCase();
    if (op === 'lower') return rawInput.toLowerCase();
    if (op === 'indexOf') return String(rawInput.indexOf(arg));
  }
  if (cat === 'Number') {
    const n = Number(rawInput) || 0;
    const m = Number(arg) || 0;
    if (op === 'add') return String(n + m);
    if (op === 'subtract') return String(n - m);
    if (op === 'multiply') return String(n * m);
    if (op === 'divide') return m === 0 ? '0' : String(n / m);
    if (op === 'modulo') return m === 0 ? '0' : String(n % m);
    if (op === 'round') {
      const d = Math.max(0, Math.min(6, Math.round(m)));
      return n.toFixed(d);
    }
    if (op === 'min') return String(Math.min(n, m));
    if (op === 'max') return String(Math.max(n, m));
    if (op === 'percent') return m === 0 ? '0' : String((n / m) * 100);
  }
  if (cat === 'Array') {
    let arr: unknown[] = [];
    try {
      const parsed = JSON.parse(rawInput || '[]');
      if (Array.isArray(parsed)) arr = parsed;
    } catch {
      arr = rawInput ? rawInput.split(',').map((s) => s.trim()) : [];
    }
    if (op === 'length') return String(arr.length);
    if (op === 'includes') return String(arr.some((x) => String(x) === arg));
    if (op === 'reverse') return JSON.stringify([...arr].reverse());
    if (op === 'unique') return JSON.stringify([...new Set(arr.map((x) => JSON.stringify(x)))].map((x) => JSON.parse(x)));
    if (op === 'sort') return JSON.stringify([...arr].sort((a, b) => (arg === 'desc' ? String(b).localeCompare(String(a)) : String(a).localeCompare(String(b)))));
    if (op === 'filter') return JSON.stringify(arr.filter((x) => String(x).toLowerCase().includes(arg.toLowerCase())));
    if (op === 'find') {
      const found = arr.find((x) => String(x).toLowerCase().includes(arg.toLowerCase()));
      return found === undefined ? '' : typeof found === 'string' ? found : JSON.stringify(found);
    }
    if (op === 'map') {
      return JSON.stringify(
        arr.map((x) => (x && typeof x === 'object' && arg ? (x as Record<string, unknown>)[arg] : `${arg}${String(x)}`)),
      );
    }
    if (op === 'reduce') {
      if (arg === 'join') return arr.map(String).join(', ');
      return String(arr.reduce<number>((sum, x) => sum + (Number(x) || 0), 0));
    }
  }
  if (cat === 'Object') {
    let obj: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(rawInput || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) obj = parsed as Record<string, unknown>;
    } catch {
      /* empty */
    }
    if (op === 'getKey') return String(obj[arg] ?? '');
    if (op === 'setKey') {
      const idx = arg.indexOf(':');
      const k = idx === -1 ? arg : arg.slice(0, idx).trim();
      const v = idx === -1 ? '' : arg.slice(idx + 1).trim();
      return JSON.stringify({ ...obj, [k]: v });
    }
    if (op === 'removeKey') {
      const copy = { ...obj };
      delete copy[arg];
      return JSON.stringify(copy);
    }
    if (op === 'getKeys') return JSON.stringify(Object.keys(obj));
    if (op === 'merge') {
      try {
        const other = JSON.parse(arg || '{}');
        if (other && typeof other === 'object') return JSON.stringify({ ...obj, ...(other as Record<string, unknown>) });
      } catch {
        /* ignore */
      }
      return JSON.stringify(obj);
    }
    if (op === 'toJson') return JSON.stringify(obj, null, 2);
  }
  if (cat === 'Date') {
    const base = rawInput ? new Date(rawInput) : new Date();
    const valid = Number.isNaN(base.getTime()) ? new Date() : base;
    if (op === 'now') return new Date().toISOString();
    if (op === 'addDays') {
      const d = new Date(valid);
      d.setDate(d.getDate() + (Number(arg) || 0));
      return d.toISOString();
    }
    if (op === 'subDays') {
      const d = new Date(valid);
      d.setDate(d.getDate() - (Number(arg) || 0));
      return d.toISOString();
    }
    if (op === 'compareDates') {
      const other = new Date(arg || Date.now());
      return valid.getTime() === other.getTime() ? 'same' : valid.getTime() > other.getTime() ? 'after' : 'before';
    }
    if (op === 'formatDate') {
      if (arg === 'iso') return valid.toISOString().slice(0, 10);
      if (arg === 'time') return valid.toLocaleTimeString();
      return valid.toLocaleDateString();
    }
    if (op === 'diffDays') {
      const other = new Date(arg || Date.now());
      return String(Math.round((valid.getTime() - other.getTime()) / (1000 * 60 * 60 * 24)));
    }
  }
  return rawInput;
};

type LoopMode = 'repeat' | 'for' | 'forEach' | 'while' | 'break' | 'continue';
type LoopSpec = {
  mode: LoopMode;
  count: string;
  start: string;
  end: string;
  step: string;
  itemVar: string;
  op: IfOperator;
  value: string;
};
const parseLoopSpec = (raw: string): LoopSpec => {
  const defaults: LoopSpec = {
    mode: 'repeat',
    count: '3',
    start: '0',
    end: '3',
    step: '1',
    itemVar: 'item',
    op: 'lessThan',
    value: '3',
  };
  if (raw.startsWith('{')) {
    try {
      return { ...defaults, ...(JSON.parse(raw) as Partial<LoopSpec>) };
    } catch {
      /* fallback */
    }
  }
  return defaults;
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
  if (act.type === 'createVariable') return { id: bId, kind: 'createVar', x, y, a: act.variableId ?? '', b: String(act.value ?? '') };
  if (act.type === 'getVariable') return { id: bId, kind: 'getVar', x, y, a: act.variableId ?? '', b: act.targetVariableId ?? '' };
  if (act.type === 'updateVariable') return { id: bId, kind: 'updateVar', x, y, a: act.variableId ?? '', b: String(act.value ?? '') };
  if (act.type === 'deleteVariable') return { id: bId, kind: 'deleteVar', x, y, a: act.variableId ?? '', b: '' };
  if (act.type === 'appendToArray') return { id: bId, kind: 'arrayPush', x, y, a: act.variableId ?? '', b: String(act.value ?? '') };
  if (act.type === 'removeFromArray') return { id: bId, kind: 'arrayRemove', x, y, a: act.variableId ?? '', b: String(act.value ?? '') };
  if (act.type === 'getObjectProperty') return { id: bId, kind: 'objGet', x, y, a: act.variableId ?? '', b: `${act.property ?? ''}:${act.targetVariableId ?? ''}` };
  if (act.type === 'setObjectProperty') return { id: bId, kind: 'objSet', x, y, a: act.variableId ?? '', b: `${act.property ?? ''}:${String(act.value ?? '')}` };
  if (act.type === 'dataOp') return { id: bId, kind: 'dataOp', x, y, a: act.variableId ?? '', b: JSON.stringify({ cat: 'String', op: act.operation ?? 'concat', arg: act.argument ?? '', target: act.targetVariableId ?? '' }) };
  if (act.type === 'loop') return { id: bId, kind: 'loop', x, y, a: act.variableId ?? '', b: act.argument ?? JSON.stringify({ mode: act.operation ?? 'repeat' }) };
  if (act.type === 'toggleVariable') return { id: bId, kind: 'toggle', x, y, a: act.variableId ?? '', b: '' };
  if (act.type === 'incrementVariable') return { id: bId, kind: 'inc', x, y, a: act.variableId ?? '', b: '' };
  if (act.type === 'decrementVariable') return { id: bId, kind: 'dec', x, y, a: act.variableId ?? '', b: '' };
  if (act.type === 'wait') return { id: bId, kind: 'wait', x, y, a: String((act.delayMs ?? 1000) / 1000), b: '' };
  if (act.type === 'setVisibility') return { id: bId, kind: act.visible === false ? 'hide' : 'show', x, y, a: act.targetNodeId ?? '', b: '' };
  if (act.type === 'setStyle') return { id: bId, kind: 'style', x, y, a: act.targetNodeId ?? '', b: `${act.styleProp ?? 'color'}:${String(act.value ?? '#ef4444')}` };
  if (act.type === 'goBack') return { id: bId, kind: 'back', x, y, a: '', b: '' };
  if (act.type === 'openUrl') return { id: bId, kind: 'openUrl', x, y, a: act.url ?? '', b: '' };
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
      const firstTrigger = actions[0]?.trigger;
      const triggerMap: Partial<Record<LogicAction['trigger'], TriggerKind>> = {
        onLoad: 'load',
        onChange: 'change',
        onSubmit: 'submit',
        onAppLaunch: 'appLaunch',
        onItemSelect: 'itemSelect',
        onApiResponse: 'apiResponse',
        onTimer: 'timer',
        onNotification: 'notification',
        onVariableChange: 'varChange',
        onNavigate: 'navigateEvent',
        onVisibilityChange: 'visibilityEvent',
        onPermissionChange: 'permission',
        onNetworkChange: 'network',
      };
      const triggerKind: TriggerKind = (firstTrigger && triggerMap[firstTrigger]) || 'tap';
      const triggerTarget =
        triggerKind === 'load' || triggerKind === 'navigateEvent'
          ? screen.id
          : triggerKind === 'apiResponse'
            ? (actions[0]?.requestId ?? '')
            : triggerKind === 'varChange'
              ? (actions[0]?.variableId ?? '')
              : node.id;
      const triggerParam =
        triggerKind === 'tap' && (firstTrigger === 'onDoublePress' || firstTrigger === 'onLongPress')
          ? firstTrigger
          : '';
      bucket.blocks.push({ id: tapId, kind: triggerKind, x, y: 48, a: triggerTarget, b: triggerParam });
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
  const [selectedWire, setSelectedWire] = useState<{ from: string; port: number; to: string } | null>(null);
  const [pickingForBlockId, setPickingForBlockId] = useState<string | null>(null);
  const [liveStylePreview, setLiveStylePreview] = useState(false);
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
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAutoApply, setAiAutoApply] = useState(true);
  const paletteScrollRef = useRef<HTMLDivElement>(null);
  const inspectorScrollRef = useRef<HTMLElement>(null);
  const liveInspectorScrollRef = useRef<HTMLDivElement>(null);

  useLocomotiveScroll(paletteScrollRef, { resizeDeps: [category] }, [category]);
  useLocomotiveScroll(
    inspectorScrollRef,
    { enabled: !aiOpen, resizeDeps: [selectedBlockId, log.length] },
    [aiOpen, selectedBlockId],
  );
  useLocomotiveScroll(
    liveInspectorScrollRef,
    { enabled: Boolean(liveStylePreview && selectedBlockId) },
    [liveStylePreview, selectedBlockId],
  );
  const [aiMessages, setAiMessages] = useState<Array<{ id: string; role: 'user' | 'assistant'; content: string }>>([]);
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

  const apply = (targetCollection: FlowCollection = collection, extraNotes: string[] = []) => {
    const { updateLogic, updateProjectFoundation } = useEditorStore.getState();
    const nodes = project.screens.flatMap((s) => walk(s.root));
    const notes: string[] = [...extraNotes];
    const perNodeActions = new Map<string, LogicAction[]>();

    for (const named of targetCollection.flows) {
      const f = named.flow;
      const nextAll = (id: string, port = 0) =>
        f.wires
          .filter((w) => w.from === id && w.port === port)
          .map((w) => f.blocks.find((b) => b.id === w.to))
          .filter((b): b is Block => Boolean(b));
      const next = (id: string, port = 0) => nextAll(id, port)[0];

      const compileBranch = (
        startBlocks: Block[],
        seen: Set<string>,
        trigger: LogicAction['trigger'],
      ): LogicAction[] => {
        const result: LogicAction[] = [];
        for (const b of startBlocks) {
          if (seen.has(b.id)) continue;
          seen.add(b.id);
          const base = { id: `flow-${b.id}`, trigger };
          if (b.kind === 'go' && b.a) {
            result.push({ ...base, type: 'navigate', screenId: b.a });
          } else if (b.kind === 'toast') {
            result.push({ ...base, type: 'showMessage', message: b.a || 'Done' });
          } else if (b.kind === 'set' && b.a) {
            result.push({ ...base, type: 'setVariable', variableId: b.a, value: b.b });
          } else if (b.kind === 'createVar' && b.a) {
            result.push({ ...base, type: 'createVariable', variableId: b.a, value: b.b });
          } else if (b.kind === 'getVar' && b.a) {
            result.push({ ...base, type: 'getVariable', variableId: b.a, ...(b.b ? { targetVariableId: b.b } : {}) });
          } else if (b.kind === 'updateVar' && b.a) {
            result.push({ ...base, type: 'updateVariable', variableId: b.a, value: b.b });
          } else if (b.kind === 'deleteVar' && b.a) {
            result.push({ ...base, type: 'deleteVariable', variableId: b.a });
          } else if (b.kind === 'arrayPush' && b.a) {
            result.push({ ...base, type: 'appendToArray', variableId: b.a, value: b.b });
          } else if (b.kind === 'arrayRemove' && b.a) {
            result.push({ ...base, type: 'removeFromArray', variableId: b.a, value: b.b });
          } else if (b.kind === 'objGet' && b.a) {
            const [prop, targetVar] = b.b.split(':');
            result.push({ ...base, type: 'getObjectProperty', variableId: b.a, ...(prop ? { property: prop } : {}), ...(targetVar ? { targetVariableId: targetVar } : {}) });
          } else if (b.kind === 'objSet' && b.a) {
            const idx = b.b.indexOf(':');
            const prop = idx === -1 ? b.b : b.b.slice(0, idx);
            const val = idx === -1 ? '' : b.b.slice(idx + 1);
            result.push({ ...base, type: 'setObjectProperty', variableId: b.a, ...(prop ? { property: prop } : {}), value: val });
          } else if (b.kind === 'dataOp' && b.a) {
            const spec = parseDataOpSpec(b.b);
            result.push({
              ...base,
              type: 'dataOp',
              variableId: b.a,
              operation: `${spec.cat}.${spec.op}`,
              argument: spec.arg,
              ...(spec.target ? { targetVariableId: spec.target } : {}),
            });
          } else if (b.kind === 'loop') {
            const spec = parseLoopSpec(b.b);
            result.push({
              ...base,
              type: 'loop',
              operation: spec.mode,
              ...(b.a ? { variableId: b.a } : {}),
              ...(spec.itemVar ? { targetVariableId: spec.itemVar } : {}),
              argument: JSON.stringify(spec),
            });
            result.push(...compileBranch(nextAll(b.id, 0), new Set(seen), trigger));
            result.push(...compileBranch(nextAll(b.id, 1), new Set(seen), trigger));
            continue;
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
            const patchObj = parseStylePatch(b.b);
            const entries = Object.entries(patchObj);
            if (entries.length > 1) {
              result.push({ ...base, type: 'setStyle', targetNodeId: b.a, styleProp: 'patch', value: patchObj });
            } else {
              const spec = parseStyleSpec(b.b);
              result.push({ ...base, type: 'setStyle', targetNodeId: b.a, styleProp: spec.prop, value: spec.value });
            }
          } else if (b.kind === 'back') {
            result.push({ ...base, type: 'goBack' });
          } else if (b.kind === 'openUrl' && b.a) {
            result.push({ ...base, type: 'openUrl', url: b.a });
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
            continue;
          } else if (b.kind === 'if' || b.kind === 'elseIf' || b.kind === 'andGate' || b.kind === 'orGate' || b.kind === 'notGate') {
            result.push(...compileBranch(nextAll(b.id, 0), new Set(seen), trigger));
            result.push(...compileBranch(nextAll(b.id, 1), new Set(seen), trigger));
            continue;
          } else if (b.kind === 'switchCase') {
            result.push(...compileBranch(nextAll(b.id, 0), new Set(seen), trigger));
            result.push(...compileBranch(nextAll(b.id, 1), new Set(seen), trigger));
            result.push(...compileBranch(nextAll(b.id, 2), new Set(seen), trigger));
            continue;
          } else {
            notes.push(`[${named.name}] Skipped incomplete "${KINDS[b.kind].name}" block.`);
            continue;
          }
          result.push(...compileBranch(nextAll(b.id, 0), seen, trigger));
        }
        return result;
      };

      f.blocks.filter((b): b is Block & { kind: TriggerKind } => isTriggerKind(b.kind)).forEach((trig) => {
        const isAppLevel =
          trig.kind === 'appLaunch' ||
          trig.kind === 'apiResponse' ||
          trig.kind === 'timer' ||
          trig.kind === 'notification' ||
          trig.kind === 'varChange' ||
          trig.kind === 'permission' ||
          trig.kind === 'network';
        const targetNode =
          trig.kind === 'load' || trig.kind === 'navigateEvent'
            ? project.screens.find((s) => s.id === trig.a)?.root
            : isAppLevel
              ? project.screens[0]?.root
              : nodes.find((n) => n.id === trig.a);
        if (!targetNode) {
          return void notes.push(`[${named.name}] Not saved: "${KINDS[trig.kind].name}" needs a target.`);
        }
        const trigger: LogicAction['trigger'] =
          trig.kind === 'tap' && (trig.b === 'onDoublePress' || trig.b === 'onLongPress')
            ? trig.b
            : TRIGGER_TO_SCHEMA[trig.kind];
        const seen = new Set<string>();
        const actions = compileBranch(nextAll(trig.id, 0), seen, trigger);
        if (targetNode.props.navigateTo) notes.push(`[${named.name}] Element also has its own "navigate to" setting.`);
        const existing = perNodeActions.get(targetNode.id) ?? [];
        perNodeActions.set(targetNode.id, [...existing, ...actions]);
      });
    }

    for (const [nodeId, actions] of perNodeActions.entries()) {
      const node = nodes.find((n) => n.id === nodeId);
      if (!node) continue;
      const result = updateLogic(node.id, actions, node.conditionalBehaviors ?? []);
      notes.push(result.ok ? `Saved ${actions.length} action(s) to ${node.type}.` : result.error);
    }

    const saved = updateProjectFoundation({ flow: targetCollection });
    setLog(saved.ok ? notes : [...notes, saved.error]);
  };

  const handleAiGenerateFlow = async (overridePrompt?: string) => {
    const trimmed = (overridePrompt ?? aiPrompt).trim();
    if (!trimmed || aiLoading) return;
    if (!hasSavedSession()) {
      setAiError('Sign in via Cloud to use AI Flow generation.');
      return;
    }

    setAiError(null);
    setAiLoading(true);
    const history = aiMessages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
    setAiMessages((prev) => [...prev, { id: uid(), role: 'user', content: trimmed }]);
    setAiPrompt('');
    try {
      const response = await generateAiFlow({
        prompt: trimmed,
        currentFlow: flow,
        flowName: activeNamedFlow?.name,
        screens: project.screens.map((s) => ({ id: s.id, name: s.name })),
        elements: elements.map((el) => ({
          id: el.value,
          screenId: el.screenId,
          type: el.type,
          label: el.label,
        })),
        variables: (project.variables ?? []).map((v) => ({
          id: v.id,
          name: v.name,
          valueType: v.valueType,
          initialValue: v.initialValue,
        })),
        apiRequests: (project.apiRequests ?? []).map((r) => ({
          id: r.id,
          name: r.name,
          method: r.method,
          url: r.url,
        })),
        history,
      });

      const nextFlow: Flow = {
        blocks: response.flow.blocks
          .filter((b): b is Block => b.kind in KINDS)
          .map((b) => ({
            id: b.id,
            kind: b.kind as Kind,
            x: snap(b.x),
            y: snap(b.y),
            a: b.a ?? '',
            b: b.b ?? '',
          })),
        wires: response.flow.wires,
      };

      const nextCollection: FlowCollection = {
        ...collection,
        flows: collection.flows.map((item) =>
          item.id === collection.activeId ? { ...item, flow: nextFlow } : item,
        ),
      };

      setCollection(nextCollection);
      setSelectedBlockId(nextFlow.blocks[0]?.id ?? null);
      setSelectedWire(null);
      setLit([]);

      if (aiAutoApply) {
        apply(nextCollection, [`AI: ${response.summary}`]);
      } else {
        setLog([`AI: ${response.summary}`]);
      }
      setAiMessages((prev) => [
        ...prev,
        {
          id: uid(),
          role: 'assistant',
          content: `${response.summary} (${nextFlow.blocks.length} blocks${aiAutoApply ? ', applied to app' : ''})`,
        },
      ]);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate flow.');
    } finally {
      setAiLoading(false);
    }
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
      const existingOutCount = selected ? f.wires.filter((w) => w.from === selected.id && w.port === 0).length : 0;
      const x = pos
        ? snap(Math.max(0, pos.x - W / 2))
        : selected
          ? selected.x + existingOutCount * 272
          : snap(192 + (f.blocks.length % 3) * 288);
      const y = pos
        ? snap(Math.max(0, pos.y - H / 2))
        : selected
          ? selected.y + 160
          : snap(48 + Math.floor(f.blocks.length / 3) * 160);
      const nextWires =
        !pos && selected && !isTriggerKind(kind)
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
    setFlow((f) => {
      if (f.wires.some((w) => w.from === link.from && w.port === link.port && w.to === to)) return f;
      return { ...f, wires: [...f.wires, { from: link.from, port: link.port, to }] };
    });
    setLink(null);
    setCursor(null);
  };

  const autoLayout = () => {
    setFlow((f) => {
      const placed = new Map<string, { x: number; y: number }>();
      const roots = f.blocks.filter((b) => isTriggerKind(b.kind));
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
    const visit = (id: string, insideLoop = false): 'normal' | 'break' | 'continue' => {
      const block = flow.blocks.find((b) => b.id === id);
      if (!block) return 'normal';
      if (!insideLoop && seen.includes(id)) {
        steps.push({ block, line: 'Stopped: the flow loops back on itself.', delay: 300 });
        return 'normal';
      }
      if (!seen.includes(id)) seen.push(id);
      const { kind, a, b } = block;
      const target = [...elements, ...screens, ...requests, ...variables].find((o) => o.value === a)?.label ?? (a || '(not set)');

      if (kind === 'loop') {
        const spec = parseLoopSpec(b);
        if (spec.mode === 'break') {
          steps.push({ block, line: 'Loop: Break', delay: 300 });
          return 'break';
        }
        if (spec.mode === 'continue') {
          steps.push({ block, line: 'Loop: Continue', delay: 300 });
          return 'continue';
        }
        const bodyWires = flow.wires.filter((w) => w.from === id && w.port === 0);
        const doneWires = flow.wires.filter((w) => w.from === id && w.port === 1);
        const runBody = (): 'normal' | 'break' | 'continue' => {
          for (const w of bodyWires) {
            const sig = visit(w.to, true);
            if (sig !== 'normal') return sig;
          }
          return 'normal';
        };
        const MAX_ITERS = 100;
        let iters = 0;
        if (spec.mode === 'repeat') {
          const count = Math.min(MAX_ITERS, Math.max(0, Number(spec.count) || 0));
          for (let i = 0; i < count; i += 1) {
            if (a) vars[a] = String(i);
            steps.push({ block, line: `Loop (Repeat ${i + 1}/${count})`, delay: 260 });
            if (runBody() === 'break') break;
          }
        } else if (spec.mode === 'for') {
          const s = Number(spec.start) || 0;
          const e = Number(spec.end) || 0;
          const st = Number(spec.step) || 1;
          if (st !== 0) {
            for (let i = s; (st > 0 ? i < e : i > e) && iters < MAX_ITERS; i += st, iters += 1) {
              if (a) vars[a] = String(i);
              steps.push({ block, line: `Loop (For ${a || 'i'}=${i})`, delay: 260 });
              if (runBody() === 'break') break;
            }
          }
        } else if (spec.mode === 'forEach') {
          let arr: unknown[] = [];
          try {
            const parsed = JSON.parse(vars[a] || '[]');
            if (Array.isArray(parsed)) arr = parsed;
          } catch {
            arr = vars[a] ? vars[a].split(',').map((x) => x.trim()) : [];
          }
          for (let i = 0; i < arr.length && i < MAX_ITERS; i += 1) {
            const item = arr[i];
            if (spec.itemVar) vars[spec.itemVar] = typeof item === 'string' ? item : JSON.stringify(item);
            steps.push({ block, line: `Loop (ForEach ${spec.itemVar || 'item'}=${vars[spec.itemVar] ?? ''})`, delay: 260 });
            if (runBody() === 'break') break;
          }
        } else if (spec.mode === 'while') {
          while (evalIfCondition(vars[a], spec.op, spec.value) && iters < MAX_ITERS) {
            iters += 1;
            steps.push({ block, line: `Loop (While pass #${iters})`, delay: 260 });
            if (runBody() === 'break') break;
          }
        }
        for (const w of doneWires) {
          const sig = visit(w.to, insideLoop);
          if (sig !== 'normal') return sig;
        }
        return 'normal';
      }

      let port = 0;
      if (kind === 'if' || kind === 'elseIf') {
        const spec = parseIfSpec(b);
        port = evalIfCondition(vars[a], spec.op, spec.value) ? 0 : 1;
      }
      if (kind === 'switchCase') {
        const cases = b.split(',').map((c) => c.trim());
        const actual = vars[a] ?? '';
        port = actual === cases[0] ? 0 : actual === cases[1] ? 1 : 2;
      }
      if (kind === 'andGate') port = evalPair(a, vars) && evalPair(b, vars) ? 0 : 1;
      if (kind === 'orGate') port = evalPair(a, vars) || evalPair(b, vars) ? 0 : 1;
      if (kind === 'notGate') port = !evalPair(a, vars) ? 0 : 1;
      if (kind === 'api') port = b === 'error' ? 1 : 0;
      if (kind === 'set' || kind === 'createVar' || kind === 'updateVar') vars[a] = b;
      if (kind === 'deleteVar') delete vars[a];
      if (kind === 'getVar' && b) vars[b] = vars[a] ?? '';
      if (kind === 'arrayPush') {
        try {
          const arr = JSON.parse(vars[a] || '[]');
          vars[a] = JSON.stringify(Array.isArray(arr) ? [...arr, b] : [b]);
        } catch {
          vars[a] = JSON.stringify([b]);
        }
      }
      if (kind === 'arrayRemove') {
        try {
          const arr = JSON.parse(vars[a] || '[]');
          if (Array.isArray(arr)) vars[a] = JSON.stringify(arr.filter((item, idx) => String(item) !== b && String(idx) !== b));
        } catch {
          /* ignore */
        }
      }
      if (kind === 'objSet') {
        const idx = b.indexOf(':');
        const prop = idx === -1 ? b : b.slice(0, idx);
        const val = idx === -1 ? '' : b.slice(idx + 1);
        try {
          const obj = JSON.parse(vars[a] || '{}');
          vars[a] = JSON.stringify(obj && typeof obj === 'object' ? { ...obj, [prop]: val } : { [prop]: val });
        } catch {
          vars[a] = JSON.stringify({ [prop]: val });
        }
      }
      if (kind === 'objGet') {
        const [prop, targetVar] = b.split(':');
        try {
          const obj = JSON.parse(vars[a] || '{}');
          if (targetVar && prop) vars[targetVar] = String((obj as Record<string, unknown>)[prop] ?? '');
        } catch {
          /* ignore */
        }
      }
      if (kind === 'toggle') vars[a] = vars[a] === 'true' ? 'false' : 'true';
      if (kind === 'inc') vars[a] = String((Number(vars[a]) || 0) + 1);
      if (kind === 'dec') vars[a] = String((Number(vars[a]) || 0) - 1);
      if (kind === 'dataOp') {
        const spec = parseDataOpSpec(b);
        const outKey = spec.target || a;
        vars[outKey] = evaluateDataOp(spec, vars[a] ?? '');
      }
      const tapSuffix = kind === 'tap' ? (b === 'onDoublePress' ? ' (2x)' : b === 'onLongPress' ? ' (Hold)' : '') : '';
      const hasVarOut = ['set', 'createVar', 'updateVar', 'toggle', 'inc', 'dec', 'arrayPush', 'arrayRemove', 'objSet', 'dataOp'].includes(kind);
      const dataOpOutKey = kind === 'dataOp' ? (parseDataOpSpec(b).target || a) : a;
      const line = `${KINDS[kind].name}${tapSuffix}: ${target}${hasVarOut ? ` = ${vars[dataOpOutKey] ?? '""'}` : ''}${kind === 'if' || kind === 'elseIf' || kind === 'switchCase' || kind === 'andGate' || kind === 'orGate' || kind === 'notGate' || kind === 'api' ? ` → ${KINDS[kind].outs[port]}` : ''}`;
      const delay = kind === 'wait' ? Math.min(1400, Math.max(350, (Number(a) || 1) * 500)) : 520;
      steps.push({ block, line, delay });
      const nextWires = flow.wires.filter((w) => w.from === id && w.port === port);
      for (const w of nextWires) {
        const sig = visit(w.to, insideLoop);
        if (sig !== 'normal') return sig;
      }
      return 'normal';
    };
    const findRootTrigger = (startId: string): Block | undefined => {
      const visited = new Set<string>();
      let cur = flow.blocks.find((b) => b.id === startId);
      while (cur && !visited.has(cur.id)) {
        if (isTriggerKind(cur.kind)) return cur;
        visited.add(cur.id);
        const incoming = flow.wires.find((w) => w.to === cur!.id);
        cur = incoming ? flow.blocks.find((b) => b.id === incoming.from) : undefined;
      }
      return undefined;
    };

    const selectedRoot = !onlyTapBlockId && selectedBlockId ? findRootTrigger(selectedBlockId) : undefined;
    const roots = onlyTapBlockId
      ? flow.blocks.filter((b) => b.id === onlyTapBlockId)
      : selectedRoot
        ? [selectedRoot]
        : flow.blocks.filter((b) => isTriggerKind(b.kind));
    roots.forEach((b) => visit(b.id));
    if (steps.length === 0) {
      setLog(['Add a "When tapped" block to test run.']);
      setLit([]);
      setActiveBlock(null);
      return;
    }

    const firstRoot = roots[0];
    const firstEl = firstRoot ? elements.find((el) => el.value === firstRoot.a) : undefined;
    const startScreenId = firstRoot?.kind === 'load' && firstRoot.a ? firstRoot.a : firstEl?.screenId;
    setTestScreenId(startScreenId ?? (activeScreenId || project.screens[0]?.id || ''));
    const screenHistory: string[] = [startScreenId ?? (activeScreenId || project.screens[0]?.id || '')];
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
        screenHistory.push(block.a);
        setTestScreenId(block.a);
      } else if (block.kind === 'back') {
        if (screenHistory.length > 1) screenHistory.pop();
        setTestScreenId(screenHistory[screenHistory.length - 1] ?? testScreenId);
      } else if (block.kind === 'openUrl' && block.a) {
        setTestToast(`Open URL: ${block.a}`);
      } else if (block.kind === 'show' && block.a) {
        setTestHidden((h) => ({ ...h, [block.a]: false }));
      } else if (block.kind === 'hide' && block.a) {
        setTestHidden((h) => ({ ...h, [block.a]: true }));
      } else if (block.kind === 'style' && block.a) {
        const patchObj = parseStylePatch(block.b);
        setTestStyles((prev) => ({
          ...prev,
          [block.a]: { ...(prev[block.a] ?? {}), ...patchObj },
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
    if (count === 3) return block.x + (port === 0 ? W * 0.18 : port === 1 ? W * 0.5 : W * 0.82);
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
    if (block.kind === 'createVar') return block.a ? `New ${block.a} = ${block.b || '""'}` : 'Create variable';
    if (block.kind === 'getVar') return lookup || block.a ? `Get ${lookup ?? block.a}${block.b ? ` → ${block.b}` : ''}` : 'Get variable';
    if (block.kind === 'updateVar') return lookup || block.a ? `Update ${lookup ?? block.a} = ${block.b || '""'}` : 'Update variable';
    if (block.kind === 'deleteVar') return lookup || block.a ? `Delete ${lookup ?? block.a}` : 'Delete variable';
    if (block.kind === 'arrayPush') return lookup || block.a ? `Push "${block.b || ''}" → ${lookup ?? block.a}` : 'Append to array';
    if (block.kind === 'arrayRemove') return lookup || block.a ? `Remove "${block.b || ''}" ← ${lookup ?? block.a}` : 'Remove from array';
    if (block.kind === 'objGet') return lookup || block.a ? `${lookup ?? block.a}.${block.b || 'prop'}` : 'Get object property';
    if (block.kind === 'objSet') return lookup || block.a ? `${lookup ?? block.a}.${block.b || 'prop:val'}` : 'Set object property';
    if (block.kind === 'toggle') return lookup || block.a ? `Toggle ${lookup ?? block.a}` : 'Toggle variable';
    if (block.kind === 'inc') return lookup || block.a ? `${lookup ?? block.a} + 1` : 'Increment variable';
    if (block.kind === 'dec') return lookup || block.a ? `${lookup ?? block.a} - 1` : 'Decrement variable';
    if (block.kind === 'if' || block.kind === 'elseIf') {
      const spec = parseIfSpec(block.b);
      const prefix = block.kind === 'elseIf' ? 'Else If' : 'If';
      return lookup || block.a ? `${prefix} ${lookup ?? block.a} ${spec.op} ${spec.op === 'isEmpty' || spec.op === 'isNull' ? '' : spec.value || '""'}` : 'Configure condition';
    }
    if (block.kind === 'switchCase') return lookup || block.a ? `Switch ${lookup ?? block.a} (${block.b || 'a,b'})` : 'Configure switch';
    if (block.kind === 'andGate') return `${block.a || 'A'} AND ${block.b || 'B'}`;
    if (block.kind === 'orGate') return `${block.a || 'A'} OR ${block.b || 'B'}`;
    if (block.kind === 'notGate') return `NOT ${lookup ?? (block.a || 'cond')}`;
    if (block.kind === 'back') return 'Previous screen';
    if (block.kind === 'openUrl') return block.a || 'Enter URL';
    if (block.kind === 'appLaunch') return 'When app opens';
    if (block.kind === 'notification') return 'Push / local notification';
    if (block.kind === 'network') return 'Online / offline change';
    if (block.kind === 'timer') return `Every ${block.a || '5'}s`;
    if (block.kind === 'permission') return block.a || 'Camera / Location / etc.';
    if (block.kind === 'dataOp') {
      const spec = parseDataOpSpec(block.b);
      const opLabel = DATA_OP_CATALOG[spec.cat].find((o) => o.id === spec.op)?.label ?? spec.op;
      return `${spec.cat}: ${opLabel}`;
    }
    if (block.kind === 'loop') {
      const spec = parseLoopSpec(block.b);
      if (spec.mode === 'break') return 'Break loop';
      if (spec.mode === 'continue') return 'Continue next iteration';
      if (spec.mode === 'repeat') return `Repeat ${spec.count} times`;
      if (spec.mode === 'for') return `For ${block.a || 'i'} = ${spec.start}..${spec.end}`;
      if (spec.mode === 'forEach') return `ForEach ${spec.itemVar || 'item'} in ${lookup ?? (block.a || 'array')}`;
      return `While ${lookup ?? (block.a || 'var')} ${spec.op} ${spec.value}`;
    }
    if (block.kind === 'wait') return `Wait ${block.a || '1'}s`;
    if (block.kind === 'toast') return block.a || 'Enter message';
    return lookup || `Choose ${def.a ?? 'target'}`;
  };

  const selectedBlock = flow.blocks.find((b) => b.id === selectedBlockId) ?? null;
  const isElementPicker = selectedBlock ? KINDS[selectedBlock.kind].a === 'element' : false;
  const isVarBlock = selectedBlock
    ? ['set', 'getVar', 'updateVar', 'deleteVar', 'arrayPush', 'arrayRemove', 'objGet', 'objSet', 'dataOp', 'loop', 'if', 'elseIf', 'switchCase', 'notGate', 'toggle', 'inc', 'dec', 'varChange'].includes(selectedBlock.kind)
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
            setFlow((f) => ({ ...f, wires: f.wires.filter((w) => !(w.from === selectedWire.from && w.port === selectedWire.port && w.to === selectedWire.to)) }));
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
        <button
          type="button"
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
            aiOpen
              ? 'border-orange-400/60 bg-orange-500/25 text-orange-200'
              : 'border-orange-400/35 bg-orange-500/15 text-orange-200 hover:bg-orange-500/25'
          }`}
          onClick={() => {
            setAiError(null);
            setAiOpen((prev) => !prev);
          }}
        >
          <Wand2 size={13} /> AI Flow
        </button>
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
          onClick={() => apply()}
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
          <div ref={paletteScrollRef} className="smooth-scroll grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-2 overflow-y-auto pr-0.5">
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
                const isSelected = selectedWire?.from === w.from && selectedWire?.port === w.port && selectedWire?.to === w.to;
                const d = `M${x1} ${y1} C${x1} ${y1 + 44} ${x2} ${y2 - 44} ${x2} ${y2}`;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                return (
                  <g key={`${w.from}-${w.port}-${w.to}`} className="pointer-events-auto">
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBlockId(null);
                        setSelectedWire({ from: w.from, port: w.port, to: w.to });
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
                          setFlow((f) => ({ ...f, wires: f.wires.filter((x) => !(x.from === w.from && x.port === w.port && x.to === w.to)) }));
                          setSelectedWire(null);
                        } else {
                          setSelectedBlockId(null);
                          setSelectedWire({ from: w.from, port: w.port, to: w.to });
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
                    if (link?.dragging && !isTriggerKind(block.kind) && link.from !== block.id) {
                      e.stopPropagation();
                      connect(block.id);
                    }
                  }}
                  className={`absolute flex flex-col justify-between rounded-2xl border bg-[#251f22]/95 p-3 shadow-xl shadow-black/35 transition-shadow ${isActive ? 'border-lime-300 ring-2 ring-lime-300/60' : isSelected ? `${def.ring} ring-2 ring-white/20` : 'border-white/15'}`}
                  style={{ left: block.x, top: block.y, width: W, height: H, outline: lit.includes(block.id) && !isActive ? '1.5px solid #d9ff5c' : undefined }}
                >
                  {!isTriggerKind(block.kind) && (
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
                    const leftPct =
                      def.outs.length === 1
                        ? '50%'
                        : def.outs.length === 3
                          ? (port === 0 ? '18%' : port === 1 ? '50%' : '82%')
                          : (port === 0 ? '32%' : '68%');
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

        {/* Right Sidebar: Setup Inspector or AI Flow */}
        {!aiOpen && (
        <aside ref={inspectorScrollRef} className="smooth-scroll flex w-72 shrink-0 flex-col gap-4 overflow-y-auto rounded-2xl border border-white/15 bg-[#1c1719]/85 p-4 shadow-xl">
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
                    const field: StyleField | undefined = styleFields.find((f) => f.key === spec.prop);
                    const groups = ['Appearance', 'Text', 'Spacing', 'Layout', 'Position'] as const;
                    const defaultForField = (f: StyleField | undefined) => {
                      if (!f) return '#ef4444';
                      if (f.kind === 'color') return spec.value.startsWith('#') ? spec.value : '#ef4444';
                      if (f.kind === 'select') return f.options[0] ?? '';
                      if (f.kind === 'number') return f.key === 'opacity' || f.key === 'shadowOpacity' ? '0.5' : f.key === 'scale' ? '1.1' : '12';
                      return '';
                    };
                    const quickChips: Array<{ key: string; label: string; def: string }> = [
                      { key: 'color', label: 'Color', def: '#ef4444' },
                      { key: 'backgroundColor', label: 'Fill', def: '#ef4444' },
                      { key: 'borderColor', label: 'Border', def: '#ef4444' },
                      { key: 'opacity', label: 'Opacity', def: '0.5' },
                      { key: 'borderRadius', label: 'Radius', def: '16' },
                      { key: 'fontSize', label: 'Size', def: '18' },
                      { key: 'padding', label: 'Space', def: '12' },
                    ];
                    return (
                      <div className="space-y-3">
                        <button
                          type="button"
                          disabled={!selectedBlock.a}
                          onClick={() => {
                            if (!selectedBlock.a) return;
                            const targetEl = elements.find((el) => el.value === selectedBlock.a);
                            if (targetEl) setTestScreenId(targetEl.screenId);
                            useEditorStore.getState().selectNode(selectedBlock.a);
                            setLiveStylePreview((v) => !v);
                          }}
                          className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${liveStylePreview ? 'border-orange-400/60 bg-orange-500/20 text-orange-200' : 'border-white/15 bg-white/[0.06] text-white/85 hover:bg-white/10'}`}
                        >
                          <Eye size={13} /> {liveStylePreview ? 'Hide screen preview' : selectedBlock.a ? 'Show screen preview' : 'Select element first'}
                        </button>
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-semibold uppercase tracking-wide text-white/55">Visual quick pick</span>
                          <div className="flex flex-wrap gap-1">
                            {quickChips.map((chip) => (
                              <button
                                key={chip.key}
                                type="button"
                                onClick={() => patch(selectedBlock.id, { b: `${chip.key}:${chip.def}` })}
                                className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${spec.prop === chip.key ? 'border-orange-400/60 bg-orange-500/20 text-orange-200' : 'border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/10 hover:text-white'}`}
                              >
                                {chip.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <label className="block space-y-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">All style properties</span>
                          <select
                            aria-label="Style property"
                            value={spec.prop}
                            onChange={(e) => {
                              const nextKey = e.target.value;
                              const nextField = styleFields.find((f) => f.key === nextKey);
                              patch(selectedBlock.id, { b: `${nextKey}:${defaultForField(nextField)}` });
                            }}
                            className={fieldClass}
                          >
                            {groups.map((grp) => (
                              <optgroup key={grp} label={grp}>
                                {styleFields
                                  .filter((f) => f.group === grp)
                                  .map((f) => (
                                    <option key={f.key} value={f.key}>{f.label}</option>
                                  ))}
                              </optgroup>
                            ))}
                          </select>
                        </label>
                        <FieldInput
                          key={`${selectedBlock.id}-${spec.prop}`}
                          label={field?.label ?? spec.prop}
                          kind={field?.kind ?? 'color'}
                          value={field?.kind === 'number' ? (spec.value === '' ? undefined : Number(spec.value)) : spec.value}
                          options={field?.kind === 'select' ? field.options : undefined}
                          onCommit={(val) => {
                            patch(selectedBlock.id, { b: `${spec.prop}:${val === undefined ? '' : String(val)}` });
                            return { ok: true };
                          }}
                        />
                      </div>
                    );
                  })() : selectedBlock.kind === 'loop' ? (() => {
                    const spec = parseLoopSpec(selectedBlock.b);
                    const updateLoop = (next: Partial<LoopSpec>) =>
                      patch(selectedBlock.id, { b: JSON.stringify({ ...spec, ...next }) });
                    return (
                      <div className="space-y-2.5">
                        <label className="block space-y-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Loop mode</span>
                          <select
                            aria-label="Loop mode"
                            value={spec.mode}
                            onChange={(e) => updateLoop({ mode: e.target.value as LoopMode })}
                            className={fieldClass}
                          >
                            <option value="repeat">Repeat N Times</option>
                            <option value="for">For Loop</option>
                            <option value="forEach">For Each (Array)</option>
                            <option value="while">While Loop</option>
                            <option value="break">Break (Exit loop)</option>
                            <option value="continue">Continue (Next iteration)</option>
                          </select>
                        </label>
                        {spec.mode === 'repeat' && (
                          <label className="block space-y-1.5">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Repeat count (N)</span>
                            <input type="number" min={0} aria-label="Repeat count" value={spec.count} onChange={(e) => updateLoop({ count: e.target.value })} className={fieldClass} />
                          </label>
                        )}
                        {spec.mode === 'for' && (
                          <div className="grid grid-cols-3 gap-1.5">
                            <label className="block space-y-1">
                              <span className="text-[10px] font-semibold uppercase text-white/55">Start</span>
                              <input type="number" aria-label="Loop start" value={spec.start} onChange={(e) => updateLoop({ start: e.target.value })} className={fieldClass} />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[10px] font-semibold uppercase text-white/55">End</span>
                              <input type="number" aria-label="Loop end" value={spec.end} onChange={(e) => updateLoop({ end: e.target.value })} className={fieldClass} />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-[10px] font-semibold uppercase text-white/55">Step</span>
                              <input type="number" aria-label="Loop step" value={spec.step} onChange={(e) => updateLoop({ step: e.target.value })} className={fieldClass} />
                            </label>
                          </div>
                        )}
                        {spec.mode === 'forEach' && (
                          <label className="block space-y-1.5">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Item variable name</span>
                            <input aria-label="Item variable" placeholder="item" value={spec.itemVar} onChange={(e) => updateLoop({ itemVar: e.target.value })} className={fieldClass} />
                          </label>
                        )}
                        {spec.mode === 'while' && (
                          <>
                            <label className="block space-y-1.5">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Operator</span>
                              <select aria-label="While operator" value={spec.op} onChange={(e) => updateLoop({ op: e.target.value as IfOperator })} className={fieldClass}>
                                <option value="equals">Equals (==)</option>
                                <option value="notEquals">Does not equal (!=)</option>
                                <option value="contains">Contains</option>
                                <option value="greaterThan">Greater than (&gt;)</option>
                                <option value="lessThan">Less than (&lt;)</option>
                                <option value="isEmpty">Is empty</option>
                              </select>
                            </label>
                            {spec.op !== 'isEmpty' && (
                              <label className="block space-y-1.5">
                                <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Value</span>
                                <input aria-label="While value" value={spec.value} onChange={(e) => updateLoop({ value: e.target.value })} className={fieldClass} />
                              </label>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })() : selectedBlock.kind === 'dataOp' ? (() => {
                    const spec = parseDataOpSpec(selectedBlock.b);
                    const ops = DATA_OP_CATALOG[spec.cat];
                    const currentOp = ops.find((o) => o.id === spec.op) ?? ops[0]!;
                    const updateOp = (next: Partial<DataOpSpec>) =>
                      patch(selectedBlock.id, { b: JSON.stringify({ ...spec, ...next }) });
                    return (
                      <div className="space-y-2.5">
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-semibold uppercase tracking-wide text-white/55">Category</span>
                          <div className="grid grid-cols-5 gap-1 rounded-xl bg-black/25 p-1 text-[10px] font-medium">
                            {(['String', 'Number', 'Array', 'Object', 'Date'] as DataOpCategory[]).map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => updateOp({ cat, op: DATA_OP_CATALOG[cat][0]!.id })}
                                className={`rounded-lg py-1 transition ${spec.cat === cat ? 'bg-white/15 text-white shadow-sm' : 'text-white/55 hover:text-white/85'}`}
                              >
                                {cat}
                              </button>
                            ))}
                          </div>
                        </div>
                        <label className="block space-y-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Operation</span>
                          <select
                            aria-label="Data operation"
                            value={spec.op}
                            onChange={(e) => updateOp({ op: e.target.value })}
                            className={fieldClass}
                          >
                            {ops.map((o) => (
                              <option key={o.id} value={o.id}>{o.label}</option>
                            ))}
                          </select>
                        </label>
                        {currentOp.argHint && (
                          <label className="block space-y-1.5">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Argument / Value</span>
                            <input
                              aria-label="Operation argument"
                              placeholder={currentOp.argHint}
                              value={spec.arg}
                              onChange={(e) => updateOp({ arg: e.target.value })}
                              className={fieldClass}
                            />
                          </label>
                        )}
                        <label className="block space-y-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Store result in (optional)</span>
                          {variables.length > 0 ? (
                            <select
                              aria-label="Store result variable"
                              value={spec.target}
                              onChange={(e) => updateOp({ target: e.target.value })}
                              className={fieldClass}
                            >
                              <option value="">Same variable (in-place)</option>
                              {variables.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
                            </select>
                          ) : (
                            <input
                              aria-label="Store result variable"
                              placeholder="Target variable name..."
                              value={spec.target}
                              onChange={(e) => updateOp({ target: e.target.value })}
                              className={fieldClass}
                            />
                          )}
                        </label>
                      </div>
                    );
                  })() : selectedBlock.kind === 'if' || selectedBlock.kind === 'elseIf' ? (() => {
                    const spec = parseIfSpec(selectedBlock.b);
                    return (
                      <div className="space-y-2.5">
                        <label className="block space-y-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Operator</span>
                          <select
                            aria-label="Condition operator"
                            value={spec.op}
                            onChange={(e) => patch(selectedBlock.id, { b: `${e.target.value}:${spec.value}` })}
                            className={fieldClass}
                          >
                            <option value="equals">Equals (==)</option>
                            <option value="notEquals">Does not equal (!=)</option>
                            <option value="contains">Contains</option>
                            <option value="startsWith">Starts with</option>
                            <option value="endsWith">Ends with</option>
                            <option value="greaterThan">Greater than (&gt;)</option>
                            <option value="lessThan">Less than (&lt;)</option>
                            <option value="isEmpty">Is empty</option>
                            <option value="isNull">Is null</option>
                          </select>
                        </label>
                        {spec.op !== 'isEmpty' && spec.op !== 'isNull' && (
                          <label className="block space-y-1.5">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Value</span>
                            <input
                              aria-label="Condition value"
                              placeholder="Enter comparison value..."
                              value={spec.value}
                              onChange={(e) => patch(selectedBlock.id, { b: `${spec.op}:${e.target.value}` })}
                              className={fieldClass}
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
                        <div key={`${w.from}-${w.port}-${w.to}`} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs">
                          <span className="truncate text-white/80">
                            {def.outs[w.port]} → {target ? KINDS[target.kind].name : 'Unknown'}
                          </span>
                          <button
                            type="button"
                            className="text-[11px] text-rose-300 hover:text-rose-200"
                            onClick={() => setFlow((f) => ({ ...f, wires: f.wires.filter((x) => !(x.from === w.from && x.port === w.port && x.to === w.to)) }))}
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
        )}

        {aiOpen && (
          <aside
            aria-label="AI Flow Sidebar"
            className="flex w-80 shrink-0 flex-col overflow-hidden rounded-2xl border border-orange-400/35 bg-[#1c1719]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-orange-400" />
                <span className="text-xs font-semibold text-white">AI Logic Flow</span>
              </div>
              <div className="flex items-center gap-1">
                {aiMessages.length > 0 && (
                  <button
                    type="button"
                    title="Clear conversation"
                    onClick={() => {
                      setAiMessages([]);
                      setAiError(null);
                    }}
                    className="rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close AI Flow sidebar"
                  onClick={() => setAiOpen(false)}
                  className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
              {aiMessages.length === 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] leading-relaxed text-white/60">
                    Describe the automation or logic you want. AI will wire triggers, conditions, API calls, variables, and navigation into this flow.
                  </p>
                  <div className="space-y-1.5 pt-1">
                    {[
                      'When the primary button is tapped, show a confirmation toast and navigate to the next screen',
                      'On screen load, call the API request; on success show the content, on error show a toast',
                      'Toggle a variable when tapped and update element visibility based on it',
                    ].map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => void handleAiGenerateFlow(suggestion)}
                        disabled={aiLoading}
                        className="w-full rounded-xl border border-white/10 bg-[#141012]/80 px-2.5 py-2 text-left text-[11px] leading-snug text-white/80 transition hover:border-orange-400/40 hover:bg-white/5 disabled:opacity-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                aiMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-4 bg-orange-600/25 text-orange-100 border border-orange-400/30'
                        : 'mr-4 bg-white/5 text-stone-200 border border-white/10'
                    }`}
                  >
                    {msg.content}
                  </div>
                ))
              )}
              {aiLoading && (
                <div className="mr-4 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/70">
                  <LoaderCircle size={13} className="animate-spin text-orange-400" />
                  <span>Generating logic flow...</span>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 p-3 space-y-2.5">
              {aiError && (
                <p role="alert" className="rounded-lg border border-rose-400/30 bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-200">
                  {aiError}
                </p>
              )}
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-white/75">
                <input
                  type="checkbox"
                  checked={aiAutoApply}
                  onChange={(e) => setAiAutoApply(e.target.checked)}
                  className="accent-orange-500"
                />
                Auto-update app on generate
              </label>
              <form
                className="flex flex-col gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAiGenerateFlow();
                }}
              >
                <textarea
                  aria-label="AI logic flow prompt"
                  autoFocus
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleAiGenerateFlow();
                    }
                  }}
                  placeholder="Describe your logic flow..."
                  disabled={aiLoading}
                  className="w-full resize-none rounded-xl border border-white/15 bg-[#130f11] px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-orange-400 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={aiLoading || !aiPrompt.trim()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-orange-500 disabled:opacity-50"
                >
                  {aiLoading ? <LoaderCircle size={13} className="animate-spin" /> : <Wand2 size={13} />}
                  {aiLoading ? 'Generating...' : 'Generate Flow'}
                </button>
              </form>
            </div>
          </aside>
        )}
      </div>

      {/* Draggable Floating Phone (Pick from screen OR Live Style Preview OR Live Test Flow) */}
      {(pickingBlock || testingPhone || (liveStylePreview && selectedBlock?.kind === 'style')) && (() => {
        const isPick = Boolean(pickingBlock);
        const isLiveStyle = !isPick && !testingPhone && liveStylePreview && selectedBlock?.kind === 'style';
        const currentScreenId = isPick ? pickingScreenId : testScreenId;
        const currentScreen = project.screens.find((s) => s.id === currentScreenId) ?? project.screens[0];

        const liveStyleOverride: Record<string, Record<string, unknown>> = {};
        const liveStylePatch = isLiveStyle && selectedBlock ? parseStylePatch(selectedBlock.b) : {};
        if (isLiveStyle && selectedBlock?.a) {
          liveStyleOverride[selectedBlock.a] = liveStylePatch;
        }

        const renderedRoot = currentScreen
          ? isPick
            ? currentScreen.root
            : isLiveStyle
              ? applyTestVisuals(currentScreen.root, {}, liveStyleOverride)
              : applyTestVisuals(currentScreen.root, testHidden, testStyles)
          : null;

        const handleLiveStyleElementClick = (event: MouseEvent<HTMLDivElement>) => {
          event.stopPropagation();
          if (!selectedBlock) return;
          const target = event.target instanceof Element ? event.target : null;
          const hit = target?.closest(`[id^="${EDITOR_ID_PREFIX}"]`);
          if (!hit) return;
          const pickedId = nodeIdFromDomId(hit.id);
          if (pickedId) {
            patch(selectedBlock.id, { a: pickedId });
            useEditorStore.getState().selectNode(pickedId);
          }
        };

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
                ) : isLiveStyle ? (
                  <Palette size={14} className="shrink-0 text-rose-400" />
                ) : (
                  <Play size={13} className="shrink-0 text-lime-300" />
                )}
                <span>
                  {isPick
                    ? (pickHint ?? 'Drag to move • Tap any element')
                    : isLiveStyle
                      ? 'Live style preview • Locked to selected element'
                      : (activeBlock ? 'Running flow on screen...' : 'Drag to move • Tap wired elements or Replay')}
                </span>
                {!isPick && !isLiveStyle && (
                  <button
                    type="button"
                    onClick={() => run()}
                    className="rounded-full border border-lime-300/40 bg-lime-400/15 px-2 py-0.5 text-[11px] font-medium text-lime-200 hover:bg-lime-400/25"
                  >
                    Replay
                  </button>
                )}
                {!isLiveStyle && project.screens.length > 1 && (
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
                  onClick={() => (isPick ? (setPickingForBlockId(null), setPickHint(null)) : isLiveStyle ? setLiveStylePreview(false) : stopTest())}
                  className="rounded-full p-0.5 text-white/70 hover:bg-white/15 hover:text-white"
                >
                  <X size={13} />
                </button>
              </div>

              <div className="flex items-start gap-3">
                <div
                  className="relative origin-top"
                  style={{
                    transform: 'scale(0.72)',
                    marginBottom: `-${Math.round(viewportHeight * 0.28)}px`,
                    marginRight: `-${Math.round(viewportWidth * 0.28)}px`,
                  }}
                >
                  <PhoneFrame width={viewportWidth} height={viewportHeight} deviceType={deviceType}>
                    <div
                      className={`relative flex flex-1 flex-col ${isLiveStyle ? 'cursor-default' : 'cursor-pointer'}`}
                      onClick={isPick ? handleScreenElementClick : isLiveStyle ? undefined : (e) => handleTestTap(e, 'onPress')}
                      onDoubleClick={isPick || isLiveStyle ? undefined : (e) => handleTestTap(e, 'onDoublePress')}
                    >
                      {renderedRoot ? (
                        <NodeRenderer
                          node={renderedRoot}
                          editor={{ selectedId: isPick ? (pickingBlock?.a || null) : isLiveStyle ? (selectedBlock?.a || null) : testHighlightId }}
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

                {isLiveStyle && selectedBlock && (
                  <aside className="glass-sidebar flex max-h-[540px] w-80 shrink-0 flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#1c1719]/95 shadow-2xl backdrop-blur-md">
                    <div className="flex h-10 shrink-0 items-center justify-between border-b border-white/10 px-3">
                      <span className="text-xs font-semibold text-white">Inspector</span>
                      <button
                        type="button"
                        onClick={() => setLiveStylePreview(false)}
                        className="rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
                        aria-label="Close inspector"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <div ref={liveInspectorScrollRef} className="smooth-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
                      <div className="min-h-full">
                        <ContextualInspector />
                      </div>
                    </div>
                  </aside>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
