import { useState } from 'react';
import {
  getComponent,
  locateNode,
  styleFields,
  styleGroups,
  type ApiVisibilityCondition,
  type Node,
  type PropertyField,
} from '@dhoop/schema';
import { FieldInput } from './FieldInput';
import { BorderControl } from './BorderControl';
import { useEditorStore } from './store';

const EMPTY_API_REQUESTS: NonNullable<ReturnType<typeof useEditorStore.getState>['project']['apiRequests']> = [];

export function PropertyPanel() {
  const project = useEditorStore((s) => s.project);
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const found = selectedId === null ? undefined : locateNode(project, selectedId);

  if (!found) {
    return <p className="text-sm text-neutral-500">Select a component in the preview or tree to edit it.</p>;
  }
  return (
    <NodeProperties key={found.node.id} node={found.node} isRoot={found.parent === null} />
  );
}

function NodeProperties({ node, isRoot }: { node: Node; isRoot: boolean }) {
  const apiRequests = useEditorStore((s) => s.project.apiRequests ?? EMPTY_API_REQUESTS);
  const updateProps = useEditorStore((s) => s.updateProps);
  const updateStyle = useEditorStore((s) => s.updateStyle);
  const setVisibilityCondition = useEditorStore((s) => s.setVisibilityCondition);
  const deleteNode = useEditorStore((s) => s.deleteNode);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [conditionError, setConditionError] = useState<string | null>(null);
  const def = getComponent(node.type);
  const condition = node.visibilityCondition;
  const updateCondition = (patch: Partial<ApiVisibilityCondition>) => {
    if (!condition) return;
    const result = setVisibilityCondition(node.id, { ...condition, ...patch });
    setConditionError(result.ok ? null : result.error);
  };

  const propField = (field: PropertyField) => (
    <FieldInput
      key={field.key}
      label={field.label}
      kind={field.kind}
      options={field.kind === 'select' ? field.options : undefined}
      value={node.props[field.key]}
      onCommit={(value) => updateProps(node.id, { [field.key]: value })}
    />
  );

  return (
    <div>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-neutral-800">{def?.label ?? node.type}</div>
          <div className="font-mono text-xs text-neutral-500">{node.id}</div>
        </div>
        <button
          type="button"
          disabled={isRoot}
          title={isRoot ? "A screen's root can't be deleted" : undefined}
          onClick={() => {
            const result = deleteNode(node.id);
            setDeleteError(result.ok ? null : result.error);
          }}
          className="cursor-pointer rounded border border-red-300 px-2 py-1 text-xs font-medium text-red-700 transition-transform duration-200 ease-out enabled:hover:scale-105 enabled:hover:shadow-sm active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Delete
        </button>
      </div>
      {deleteError && (
        <p role="alert" className="mb-2 text-xs text-red-600">
          {deleteError}
        </p>
      )}

      {def && def.fields.length > 0 && (() => {
        const regularFields = def.fields.filter((f) => f.kind !== 'boolean');
        const booleanFields = def.fields.filter((f) => f.kind === 'boolean');
        return (
          <section className="mb-3">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500">Props</h3>
            {regularFields.map(propField)}
            {booleanFields.length === 1 && booleanFields[0] && propField(booleanFields[0])}
            {booleanFields.length > 1 && (
              <div className="mt-2">
                <div className="mb-1 text-[11px] font-medium text-neutral-500">Options</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {booleanFields.map((field) => {
                    const active = node.props[field.key] === true;
                    return (
                      <button
                        key={field.key}
                        type="button"
                        role="switch"
                        aria-checked={active}
                        onClick={() => updateProps(node.id, { [field.key]: !active })}
                        className={`glass-option-chip flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-medium transition-all duration-150 ${
                          active
                            ? 'border-orange-500 bg-orange-50 text-orange-800 shadow-xs'
                            : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full transition-colors ${
                            active ? 'bg-orange-500' : 'bg-stone-300'
                          }`}
                        />
                        <span className="truncate">{field.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      <section className="mb-3 rounded border border-neutral-200 p-2">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
          Conditional visibility
        </h3>
        <label className="mb-2 block text-xs text-neutral-600">
          Show when API data matches
          <select
            aria-label="Visibility API request"
            className="mt-1 w-full rounded border border-neutral-300 bg-white px-2 py-1 text-sm transition-all duration-200 ease-out hover:scale-[1.01]"
            value={condition?.requestId ?? ''}
            onChange={(event) => {
              const requestId = event.target.value;
              const result = setVisibilityCondition(
                node.id,
                requestId ? { requestId, path: '$', operator: 'exists' } : null,
              );
              setConditionError(result.ok ? null : result.error);
            }}
          >
            <option value="">Always show</option>
            {apiRequests.map((request) => (
              <option key={request.id} value={request.id}>{request.name}</option>
            ))}
          </select>
        </label>
        {condition ? (
          <>
            <label className="mb-2 block text-xs text-neutral-600">
              Response path
              <input
                aria-label="Visibility API path"
                className="mt-1 w-full rounded border border-neutral-300 bg-white px-2 py-1 font-mono text-sm transition-all duration-200 ease-out hover:scale-[1.01]"
                value={condition.path}
                onChange={(event) => updateCondition({ path: event.target.value })}
                placeholder="$.user.active"
              />
            </label>
            <label className="mb-2 block text-xs text-neutral-600">
              Condition
              <select
                aria-label="Visibility condition"
                className="mt-1 w-full rounded border border-neutral-300 bg-white px-2 py-1 text-sm transition-all duration-200 ease-out hover:scale-[1.01]"
                value={condition.operator}
                onChange={(event) =>
                  updateCondition({ operator: event.target.value as ApiVisibilityCondition['operator'] })
                }
              >
                <option value="exists">Has a value</option>
                <option value="notExists">Has no value</option>
                <option value="isEmpty">Is empty</option>
                <option value="isNotEmpty">Is not empty</option>
                <option value="equals">Equals</option>
                <option value="notEquals">Does not equal</option>
                <option value="contains">Contains</option>
                <option value="greaterThan">Is greater than</option>
                <option value="lessThan">Is less than</option>
              </select>
            </label>
            {['equals', 'notEquals', 'contains', 'greaterThan', 'lessThan'].includes(condition.operator) && (
              <label className="mb-2 block text-xs text-neutral-600">
                Compare to
                <input
                  aria-label="Visibility comparison value"
                  className="mt-1 w-full rounded border border-neutral-300 bg-white px-2 py-1 text-sm transition-all duration-200 ease-out hover:scale-[1.01]"
                  value={condition.value ?? ''}
                  onChange={(event) => updateCondition({ value: event.target.value })}
                />
              </label>
            )}
            <p className="text-[11px] leading-relaxed text-neutral-500">
              The element stays hidden until this request returns data that matches.
            </p>
          </>
        ) : apiRequests.length === 0 ? (
          <p className="text-[11px] text-neutral-500">Add an API request in the Data tab to use conditional visibility.</p>
        ) : null}
        {conditionError && <p role="alert" className="mt-2 text-xs text-red-600">{conditionError}</p>}
      </section>

      {styleGroups
        .filter((group) => group === 'Appearance' || group === 'Text')
        .map((group) => {
        const fields = styleFields.filter((f) => f.group === group);
        const hasValues = fields.some((f) => node.style[f.key] !== undefined);
        return (
          <details key={group} open={hasValues} className="mb-2 overflow-hidden rounded border border-neutral-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-sm">
            <summary className="w-full cursor-pointer select-none p-2 text-xs font-semibold uppercase tracking-wide text-neutral-500 transition-transform duration-200 ease-out hover:translate-x-1">
              {group}
            </summary>
            <div className="px-2 pb-2">
              {fields
                .filter(
                  (field) =>
                    group !== 'Appearance' ||
                    (field.key !== 'borderRadius' &&
                      field.key !== 'borderTopLeftRadius' &&
                      field.key !== 'borderTopRightRadius' &&
                      field.key !== 'borderBottomRightRadius' &&
                      field.key !== 'borderBottomLeftRadius' &&
                      field.key !== 'borderWidth' &&
                      field.key !== 'borderTopWidth' &&
                      field.key !== 'borderRightWidth' &&
                      field.key !== 'borderBottomWidth' &&
                      field.key !== 'borderLeftWidth' &&
                      field.key !== 'borderColor'),
                )
                .map((field) => (
                  <FieldInput
                    key={field.key}
                    label={field.label}
                    kind={field.kind}
                    options={field.kind === 'select' ? field.options : undefined}
                    value={node.style[field.key]}
                    onCommit={(value) => updateStyle(node.id, { [field.key]: value })}
                  />
                ))}
              {group === 'Appearance' && (
                <BorderControl
                  style={node.style}
                  onCommit={(patch) => updateStyle(node.id, patch)}
                />
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}
