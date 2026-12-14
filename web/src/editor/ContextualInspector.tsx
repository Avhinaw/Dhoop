import { useMemo, useState } from 'react';
import { locateNode, styleFields, type ApiRequest, type ApiVisibilityCondition, type Node, type NodeAnimation } from '@dhoop/schema';
import { TabBar, Field, TextField, useCommitError } from '../ui/primitives';
import { FieldInput } from './FieldInput';
import { DesignPanel } from './panels/DesignPanel';
import { PropertyPanel } from './PropertyPanel';
import { LogicPanel } from './panels/LogicPanel';
import { useEditorStore } from './store';

type InspectorTab = 'design' | 'layout' | 'logic' | 'actions' | 'conditions' | 'data' | 'animation' | 'advanced';
const TABS: readonly { value: InspectorTab; label: string }[] = [
  { value: 'design', label: 'Design' },
  { value: 'layout', label: 'Layout' },
  { value: 'logic', label: 'Logic' },
  { value: 'actions', label: 'Actions' },
  { value: 'conditions', label: 'Conditions' },
  { value: 'data', label: 'Data' },
  { value: 'animation', label: 'Animation' },
  { value: 'advanced', label: 'Advanced' },
];

const layoutFields = styleFields.filter((field) => ['Layout', 'Position', 'Spacing'].includes(field.group));
const EMPTY_REQUESTS: readonly ApiRequest[] = [];

export function ContextualInspector() {
  const project = useEditorStore((s) => s.project);
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const found = selectedId === null ? undefined : locateNode(project, selectedId);
  // Advanced preserves the pre-existing full inspector behavior for selected nodes.
  const [tab, setTab] = useState<InspectorTab>('advanced');

  return (
    <div className="min-w-0">
      {found && <TabBar label="Component inspector" tabs={TABS} value={tab} onChange={setTab} />}
      <div className="p-3">
        {!found ? <EmptyInspector /> : (
          <NodeInspector key={found.node.id} node={found.node} tab={tab} />
        )}
      </div>
    </div>
  );
}

function EmptyInspector() {
  return <p className="text-sm leading-relaxed text-stone-500">Select a component in the preview or tree to inspect its behavior.</p>;
}

function NodeInspector({ node, tab }: { node: Node; tab: InspectorTab }) {
  switch (tab) {
    case 'design': return <DesignPanel />;
    case 'layout': return <LayoutTab node={node} />;
    case 'logic': return <LogicPanel node={node} />;
    case 'actions': return <ActionsTab node={node} />;
    case 'conditions': return <ConditionsTab node={node} />;
    case 'data': return <DataTab node={node} />;
    case 'animation': return <AnimationTab node={node} />;
    case 'advanced': return <PropertyPanel />;
  }
}

function LayoutTab({ node }: { node: Node }) {
  const updateStyle = useEditorStore((s) => s.updateStyle);
  const updateResponsiveStyle = useEditorStore((s) => s.updateResponsiveStyle);
  const saveAsSymbol = useEditorStore((s) => s.saveAsSymbol);
  const [target, setTarget] = useState<'base' | 'tablet' | 'ios' | 'android' | 'web'>('base');
  const [symbolMsg, setSymbolMsg] = useState<string | null>(null);

  const activeStyle = target === 'base' ? node.style : (node.responsiveStyles?.[target] ?? {});
  const commit = (key: string, value: unknown) =>
    target === 'base'
      ? updateStyle(node.id, { [key]: value })
      : updateResponsiveStyle(node.id, target, { [key]: value });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <SectionTitle title="Layout" detail="Tune responsive and platform-specific layout values." />
        <button
          type="button"
          onClick={() => {
            const res = saveAsSymbol(node.id);
            setSymbolMsg(res.ok ? 'Saved as reusable Symbol.' : res.error);
          }}
          className="shrink-0 cursor-pointer rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 transition-transform duration-200 ease-out hover:scale-[1.03] active:scale-95"
        >
          Save as Symbol
        </button>
      </div>
      {symbolMsg && <p className="mb-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-700">{symbolMsg}</p>}
      <div className="mb-3 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Style target">
        {(['base', 'tablet', 'ios', 'android', 'web'] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={target === item}
            onClick={() => setTarget(item)}
            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition-transform duration-200 ease-out hover:scale-105 active:scale-95 ${
              target === item ? 'bg-orange-100 text-orange-800' : 'bg-stone-100 text-stone-600'
            }`}
          >
            {item}
          </button>
        ))}
      </div>
      {layoutFields.map((field) => (
        <FieldInput
          key={`${target}:${field.key}`}
          label={field.label}
          kind={field.kind}
          options={field.kind === 'select' ? field.options : undefined}
          value={activeStyle[field.key]}
          onCommit={(value) => commit(field.key, value)}
        />
      ))}
    </div>
  );
}

function ActionsTab({ node }: { node: Node }) {
  const project = useEditorStore((s) => s.project);
  const updateProps = useEditorStore((s) => s.updateProps);
  const updateApiRequest = useEditorStore((s) => s.updateApiRequest);
  const [error, report] = useCommitError();
  const requests = project.apiRequests ?? EMPTY_REQUESTS;
  const request = requests.find((item) => item.trigger === 'press' && item.triggerNodeId === node.id);
  const eligible = node.type === 'Button' || node.type === 'Pressable';
  return (
    <div>
      <SectionTitle title="Press actions" detail="Connect navigation or an API request to this interactive component." />
      <Field label="Navigate to" error={error}>
        <select aria-label="Action navigate to" className={selectClass} value={typeof node.props.navigateTo === 'string' ? node.props.navigateTo : ''} onChange={(event) => report(updateProps(node.id, { navigateTo: event.target.value || undefined }))}>
          <option value="">No navigation</option>
          {project.screens.filter((screen) => screen.id !== project.screens[0]?.id).map((screen) => <option key={screen.id} value={screen.id}>{screen.name}</option>)}
        </select>
      </Field>
      {eligible ? (
        <Field label="API request on press">
          <select aria-label="Action API request" className={selectClass} value={request?.id ?? ''} onChange={(event) => {
            const next = requests.find((item) => item.id === event.target.value);
            if (next) report(updateApiRequest({ ...next, trigger: 'press', triggerNodeId: node.id }));
            else if (request) report(updateApiRequest({ ...request, trigger: 'manual', triggerNodeId: undefined }));
          }}>
            <option value="">No API request</option>
            {requests.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.method}</option>)}
          </select>
        </Field>
      ) : <p className="text-xs text-stone-500">Actions are available for Button and Pressable components.</p>}
    </div>
  );
}

function ConditionsTab({ node }: { node: Node }) {
  const requests = useEditorStore((s) => s.project.apiRequests ?? EMPTY_REQUESTS);
  const setVisibilityCondition = useEditorStore((s) => s.setVisibilityCondition);
  const [error, report] = useCommitError();
  const condition = node.visibilityCondition;
  const patch = (next: ApiVisibilityCondition) => report(setVisibilityCondition(node.id, next));
  return (
    <div>
      <SectionTitle title="Conditional visibility" detail="Show this component only when API data matches." />
      <Field label="Request" error={error}>
        <select aria-label="Condition API request" className={selectClass} value={condition?.requestId ?? ''} onChange={(event) => {
          const requestId = event.target.value;
          report(setVisibilityCondition(node.id, requestId ? { requestId, path: '$', operator: 'exists' } : null));
        }}>
          <option value="">Always visible</option>
          {requests.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </Field>
      {condition && <>
        <Field label="Response path"><TextField label="Response path" value={condition.path} onChange={(value) => patch({ ...condition, path: value })} /></Field>
        <Field label="Operator"><select aria-label="Condition operator" className={selectClass} value={condition.operator} onChange={(event) => patch({ ...condition, operator: event.target.value as ApiVisibilityCondition['operator'] })}><option value="exists">Has a value</option><option value="notExists">Has no value</option><option value="isEmpty">Is empty</option><option value="isNotEmpty">Is not empty</option><option value="equals">Equals</option><option value="notEquals">Does not equal</option><option value="contains">Contains</option><option value="greaterThan">Greater than</option><option value="lessThan">Less than</option></select></Field>
        {['equals', 'notEquals', 'contains', 'greaterThan', 'lessThan'].includes(condition.operator) && <Field label="Compare to"><TextField label="Compare to" value={condition.value ?? ''} onChange={(value) => patch({ ...condition, value })} /></Field>}
      </>}
    </div>
  );
}

function DataTab({ node }: { node: Node }) {
  const requests = useEditorStore((s) => s.project.apiRequests ?? EMPTY_REQUESTS);
  const bindApiData = useEditorStore((s) => s.bindApiData);
  const [property, setProperty] = useState(Object.keys(node.bindings ?? {})[0] ?? 'text');
  const binding = node.bindings?.[property];
  const request = useMemo(() => requests.find((item) => item.id === binding?.requestId), [binding?.requestId, requests]);
  return (
    <div>
      <SectionTitle title="Node data binding" detail="Bind a component property to a request response path." />
      <Field label="Property"><TextField label="Property" value={property} onChange={setProperty} /></Field>
      <Field label="Request">
        <select aria-label="Binding API request" className={selectClass} value={binding?.requestId ?? ''} onChange={(event) => bindApiData(node.id, property, event.target.value ? { requestId: event.target.value, path: binding?.path ?? '$' } : null)}>
          <option value="">No binding</option>
          {requests.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </Field>
      {binding && <Field label="Response path"><TextField label="Response path" value={binding.path} onChange={(path) => bindApiData(node.id, property, { requestId: binding.requestId, path })} /></Field>}
      {binding && <p className="text-[11px] text-stone-500">{request ? `Reads ${request.name}` : 'Request not found'}</p>}
    </div>
  );
}

function AnimationTab({ node }: { node: Node }) {
  const updateAnimation = useEditorStore((s) => s.updateAnimation);
  const animation: NodeAnimation = node.animation ?? { preset: 'none', trigger: 'onLoad', duration: 300, delay: 0, repeat: 0, easing: 'easeOut' };
  const set = <K extends keyof NodeAnimation>(key: K, value: NodeAnimation[K]) => updateAnimation(node.id, { ...animation, [key]: value });
  return (
    <div>
      <SectionTitle title="Animation" detail="Store a portable animation declaration for preview and native codegen." />
      <Field label="Preset"><select aria-label="Animation preset" className={selectClass} value={animation.preset} onChange={(event) => set('preset', event.target.value as NodeAnimation['preset'])}><option value="none">None</option><option value="fade">Fade</option><option value="slide">Slide</option><option value="scale">Scale</option><option value="rotate">Rotate</option><option value="spring">Spring</option></select></Field>
      <Field label="Trigger"><select aria-label="Animation trigger" className={selectClass} value={animation.trigger} onChange={(event) => set('trigger', event.target.value as NodeAnimation['trigger'])}><option value="onLoad">On load</option><option value="onPress">On press</option><option value="onFocus">On focus</option><option value="onVisible">When visible</option></select></Field>
      <NumberField label="Duration (ms)" value={animation.duration} onChange={(value) => set('duration', value)} />
      <NumberField label="Delay (ms)" value={animation.delay} onChange={(value) => set('delay', value)} />
      <NumberField label="Repeat" value={animation.repeat} onChange={(value) => set('repeat', value)} />
      <Field label="Easing"><select aria-label="Animation easing" className={selectClass} value={animation.easing} onChange={(event) => set('easing', event.target.value as NodeAnimation['easing'])}><option value="linear">Linear</option><option value="easeIn">Ease in</option><option value="easeOut">Ease out</option><option value="easeInOut">Ease in-out</option></select></Field>
      {animation.preset !== 'none' && <button type="button" className="mt-1 cursor-pointer rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 transition-transform duration-200 ease-out hover:scale-[1.03] active:scale-95" onClick={() => updateAnimation(node.id, null)}>Clear animation</button>}
    </div>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <Field label={label}><input aria-label={label} type="number" min={0} className={inputClass} value={value} onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))} /></Field>;
}

function SectionTitle({ title, detail }: { title: string; detail: string }) {
  return <div className="mb-4"><h2 className="text-sm font-semibold text-stone-900">{title}</h2><p className="mt-1 text-xs leading-relaxed text-stone-500">{detail}</p></div>;
}

const inputClass = 'w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 transition-all duration-200 ease-out hover:scale-[1.01] focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100';
const selectClass = inputClass;
