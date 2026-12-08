import { useEffect, useState } from 'react';
import type { Project } from '@dhoop/schema';
import { useEditorStore, type ActionResult } from '../store';
import { Field, Segmented, TextField } from '../../ui/primitives';

const inputClass = 'w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100';
const codeClass = `${inputClass} min-h-28 font-mono text-xs`;

type FoundationPatch = Partial<Pick<Project, 'metadata' | 'designTokens' | 'variables' | 'navigation' | 'assets' | 'customCode'>>;

function JsonEditor({ label, value, onCommit }: { label: string; value: unknown; onCommit: (value: unknown) => ActionResult }) {
  const [draft, setDraft] = useState(() => JSON.stringify(value ?? {}, null, 2));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setDraft(JSON.stringify(value ?? {}, null, 2)), [value]);

  const commit = () => {
    try {
      const parsed: unknown = JSON.parse(draft);
      const result = onCommit(parsed);
      setError(result.ok ? null : result.error);
    } catch {
      setError('Enter valid JSON before leaving this field.');
    }
  };

  return (
    <Field label={label} error={error}>
      <textarea aria-label={label} className={codeClass} value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={commit} />
    </Field>
  );
}

export function FoundationPanel() {
  const project = useEditorStore((state) => state.project);
  const updateProjectFoundation = useEditorStore((state) => state.updateProjectFoundation);
  const metadata = project.metadata ?? { description: '', versionName: '1.0.0', versionCode: 1, packageName: 'com.dhoop.app' };
  const navigation = project.navigation ?? { mode: 'stack' as const, routes: [], deepLinks: {} };
  const [notice, setNotice] = useState<string | null>(null);

  const patch = (value: FoundationPatch): ActionResult => {
    const result = updateProjectFoundation(value);
    setNotice(result.ok ? 'Updated project IR.' : result.error);
    return result;
  };

  return (
    <div className="space-y-4 p-3">
      <div>
        <h2 className="text-sm font-semibold text-stone-900">Project foundation</h2>
        <p className="mt-1 text-xs leading-5 text-stone-500">These controls edit the same project IR used by preview, code generation, validation, and cloud persistence.</p>
      </div>

      <section className="border-b border-stone-200 pb-3">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">App metadata</h3>
        <Field label="Description">
          <TextField label="Description" value={metadata.description} multiline onChange={(description) => patch({ metadata: { ...metadata, description } })} />
        </Field>
        <Field label="Version name">
          <TextField label="Version name" value={metadata.versionName} onChange={(versionName) => patch({ metadata: { ...metadata, versionName } })} />
        </Field>
        <Field label="Android package name">
          <TextField label="Android package name" value={metadata.packageName} onChange={(packageName) => patch({ metadata: { ...metadata, packageName } })} />
        </Field>
        <Field label="Version code">
          <input aria-label="Version code" type="number" min={1} className={inputClass} value={metadata.versionCode} onChange={(event) => patch({ metadata: { ...metadata, versionCode: Math.max(1, Number(event.target.value)) } })} />
        </Field>
      </section>

      <section className="border-b border-stone-200 pb-3">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Navigation</h3>
        <Segmented
          label="Navigation mode"
          value={navigation.mode}
          options={[
            { value: 'stack', label: 'Stack', title: 'Stack navigation' },
            { value: 'tabs', label: 'Tabs', title: 'Bottom tab navigation' },
            { value: 'drawer', label: 'Drawer', title: 'Drawer navigation' },
            { value: 'modal', label: 'Modal', title: 'Modal navigation' },
          ]}
          onChange={(mode) => patch({ navigation: { ...navigation, mode } })}
        />
        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-stone-600" htmlFor="foundation-initial-screen">Initial screen</label>
          <select id="foundation-initial-screen" className={inputClass} value={navigation.initialScreenId ?? ''} onChange={(event) => patch({ navigation: { ...navigation, initialScreenId: event.target.value || undefined } })}>
            <option value="">First screen</option>
            {project.screens.map((screen) => <option key={screen.id} value={screen.id}>{screen.name}</option>)}
          </select>
        </div>
        <div className="mt-3">
          <JsonEditor label="Navigation routes JSON" value={navigation.routes} onCommit={(routes) => patch({ navigation: { ...navigation, routes: routes as typeof navigation.routes } })} />
        </div>
      </section>

      <JsonEditor label="Design tokens JSON" value={project.designTokens ?? { colors: {}, spacing: {}, radii: {}, typography: {} }} onCommit={(designTokens) => patch({ designTokens: designTokens as Project['designTokens'] })} />
      <JsonEditor label="Project variables JSON" value={project.variables ?? []} onCommit={(variables) => patch({ variables: variables as Project['variables'] })} />
      <JsonEditor label="Assets JSON" value={project.assets ?? []} onCommit={(assets) => patch({ assets: assets as Project['assets'] })} />
      <JsonEditor label="Custom code declarations JSON" value={project.customCode ?? { components: {}, actions: {}, dependencies: {} }} onCommit={(customCode) => patch({ customCode: customCode as Project['customCode'] })} />
      {notice && <p role="status" className="rounded-lg bg-orange-50 px-3 py-2 text-xs text-orange-800">{notice}</p>}
    </div>
  );
}
