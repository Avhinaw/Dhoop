import { useState } from 'react';
import {
  getComponent,
  locateNode,
  styleFields,
  styleGroups,
  type Node,
  type PropertyField,
  type Screen,
} from '@dhoop/schema';
import { FieldInput } from './FieldInput';
import { useEditorStore } from './store';

export function PropertyPanel() {
  const project = useEditorStore((s) => s.project);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const found = selectedId === null ? undefined : locateNode(project, selectedId);

  if (!found) {
    return <p className="text-sm text-neutral-500">Select a component in the preview or tree to edit it.</p>;
  }
  return (
    <NodeProperties
      key={found.node.id}
      node={found.node}
      isRoot={found.parent === null}
      screens={project.screens}
      activeScreenId={activeScreenId}
    />
  );
}

function NodeProperties({
  node,
  isRoot,
  screens,
  activeScreenId,
}: {
  node: Node;
  isRoot: boolean;
  screens: Screen[];
  activeScreenId: string;
}) {
  const updateProps = useEditorStore((s) => s.updateProps);
  const updateStyle = useEditorStore((s) => s.updateStyle);
  const deleteNode = useEditorStore((s) => s.deleteNode);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [navigationError, setNavigationError] = useState<string | null>(null);
  const def = getComponent(node.type);
  const canNavigate = node.type === 'Button' || node.type === 'Pressable';
  const navigateTo = typeof node.props.navigateTo === 'string' ? node.props.navigateTo : '';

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
          className="rounded border border-red-300 px-2 py-1 text-xs font-medium text-red-700 enabled:hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Delete
        </button>
      </div>
      {deleteError && (
        <p role="alert" className="mb-2 text-xs text-red-600">
          {deleteError}
        </p>
      )}

      {def && def.fields.length > 0 && (
        <section className="mb-3">
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">Props</h3>
          {def.fields.map(propField)}
        </section>
      )}

      {canNavigate && (
        <section className="mb-3 text-xs text-neutral-600">
          <label htmlFor="navigation-target" className="mb-0.5 block">Navigate to</label>
          <select
            id="navigation-target"
            aria-label="Navigate to"
            className="w-full rounded border border-neutral-300 bg-white px-2 py-1 text-sm"
            value={navigateTo}
            onChange={(event) => {
              const result = updateProps(node.id, { navigateTo: event.target.value || undefined });
              setNavigationError(result.ok ? null : result.error);
            }}
          >
            <option value="">No navigation</option>
            {screens
              .filter((screen) => screen.id !== activeScreenId)
              .map((screen) => (
                <option key={screen.id} value={screen.id}>{screen.name}</option>
              ))}
          </select>
          {navigationError && <p role="alert" className="mt-1 text-red-600">{navigationError}</p>}
        </section>
      )}

      {styleGroups.map((group) => {
        const fields = styleFields.filter((f) => f.group === group);
        const hasValues = fields.some((f) => node.style[f.key] !== undefined);
        return (
          <details key={group} open={hasValues} className="mb-2 rounded border border-neutral-200 p-2">
            <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-neutral-500">
              {group}
            </summary>
            <div className="mt-2">
              {fields.map((field) => (
                <FieldInput
                  key={field.key}
                  label={field.label}
                  kind={field.kind}
                  options={field.kind === 'select' ? field.options : undefined}
                  value={node.style[field.key]}
                  onCommit={(value) => updateStyle(node.id, { [field.key]: value })}
                />
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}
