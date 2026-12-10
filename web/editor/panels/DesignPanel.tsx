import type { ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Columns3, Rows3 } from 'lucide-react';
import { getComponent, locateNode, styleFields, type Node, type Screen, type StyleField } from '@dhoop/schema';
import {
  ColorField,
  Field,
  Segmented,
  SliderField,
  TextField,
  useCommitError,
  type SegmentedOption,
} from '../../ui/primitives';
import { FieldInput } from '../FieldInput';
import { metaFor } from '../componentMeta';
import { useEditorStore, type ActionResult } from '../store';

type Target = 'style' | 'prop';

type Control =
  | { kind: 'segmented'; target: Target; key: string; label: string; fallback?: string; options: SegmentedOption<string>[] }
  | { kind: 'slider'; target: Target; key: string; label: string; min: number; max: number; step: number; fallback: number }
  | { kind: 'color'; target: Target; key: string; label: string }
  | { kind: 'text'; target: Target; key: string; label: string; multiline?: boolean };

const COMMON_STYLE_KEYS: readonly StyleField['key'][] = [
  'width',
  'height',
  'flex',
  'flexGrow',
  'alignSelf',
  'padding',
  'margin',
  'backgroundColor',
  'borderRadius',
  'borderWidth',
  'borderColor',
  'opacity',
];
const COMMON_STYLE_FIELDS = styleFields.filter((field) => COMMON_STYLE_KEYS.includes(field.key));

const icon = (Icon: typeof AlignLeft): ReactNode => <Icon className="h-3.5 w-3.5" aria-hidden />;

/**
 * The handful of controls most people need, per component. Components without an
 * entry fall back to their registry property fields.
 */
const controls: Record<string, readonly Control[]> = {
  View: [
    {
      kind: 'segmented',
      target: 'style',
      key: 'flexDirection',
      label: 'Layout',
      fallback: 'column',
      options: [
        { value: 'column', title: 'Stack', label: <>{icon(Rows3)} Stack</> },
        { value: 'row', title: 'Row', label: <>{icon(Columns3)} Row</> },
      ],
    },
    {
      kind: 'segmented',
      target: 'style',
      key: 'alignItems',
      label: 'Align',
      fallback: 'stretch',
      options: [
        { value: 'flex-start', title: 'Align start', label: 'Start' },
        { value: 'center', title: 'Align center', label: 'Center' },
        { value: 'flex-end', title: 'Align end', label: 'End' },
        { value: 'stretch', title: 'Align fill', label: 'Fill' },
      ],
    },
    {
      kind: 'segmented',
      target: 'style',
      key: 'justifyContent',
      label: 'Distribute',
      fallback: 'flex-start',
      options: [
        { value: 'flex-start', title: 'Distribute start', label: 'Start' },
        { value: 'center', title: 'Distribute center', label: 'Center' },
        { value: 'flex-end', title: 'Distribute end', label: 'End' },
        { value: 'space-between', title: 'Distribute spread', label: 'Spread' },
      ],
    },
    { kind: 'slider', target: 'style', key: 'gap', label: 'Gap', min: 0, max: 48, step: 2, fallback: 0 },
  ],
  Text: [
    { kind: 'text', target: 'prop', key: 'text', label: 'Content', multiline: true },
    { kind: 'slider', target: 'style', key: 'fontSize', label: 'Size', min: 10, max: 60, step: 1, fallback: 16 },
    {
      kind: 'segmented',
      target: 'style',
      key: 'fontWeight',
      label: 'Weight',
      fallback: 'normal',
      options: [
        { value: 'normal', title: 'Regular', label: 'Regular' },
        { value: 'bold', title: 'Bold', label: 'Bold' },
      ],
    },
    { kind: 'color', target: 'style', key: 'color', label: 'Color' },
    {
      kind: 'segmented',
      target: 'style',
      key: 'textAlign',
      label: 'Align',
      fallback: 'left',
      options: [
        { value: 'left', title: 'Text left', label: icon(AlignLeft) },
        { value: 'center', title: 'Text center', label: icon(AlignCenter) },
        { value: 'right', title: 'Text right', label: icon(AlignRight) },
      ],
    },
  ],
  Button: [
    { kind: 'text', target: 'prop', key: 'title', label: 'Label' },
    { kind: 'color', target: 'prop', key: 'color', label: 'Color' },
  ],
};

export function DesignPanel() {
  const project = useEditorStore((s) => s.project);
  const activeScreenId = useEditorStore((s) => s.activeScreenId);
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const found = selectedId === null ? undefined : locateNode(project, selectedId);

  if (!found) {
    return (
      <div className="p-5 text-sm leading-relaxed text-stone-500">
        <p className="mb-3 font-medium text-stone-700">Nothing selected</p>
        <ul className="list-disc space-y-1.5 pl-4">
          <li>Click anything on the canvas to edit it</li>
          <li>Drag elements and blocks in from the left</li>
          <li>Double-click text to type directly on the canvas</li>
          <li>Drag a selected element to move it</li>
        </ul>
      </div>
    );
  }
  return (
    <NodeDesign
      key={found.node.id}
      node={found.node}
      isRoot={found.parent === null}
      screens={project.screens}
      activeScreenId={activeScreenId}
    />
  );
}

function NodeDesign({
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
  const { label } = metaFor(node.type, getComponent(node.type)?.label);
  const specs = controls[node.type];

  const commit = (target: Target, key: string, value: unknown): ActionResult =>
    target === 'style' ? updateStyle(node.id, { [key]: value }) : updateProps(node.id, { [key]: value });

  return (
    <div className="p-4">
      <div className="mb-4">
        <div className="text-sm font-semibold text-stone-900">{isRoot ? 'Screen' : label}</div>
        <div className="font-mono text-xs text-stone-400">{node.id}</div>
      </div>
      {specs ? (
        specs.map((spec) => <ControlView key={`${spec.target}:${spec.key}`} spec={spec} node={node} commit={commit} />)
      ) : (
        <Fallback node={node} commit={commit} />
      )}
      {(node.type === 'Button' || node.type === 'Pressable') && (
        <NavigationField node={node} screens={screens} activeScreenId={activeScreenId} />
      )}
      <section className="mt-4 border-t border-stone-200 pt-3">
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">Size & appearance</h3>
        <p className="mb-3 text-[11px] leading-relaxed text-stone-500">
          Width and height accept pixels or a percentage of the parent, so layouts can adapt across phone and tablet sizes.
        </p>
        {COMMON_STYLE_FIELDS.map((field) => (
          <FieldInput
            key={field.key}
            label={field.label}
            kind={field.kind}
            options={field.kind === 'select' ? field.options : undefined}
            value={node.style[field.key]}
            onCommit={(value) => updateStyle(node.id, { [field.key]: value })}
          />
        ))}
      </section>
    </div>
  );
}

function NavigationField({
  node,
  screens,
  activeScreenId,
}: {
  node: Node;
  screens: Screen[];
  activeScreenId: string;
}) {
  const updateProps = useEditorStore((s) => s.updateProps);
  const [error, report] = useCommitError();
  const value = typeof node.props.navigateTo === 'string' ? node.props.navigateTo : '';

  return (
    <Field label="Navigate to" error={error}>
      <select
        aria-label="Navigate to"
        className="w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900"
        value={value}
        onChange={(event) => report(updateProps(node.id, { navigateTo: event.target.value || undefined }))}
      >
        <option value="">No navigation</option>
        {screens
          .filter((screen) => screen.id !== activeScreenId)
          .map((screen) => (
            <option key={screen.id} value={screen.id}>{screen.name}</option>
          ))}
      </select>
    </Field>
  );
}

function ControlView({
  spec,
  node,
  commit,
}: {
  spec: Control;
  node: Node;
  commit: (target: Target, key: string, value: unknown) => ActionResult;
}) {
  const [error, report] = useCommitError();
  const source: Record<string, unknown> = spec.target === 'style' ? node.style : node.props;
  const value = source[spec.key];
  const set = (next: unknown) => report(commit(spec.target, spec.key, next));

  let control: ReactNode;
  switch (spec.kind) {
    case 'segmented':
      control = (
        <Segmented
          label={spec.label}
          value={typeof value === 'string' ? value : spec.fallback}
          options={spec.options}
          onChange={set}
        />
      );
      break;
    case 'slider':
      control = (
        <SliderField
          label={spec.label}
          value={typeof value === 'number' ? value : spec.fallback}
          min={spec.min}
          max={spec.max}
          step={spec.step}
          onChange={set}
        />
      );
      break;
    case 'color':
      control = <ColorField label={spec.label} value={typeof value === 'string' ? value : undefined} onChange={set} />;
      break;
    case 'text':
      control = (
        <TextField
          label={spec.label}
          multiline={spec.multiline}
          value={typeof value === 'string' ? value : ''}
          onChange={set}
        />
      );
      break;
  }
  return (
    <Field label={spec.label} error={error}>
      {control}
    </Field>
  );
}

/** Components with no curated controls still get their registry property fields. */
function Fallback({
  node,
  commit,
}: {
  node: Node;
  commit: (target: Target, key: string, value: unknown) => ActionResult;
}) {
  const def = getComponent(node.type);
  if (!def || def.fields.length === 0) {
    return <p className="text-sm text-stone-500">Nothing to edit here yet.</p>;
  }
  return (
    <>
      {def.fields.map((f) => (
        <FieldInput
          key={f.key}
          label={f.label}
          kind={f.kind}
          options={f.kind === 'select' ? f.options : undefined}
          value={node.props[f.key]}
          onCommit={(v) => commit('prop', f.key, v)}
        />
      ))}
    </>
  );
}
