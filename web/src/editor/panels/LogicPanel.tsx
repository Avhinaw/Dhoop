import { useState } from 'react';
import type { ConditionalBehavior, LogicAction, LogicActionType, LogicTrigger, Node } from '@dhoop/schema';
import { Field, TextField } from '../../ui/primitives';
import { useEditorStore } from '../store';

const inputClass = 'w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100';
const selectClass = inputClass;

function id(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function LogicPanel({ node }: { node: Node }) {
  const project = useEditorStore((s) => s.project);
  const updateLogic = useEditorStore((s) => s.updateLogic);
  const [error, setError] = useState<string | null>(null);
  const actions = node.actions ?? [];
  const behaviors = node.conditionalBehaviors ?? [];
  const commit = (nextActions: LogicAction[], nextBehaviors: ConditionalBehavior[]) => {
    const result = updateLogic(node.id, nextActions, nextBehaviors);
    setError(result.ok ? null : result.error);
  };
  const addAction = () => {
    const target = project.screens.find((screen) => screen.id !== project.screens[0]?.id)?.id;
    commit([...actions, target
      ? { id: id('action'), type: 'navigate', trigger: 'onPress', screenId: target }
      : { id: id('action'), type: 'showMessage', trigger: 'onPress', message: 'Action completed' }], behaviors);
  };
  const addBehavior = () => {
    const request = project.apiRequests?.[0];
    if (!request) {
      setError('Create an API request before adding a conditional behavior.');
      return;
    }
    commit(actions, [...behaviors, {
      id: id('behavior'),
      condition: { requestId: request.id, path: '$', operator: 'exists' },
      actions: [{ id: id('action'), type: 'showMessage', trigger: 'onPress', message: 'Condition matched' }],
    }]);
  };

  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-sm font-semibold text-stone-900">Logic Studio</h2>
        <p className="mt-1 text-xs leading-relaxed text-stone-500">Compose node actions and conditional behavior branches. Changes are saved into the project IR and support undo/redo.</p>
      </header>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{error}</p>}
      <section className="rounded-xl border border-stone-200 p-3">
        <div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Actions</h3><button type="button" onClick={addAction} className="rounded-lg bg-orange-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-orange-700">Add action</button></div>
        {actions.length === 0 ? <p className="text-xs text-stone-500">No direct actions configured.</p> : actions.map((action, index) => <ActionEditor key={action.id} action={action} project={project} onChange={(next) => commit(actions.map((item, i) => i === index ? next : item), behaviors)} onRemove={() => commit(actions.filter((_, i) => i !== index), behaviors)} />)}
      </section>
      <section className="rounded-xl border border-stone-200 p-3">
        <div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Conditional behaviors</h3><button type="button" onClick={addBehavior} className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100">Add condition</button></div>
        {behaviors.length === 0 ? <p className="text-xs text-stone-500">No conditional branches configured.</p> : behaviors.map((behavior, index) => <BehaviorEditor key={behavior.id} behavior={behavior} project={project} onChange={(next) => commit(actions, behaviors.map((item, i) => i === index ? next : item))} onRemove={() => commit(actions, behaviors.filter((_, i) => i !== index))} />)}
      </section>
    </div>
  );
}

function ActionEditor({ action, project, onChange, onRemove }: { action: LogicAction; project: ReturnType<typeof useEditorStore.getState>['project']; onChange: (action: LogicAction) => void; onRemove: () => void }) {
  const allElements = project.screens.flatMap((screen) => {
    const walk = (n: Node): Node[] => [n, ...n.children.flatMap(walk)];
    return walk(screen.root).slice(1).map((n) => ({
      id: n.id,
      label: `${screen.name}: [${n.type}] ${String(n.props.title ?? n.props.text ?? n.id)}`,
    }));
  });

  return <div className="mb-3 space-y-2 rounded-lg bg-stone-50 p-2 last:mb-0">
    <div className="flex gap-2"><select aria-label={`Action type ${action.id}`} className={selectClass} value={action.type} onChange={(event) => onChange({ ...action, type: event.target.value as LogicActionType })}><option value="navigate">Navigate</option><option value="apiRequest">Run API request</option><option value="setVariable">Set variable</option><option value="showMessage">Show message</option><option value="setVisibility">Show / Hide element</option><option value="setStyle">Change style</option></select><button type="button" aria-label="Remove action" onClick={onRemove} className="rounded-lg border border-red-200 px-2 text-xs text-red-600 hover:bg-red-50">Remove</button></div>
    <select aria-label={`Action trigger ${action.id}`} className={selectClass} value={action.trigger} onChange={(event) => onChange({ ...action, trigger: event.target.value as LogicTrigger })}><option value="onPress">On press</option><option value="onDoublePress">On double tap (2x)</option><option value="onLongPress">On long press</option><option value="onLoad">On load</option><option value="onChange">On change</option><option value="onFocus">On focus</option><option value="onSubmit">On submit</option></select>
    {action.type === 'navigate' && <select aria-label={`Action screen ${action.id}`} className={selectClass} value={action.screenId ?? ''} onChange={(event) => onChange({ ...action, screenId: event.target.value || undefined })}><option value="">Choose screen</option>{project.screens.map((screen) => <option key={screen.id} value={screen.id}>{screen.name}</option>)}</select>}
    {action.type === 'apiRequest' && <select aria-label={`Action request ${action.id}`} className={selectClass} value={action.requestId ?? ''} onChange={(event) => onChange({ ...action, requestId: event.target.value || undefined })}><option value="">Choose request</option>{(project.apiRequests ?? []).map((request) => <option key={request.id} value={request.id}>{request.name}</option>)}</select>}
    {action.type === 'setVariable' && <select aria-label={`Action variable ${action.id}`} className={selectClass} value={action.variableId ?? ''} onChange={(event) => onChange({ ...action, variableId: event.target.value || undefined })}><option value="">Choose variable</option>{(project.variables ?? []).map((variable) => <option key={variable.id} value={variable.id}>{variable.name}</option>)}</select>}
    {action.type === 'showMessage' && <Field label="Message"><TextField label={`Action message ${action.id}`} value={action.message ?? ''} onChange={(message) => onChange({ ...action, message })} /></Field>}
    {action.type === 'setVariable' && <Field label="Value"><input aria-label={`Action value ${action.id}`} className={inputClass} value={typeof action.value === 'string' ? action.value : ''} onChange={(event) => onChange({ ...action, value: event.target.value })} /></Field>}
    {action.type === 'setVisibility' && (
      <>
        <select aria-label={`Target element ${action.id}`} className={selectClass} value={action.targetNodeId ?? ''} onChange={(event) => onChange({ ...action, targetNodeId: event.target.value || undefined })}>
          <option value="">Choose element (e.g. Modal)</option>
          {allElements.map((el) => <option key={el.id} value={el.id}>{el.label}</option>)}
        </select>
        <select aria-label={`Visibility ${action.id}`} className={selectClass} value={action.visible === false ? 'hide' : 'show'} onChange={(event) => onChange({ ...action, visible: event.target.value === 'show' })}>
          <option value="show">Show element</option>
          <option value="hide">Hide element</option>
        </select>
      </>
    )}
  </div>;
}

function BehaviorEditor({ behavior, project, onChange, onRemove }: { behavior: ConditionalBehavior; project: ReturnType<typeof useEditorStore.getState>['project']; onChange: (behavior: ConditionalBehavior) => void; onRemove: () => void }) {
  const action = behavior.actions[0];
  return <div className="mb-3 space-y-2 rounded-lg bg-stone-50 p-2 last:mb-0">
    <div className="flex items-center justify-between"><span className="text-xs font-medium text-stone-700">When API data matches</span><button type="button" onClick={onRemove} className="text-xs text-red-600 hover:underline">Remove</button></div>
    <select aria-label={`Behavior request ${behavior.id}`} className={selectClass} value={behavior.condition.requestId ?? ''} onChange={(event) => onChange({ ...behavior, condition: { ...behavior.condition, requestId: event.target.value } })}>{(project.apiRequests ?? []).map((request) => <option key={request.id} value={request.id}>{request.name}</option>)}</select>
    <TextField label={`Behavior path ${behavior.id}`} value={behavior.condition.path ?? ''} onChange={(path) => onChange({ ...behavior, condition: { ...behavior.condition, path } })} />
    <select aria-label={`Behavior operator ${behavior.id}`} className={selectClass} value={behavior.condition.operator} onChange={(event) => onChange({ ...behavior, condition: { ...behavior.condition, operator: event.target.value as typeof behavior.condition.operator } })}><option value="exists">Exists</option><option value="notExists">Does not exist</option><option value="equals">Equals</option><option value="notEquals">Does not equal</option><option value="contains">Contains</option><option value="greaterThan">Greater than</option><option value="lessThan">Less than</option></select>
    {['equals', 'notEquals', 'contains', 'greaterThan', 'lessThan'].includes(behavior.condition.operator) && <TextField label={`Behavior value ${behavior.id}`} value={behavior.condition.value ?? ''} onChange={(value) => onChange({ ...behavior, condition: { ...behavior.condition, value } })} />}
    {action && <ActionEditor action={action} project={project} onChange={(next) => onChange({ ...behavior, actions: [next, ...behavior.actions.slice(1)] })} onRemove={() => onChange({ ...behavior, actions: behavior.actions.slice(1) })} />}
  </div>;
}
