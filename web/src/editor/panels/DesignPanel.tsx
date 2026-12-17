import type { ReactNode } from 'react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Columns3, Italic, Rows3 } from 'lucide-react';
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
import { FontFamilyPicker } from '../FontFamilyPicker';
import { BorderControl } from '../BorderControl';
import { BoxSpacingControl } from '../SidesControl';
import { metaFor } from '../componentMeta';
import { useEditorStore, type ActionResult } from '../store';

type Target = 'style' | 'prop';

type Control =
  | { kind: 'segmented'; target: Target; key: string; label: string; fallback?: string; options: SegmentedOption<string>[] }
  | { kind: 'slider'; target: Target; key: string; label: string; min: number; max: number; step: number; fallback: number }
  | { kind: 'color'; target: Target; key: string; label: string }
  | { kind: 'font'; target: Target; key: string; label: string }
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
  'backgroundGradientStart',
  'backgroundGradientEnd',
  'backgroundGradientDirection',
  'borderRadius',
  'borderWidth',
  'borderColor',
  'opacity',
];
const COMMON_STYLE_FIELDS = styleFields.filter((field) => COMMON_STYLE_KEYS.includes(field.key));
const TEXT_STYLE_FIELDS = styleFields.filter((field) => field.group === 'Text');
const TEXT_CAPABLE_TYPES = new Set(['Text', 'TextInput', 'Button']);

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
    { kind: 'font', target: 'style', key: 'fontFamily', label: 'Font' },
    { kind: 'slider', target: 'style', key: 'fontSize', label: 'Size', min: 10, max: 60, step: 1, fallback: 16 },
    {
      kind: 'segmented',
      target: 'style',
      key: 'fontWeight',
      label: 'Weight',
      fallback: 'normal',
      options: [
        { value: 'normal', title: 'Regular', label: 'Regular' },
        { value: '500', title: 'Medium', label: 'Med' },
        { value: '600', title: 'Semibold', label: 'Semi' },
        { value: 'bold', title: 'Bold', label: 'Bold' },
      ],
    },
    {
      kind: 'segmented',
      target: 'style',
      key: 'fontStyle',
      label: 'Style',
      fallback: 'normal',
      options: [
        { value: 'normal', title: 'Normal', label: 'Normal' },
        { value: 'italic', title: 'Italic', label: <>{icon(Italic)} Italic</> },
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
        { value: 'justify', title: 'Text justify', label: icon(AlignJustify) },
      ],
    },
  ],
  Button: [
    { kind: 'text', target: 'prop', key: 'title', label: 'Label' },
    { kind: 'color', target: 'prop', key: 'color', label: 'Color' },
  ],
  LinearGradient: [
    { kind: 'color', target: 'prop', key: 'startColor', label: 'Start color' },
    { kind: 'color', target: 'prop', key: 'endColor', label: 'End color' },
    {
      kind: 'segmented',
      target: 'prop',
      key: 'direction',
      label: 'Direction',
      fallback: 'diagonal',
      options: [
        { value: 'vertical', title: 'Top to bottom', label: 'Vertical' },
        { value: 'horizontal', title: 'Left to right', label: 'Horizontal' },
        { value: 'diagonal', title: 'Diagonal', label: 'Diagonal' },
      ],
    },
    { kind: 'slider', target: 'style', key: 'borderRadius', label: 'Radius', min: 0, max: 32, step: 2, fallback: 16 },
    { kind: 'slider', target: 'style', key: 'padding', label: 'Padding', min: 0, max: 40, step: 2, fallback: 20 },
  ],
  ProgressBar: [
    { kind: 'slider', target: 'prop', key: 'progress', label: 'Progress (%)', min: 0, max: 100, step: 1, fallback: 65 },
    { kind: 'color', target: 'prop', key: 'color', label: 'Fill color' },
    { kind: 'color', target: 'prop', key: 'trackColor', label: 'Track color' },
    { kind: 'slider', target: 'prop', key: 'height', label: 'Height', min: 4, max: 24, step: 2, fallback: 8 },
  ],
  Avatar: [
    { kind: 'text', target: 'prop', key: 'initials', label: 'Initials' },
    { kind: 'text', target: 'prop', key: 'source', label: 'Image URL' },
    { kind: 'slider', target: 'prop', key: 'size', label: 'Size', min: 24, max: 96, step: 4, fallback: 44 },
    { kind: 'color', target: 'prop', key: 'backgroundColor', label: 'Fallback color' },
  ],
};

const GRADIENT_PRESETS: readonly { name: string; startColor: string; endColor: string }[] = [
  { name: 'Aurora', startColor: '#6d4aff', endColor: '#ec4899' },
  { name: 'Ocean', startColor: '#0ea5e9', endColor: '#2563eb' },
  { name: 'Sunset', startColor: '#f97316', endColor: '#e11d48' },
  { name: 'Emerald', startColor: '#10b981', endColor: '#0d9488' },
  { name: 'Midnight', startColor: '#1e1b4b', endColor: '#4c1d95' },
];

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
  const project = useEditorStore((s) => s.project);
  const updateProps = useEditorStore((s) => s.updateProps);
  const updateStyle = useEditorStore((s) => s.updateStyle);
  const { label } = metaFor(node.type, getComponent(node.type)?.label);
  const specs = controls[node.type];
  const specStyleKeys = new Set(
    (specs ?? []).filter((spec) => spec.target === 'style').map((spec) => spec.key),
  );
  const remainingStyleFields = COMMON_STYLE_FIELDS.filter((field) => !specStyleKeys.has(field.key));
  const remainingTextFields = TEXT_CAPABLE_TYPES.has(node.type)
    ? TEXT_STYLE_FIELDS.filter((field) => !specStyleKeys.has(field.key))
    : [];
  const hasTypographyValues = remainingTextFields.some((field) => node.style[field.key] !== undefined);
  const hasSpacingFields = remainingStyleFields.some((f) => f.key === 'padding' || f.key === 'margin');
  const hasBorderFields = remainingStyleFields.some(
    (f) => f.key === 'borderRadius' || f.key === 'borderWidth' || f.key === 'borderColor',
  );
  const nonGroupedStyleFields = remainingStyleFields.filter(
    (f) =>
      f.key !== 'padding' &&
      f.key !== 'margin' &&
      f.key !== 'borderRadius' &&
      f.key !== 'borderWidth' &&
      f.key !== 'borderColor',
  );
  const imageAssets = (project.assets ?? []).filter((a) => a.kind === 'image' || a.kind === 'icon');

  const commit = (target: Target, key: string, value: unknown): ActionResult =>
    target === 'style' ? updateStyle(node.id, { [key]: value }) : updateProps(node.id, { [key]: value });

  return (
    <div className="p-4">
      <div className="mb-4">
        <div className="text-sm font-semibold text-stone-900">{isRoot ? 'Screen' : label}</div>
        <div className="font-mono text-xs text-stone-400">{node.id}</div>
      </div>
      {node.type === 'LinearGradient' && (
        <div className="mb-4">
          <div className="mb-1.5 text-xs font-medium text-stone-600">Gradient presets</div>
          <div className="flex flex-wrap gap-1.5">
            {GRADIENT_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                title={preset.name}
                aria-label={`Apply ${preset.name} gradient`}
                onClick={() => updateProps(node.id, { startColor: preset.startColor, endColor: preset.endColor })}
                className="glass-color-swatch h-7 w-7 cursor-pointer rounded-lg border border-stone-200 shadow-sm transition-transform duration-200 ease-out hover:scale-115 hover:shadow-md active:scale-95"
                style={{ background: `linear-gradient(135deg, ${preset.startColor}, ${preset.endColor})` }}
              />
            ))}
          </div>
        </div>
      )}
      {(node.type === 'Image' || node.type === 'Avatar') && imageAssets.length > 0 && (
        <div className="mb-3">
          <label className="mb-1 block text-xs font-medium text-stone-600" htmlFor="design-asset-picker">
            Pick from Assets
          </label>
          <select
            id="design-asset-picker"
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 transition-all duration-200 ease-out hover:scale-[1.01]"
            value=""
            onChange={(e) => {
              if (e.target.value) updateProps(node.id, { source: e.target.value });
            }}
          >
            <option value="">Choose an uploaded asset...</option>
            {imageAssets.map((asset) => (
              <option key={asset.id} value={asset.uri}>
                {asset.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {specs ? (
        specs.map((spec) => <ControlView key={`${spec.target}:${spec.key}`} spec={spec} node={node} commit={commit} />)
      ) : (
        <Fallback node={node} commit={commit} />
      )}
      {(node.type === 'Button' || node.type === 'Pressable') && (
        <NavigationField node={node} screens={screens} activeScreenId={activeScreenId} />
      )}
      {node.type === 'Modal' && (
        <div className="mb-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-700">Visible by default</span>
            <input
              type="checkbox"
              aria-label="Modal visible by default"
              checked={node.props.visible !== false}
              onChange={(e) => updateProps(node.id, { visible: e.target.checked })}
            />
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-stone-500">
            Turn off to keep hidden until opened via <strong>Logic flow</strong> (Show/Hide element) or <strong>Properties → Logic</strong>.
          </p>
        </div>
      )}
      {remainingTextFields.length > 0 && (
        <details open={hasTypographyValues} className="mt-4 overflow-hidden rounded-xl border border-stone-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-sm">
          <summary className="w-full cursor-pointer select-none p-3 text-xs font-semibold text-stone-700 transition-transform duration-200 ease-out hover:translate-x-1">Typography</summary>
          <div className="px-3 pb-3">
            {remainingTextFields.map((field) => (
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
      )}
      <details className="mt-4 overflow-hidden rounded-xl border border-stone-200 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-sm">
        <summary className="w-full cursor-pointer select-none p-3 text-xs font-semibold text-stone-700 transition-transform duration-200 ease-out hover:translate-x-1">Size & appearance</summary>
        <div className="px-3 pb-3">
        <div className="mb-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-stone-600">Gradient presets</span>
            {(node.style.backgroundGradientStart || node.style.backgroundGradientEnd) && (
              <button
                type="button"
                onClick={() =>
                  updateStyle(node.id, {
                    backgroundGradientStart: undefined,
                    backgroundGradientEnd: undefined,
                    backgroundGradientDirection: undefined,
                  })
                }
                className="cursor-pointer text-[11px] font-medium text-stone-500 transition-transform duration-200 ease-out hover:scale-105 active:scale-95"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {GRADIENT_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                title={preset.name}
                aria-label={`Apply ${preset.name} background gradient`}
                onClick={() =>
                  updateStyle(node.id, {
                    backgroundGradientStart: preset.startColor,
                    backgroundGradientEnd: preset.endColor,
                    backgroundGradientDirection: node.style.backgroundGradientDirection ?? 'diagonal',
                  })
                }
                className="glass-color-swatch h-7 w-7 cursor-pointer rounded-lg border border-stone-200 shadow-sm transition-transform duration-200 ease-out hover:scale-115 hover:shadow-md active:scale-95"
                style={{ background: `linear-gradient(135deg, ${preset.startColor}, ${preset.endColor})` }}
              />
            ))}
          </div>
        </div>
        {nonGroupedStyleFields.map((field) => (
          <FieldInput
            key={field.key}
            label={field.label}
            kind={field.kind}
            options={field.kind === 'select' ? field.options : undefined}
            value={node.style[field.key]}
            onCommit={(value) => updateStyle(node.id, { [field.key]: value })}
          />
        ))}
        {hasSpacingFields && (
          <BoxSpacingControl
            style={node.style}
            onCommit={(patch) => updateStyle(node.id, patch)}
          />
        )}
        {hasBorderFields && (
          <BorderControl
            style={node.style}
            showRadius={!specStyleKeys.has('borderRadius')}
            onCommit={(patch) => updateStyle(node.id, patch)}
          />
        )}
        </div>
      </details>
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
        className="w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900 transition-all duration-200 ease-out hover:scale-[1.01]"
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
    case 'font':
      control = <FontFamilyPicker label={spec.label} value={typeof value === 'string' ? value : undefined} onChange={set} />;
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
  const canClear = spec.target === 'style' && spec.kind !== 'color' && value !== undefined;
  return (
    <div className="mb-4">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="text-xs font-medium text-stone-600">{spec.label}</div>
        {canClear && (
          <button
            type="button"
            aria-label={`Clear ${spec.label}`}
            onClick={() => set(undefined)}
            className="cursor-pointer text-[11px] font-medium text-stone-400 transition-transform duration-200 ease-out hover:scale-105 active:scale-95"
          >
            Clear
          </button>
        )}
      </div>
      {control}
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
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
