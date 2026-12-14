import { useEffect, useState, type ChangeEvent } from 'react';
import { KeyRound, Plus, Trash2, Upload } from 'lucide-react';
import type { BaasConnector, DesignTokens, Project, ProjectAsset, ProjectVariable } from '@dhoop/schema';
import { listProjectSecrets, updateProjectSecrets } from '../cloudApi';
import { useCloudStore } from '../cloudStore';
import { useEditorStore, type ActionResult } from '../store';
import { Field, Segmented, TabBar, TextField } from '../../ui/primitives';
import { CustomColorPicker } from '../../ui/CustomColorPicker';

const inputClass =
  'w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 transition-all duration-200 ease-out hover:scale-[1.01] focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100';
const smallBtn =
  'inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-medium text-stone-700 transition-transform duration-200 ease-out hover:scale-[1.03] active:scale-95';

type FoundationPatch = Partial<
  Pick<Project, 'metadata' | 'designTokens' | 'variables' | 'navigation' | 'assets' | 'customCode' | 'connectors'>
>;
type SectionTab = 'meta' | 'nav' | 'tokens' | 'vars' | 'assets' | 'backend' | 'code';

const SECTION_TABS: readonly { value: SectionTab; label: string }[] = [
  { value: 'meta', label: 'App' },
  { value: 'nav', label: 'Nav' },
  { value: 'tokens', label: 'Tokens' },
  { value: 'vars', label: 'Vars' },
  { value: 'assets', label: 'Assets' },
  { value: 'backend', label: 'Backend' },
  { value: 'code', label: 'Custom' },
];

export function FoundationPanel() {
  const project = useEditorStore((state) => state.project);
  const updateProjectFoundation = useEditorStore((state) => state.updateProjectFoundation);
  const metadata = project.metadata ?? {
    description: '',
    versionName: '1.0.0',
    versionCode: 1,
    packageName: 'com.dhoop.app',
  };
  const navigation = project.navigation ?? { mode: 'stack' as const, routes: [], deepLinks: {} };
  const designTokens: DesignTokens = project.designTokens ?? {
    colors: {},
    spacing: {},
    radii: {},
    typography: {},
  };
  const variables = project.variables ?? [];
  const assets = project.assets ?? [];
  const connectors = project.connectors ?? [];
  const customCode = project.customCode ?? { components: {}, actions: {}, dependencies: {} };

  const [tab, setTab] = useState<SectionTab>('meta');
  const [notice, setNotice] = useState<string | null>(null);

  const patch = (value: FoundationPatch): ActionResult => {
    const result = updateProjectFoundation(value);
    setNotice(result.ok ? null : result.error);
    return result;
  };

  return (
    <div className="space-y-3 p-3">
      <div>
        <h2 className="text-sm font-semibold text-stone-900">Project foundation</h2>
        <p className="mt-0.5 text-xs text-stone-500">
          Visual configuration for app metadata, navigation, tokens, state, assets, and custom code.
        </p>
      </div>

      <TabBar label="Foundation sections" tabs={SECTION_TABS} value={tab} onChange={setTab} />

      {notice && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {notice}
        </p>
      )}

      {tab === 'meta' && (
        <section className="space-y-2">
          <Field label="Description">
            <TextField
              label="Description"
              value={metadata.description}
              multiline
              onChange={(description) => patch({ metadata: { ...metadata, description } })}
            />
          </Field>
          <Field label="Version name">
            <TextField
              label="Version name"
              value={metadata.versionName}
              onChange={(versionName) => patch({ metadata: { ...metadata, versionName } })}
            />
          </Field>
          <Field label="Android package name">
            <TextField
              label="Android package name"
              value={metadata.packageName}
              onChange={(packageName) => patch({ metadata: { ...metadata, packageName } })}
            />
          </Field>
          <Field label="Version code">
            <input
              aria-label="Version code"
              type="number"
              min={1}
              className={inputClass}
              value={metadata.versionCode}
              onChange={(event) =>
                patch({ metadata: { ...metadata, versionCode: Math.max(1, Number(event.target.value) || 1) } })
              }
            />
          </Field>
        </section>
      )}

      {tab === 'nav' && (
        <section className="space-y-3">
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
          <div>
            <label className="mb-1 block text-xs font-medium text-stone-600" htmlFor="foundation-initial-screen">
              Initial screen
            </label>
            <select
              id="foundation-initial-screen"
              className={inputClass}
              value={navigation.initialScreenId ?? ''}
              onChange={(event) =>
                patch({ navigation: { ...navigation, initialScreenId: event.target.value || undefined } })
              }
            >
              <option value="">First screen</option>
              {project.screens.map((screen) => (
                <option key={screen.id} value={screen.id}>
                  {screen.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Routes & deep links</h3>
            {project.screens.map((screen) => {
              const route = navigation.routes.find((r) => r.screenId === screen.id) ?? {
                screenId: screen.id,
                path: `/${screen.id}`,
                protected: false,
              };
              const deepLink = navigation.deepLinks[screen.id] ?? '';
              const updateRoute = (next: Partial<typeof route>) => {
                const others = navigation.routes.filter((r) => r.screenId !== screen.id);
                patch({ navigation: { ...navigation, routes: [...others, { ...route, ...next }] } });
              };
              return (
                <div key={screen.id} className="space-y-1.5 rounded-xl border border-stone-200 bg-stone-50 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-800">{screen.name}</span>
                    <label className="flex items-center gap-1.5 text-[11px] text-stone-600">
                      <input
                        type="checkbox"
                        checked={route.protected}
                        onChange={(e) => updateRoute({ protected: e.target.checked })}
                      />
                      Protected
                    </label>
                  </div>
                  <input
                    aria-label={`Path for ${screen.name}`}
                    placeholder="/route-path"
                    className={inputClass}
                    value={route.path ?? ''}
                    onChange={(e) => updateRoute({ path: e.target.value || undefined })}
                  />
                  <input
                    aria-label={`Deep link for ${screen.name}`}
                    placeholder="app://screen"
                    className={inputClass}
                    value={deepLink}
                    onChange={(e) => {
                      const nextLinks = { ...navigation.deepLinks };
                      if (e.target.value.trim()) nextLinks[screen.id] = e.target.value.trim();
                      else delete nextLinks[screen.id];
                      patch({ navigation: { ...navigation, deepLinks: nextLinks } });
                    }}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tab === 'tokens' && (
        <TokensEditor tokens={designTokens} onChange={(next) => patch({ designTokens: next })} />
      )}

      {tab === 'vars' && (
        <VariablesEditor variables={variables} onChange={(next) => patch({ variables: next })} />
      )}

      {tab === 'assets' && (
        <AssetsManager assets={assets} onChange={(next) => patch({ assets: next })} />
      )}

      {tab === 'backend' && (
        <BackendStudio
          connectors={connectors}
          screens={project.screens}
          onChangeConnectors={(next) => patch({ connectors: next })}
        />
      )}

      {tab === 'code' && (
        <CustomCodeEditor customCode={customCode} onChange={(next) => patch({ customCode: next })} />
      )}
    </div>
  );
}

function TokensEditor({
  tokens,
  onChange,
}: {
  tokens: DesignTokens;
  onChange: (next: DesignTokens) => void;
}) {
  const [colorKey, setColorKey] = useState('');
  const [colorVal, setColorVal] = useState('#6d4aff');
  const [spaceKey, setSpaceKey] = useState('');
  const [spaceVal, setSpaceVal] = useState('16');

  return (
    <section className="space-y-4">
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Color tokens</h3>
        <div className="flex gap-1.5">
          <input
            aria-label="New color token name"
            placeholder="primary"
            className={inputClass}
            value={colorKey}
            onChange={(e) => setColorKey(e.target.value)}
          />
          <div className="flex items-center">
            <CustomColorPicker
              label="Token color"
              value={colorVal}
              ariaLabel="New color token value"
              onChange={setColorVal}
            />
          </div>
          <button
            type="button"
            className={smallBtn}
            onClick={() => {
              const key = colorKey.trim();
              if (!key) return;
              onChange({ ...tokens, colors: { ...tokens.colors, [key]: colorVal } });
              setColorKey('');
            }}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        {Object.entries(tokens.colors).map(([k, v]) => (
          <div key={k} className="flex items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5">
            <input
              type="color"
              aria-label={`Color ${k}`}
              value={/^#[0-9a-fA-F]{6}$/.test(v) ? v : '#6d4aff'}
              onChange={(e) => onChange({ ...tokens, colors: { ...tokens.colors, [k]: e.target.value } })}
              className="h-6 w-6 shrink-0 cursor-pointer rounded border border-stone-200"
            />
            <span className="flex-1 truncate font-mono text-xs text-stone-800">{k}</span>
            <span className="font-mono text-[11px] text-stone-500">{v}</span>
            <button
              type="button"
              aria-label={`Remove color ${k}`}
              onClick={() => {
                const next = { ...tokens.colors };
                delete next[k];
                onChange({ ...tokens, colors: next });
              }}
              className="text-stone-400 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Spacing tokens</h3>
        <div className="flex gap-1.5">
          <input
            aria-label="New spacing token name"
            placeholder="md"
            className={inputClass}
            value={spaceKey}
            onChange={(e) => setSpaceKey(e.target.value)}
          />
          <input
            aria-label="New spacing token value"
            type="number"
            min={0}
            className={`${inputClass} w-20`}
            value={spaceVal}
            onChange={(e) => setSpaceVal(e.target.value)}
          />
          <button
            type="button"
            className={smallBtn}
            onClick={() => {
              const key = spaceKey.trim();
              if (!key) return;
              onChange({ ...tokens, spacing: { ...tokens.spacing, [key]: Math.max(0, Number(spaceVal) || 0) } });
              setSpaceKey('');
            }}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        {Object.entries(tokens.spacing).map(([k, v]) => (
          <div key={k} className="flex items-center justify-between rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs">
            <span className="font-mono text-stone-800">{k}</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-stone-500">{v}px</span>
              <button
                type="button"
                aria-label={`Remove spacing ${k}`}
                onClick={() => {
                  const next = { ...tokens.spacing };
                  delete next[k];
                  onChange({ ...tokens, spacing: next });
                }}
                className="text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function VariablesEditor({
  variables,
  onChange,
}: {
  variables: ProjectVariable[];
  onChange: (next: ProjectVariable[]) => void;
}) {
  const addVariable = () => {
    const idx = variables.length + 1;
    onChange([
      ...variables,
      {
        id: `var_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        name: `Variable ${idx}`,
        scope: 'app',
        valueType: 'string',
        initialValue: '',
      },
    ]);
  };

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          State variables ({variables.length})
        </h3>
        <button type="button" className={smallBtn} onClick={addVariable}>
          <Plus className="h-3.5 w-3.5" /> Add variable
        </button>
      </div>
      {variables.length === 0 ? (
        <p className="text-xs text-stone-500">No variables yet. Add app, user, or persistent variables.</p>
      ) : (
        variables.map((variable, index) => (
          <div key={variable.id} className="space-y-1.5 rounded-xl border border-stone-200 bg-stone-50 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <input
                aria-label={`Variable name ${variable.id}`}
                className={inputClass}
                value={variable.name}
                onChange={(e) =>
                  onChange(variables.map((v, i) => (i === index ? { ...v, name: e.target.value } : v)))
                }
              />
              <button
                type="button"
                aria-label={`Remove variable ${variable.name}`}
                onClick={() => onChange(variables.filter((_, i) => i !== index))}
                className="text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label={`Variable scope ${variable.id}`}
                className={inputClass}
                value={variable.scope}
                onChange={(e) =>
                  onChange(
                    variables.map((v, i) =>
                      i === index ? { ...v, scope: e.target.value as ProjectVariable['scope'] } : v,
                    ),
                  )
                }
              >
                <option value="app">App</option>
                <option value="user">User</option>
                <option value="persistent">Persistent</option>
                <option value="temporary">Temporary</option>
              </select>
              <select
                aria-label={`Variable type ${variable.id}`}
                className={inputClass}
                value={variable.valueType}
                onChange={(e) =>
                  onChange(
                    variables.map((v, i) =>
                      i === index ? { ...v, valueType: e.target.value as ProjectVariable['valueType'] } : v,
                    ),
                  )
                }
              >
                <option value="string">String</option>
                <option value="number">Number</option>
                <option value="boolean">Boolean</option>
                <option value="object">Object</option>
                <option value="array">Array</option>
                <option value="null">Null</option>
              </select>
            </div>
            <input
              aria-label={`Variable initial value ${variable.id}`}
              placeholder="Initial value"
              className={inputClass}
              value={variable.initialValue === undefined ? '' : String(variable.initialValue)}
              onChange={(e) =>
                onChange(
                  variables.map((v, i) =>
                    i === index
                      ? {
                          ...v,
                          initialValue:
                            v.valueType === 'number'
                              ? Number(e.target.value) || 0
                              : v.valueType === 'boolean'
                                ? e.target.value === 'true'
                                : e.target.value,
                        }
                      : v,
                  ),
                )
              }
            />
          </div>
        ))
      )}
    </section>
  );
}

function AssetsManager({
  assets,
  onChange,
}: {
  assets: ProjectAsset[];
  onChange: (next: ProjectAsset[]) => void;
}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ProjectAsset['kind']>('image');
  const [uri, setUri] = useState('');

  const addAsset = () => {
    const trimmedUri = uri.trim();
    const trimmedName = name.trim() || `Asset ${assets.length + 1}`;
    if (!trimmedUri) return;
    onChange([
      ...assets,
      {
        id: `asset_${Date.now().toString(36)}`,
        name: trimmedName,
        kind,
        uri: trimmedUri,
      },
    ]);
    setName('');
    setUri('');
  };

  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange([
          ...assets,
          {
            id: `asset_${Date.now().toString(36)}`,
            name: file.name.slice(0, 100),
            kind: file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'image',
            uri: reader.result.slice(0, 2048),
          },
        ]);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Assets ({assets.length})</h3>
        <label className={`${smallBtn} cursor-pointer`}>
          <Upload className="h-3.5 w-3.5" />
          Upload
          <input type="file" accept="image/*,audio/*,video/*" className="hidden" onChange={handleFileUpload} />
        </label>
      </div>
      <div className="space-y-1.5 rounded-xl border border-stone-200 bg-stone-50 p-2.5">
        <div className="flex gap-1.5">
          <input
            aria-label="Asset name"
            placeholder="Hero banner"
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <select
            aria-label="Asset kind"
            className={`${inputClass} w-28`}
            value={kind}
            onChange={(e) => setKind(e.target.value as ProjectAsset['kind'])}
          >
            <option value="image">Image</option>
            <option value="icon">Icon</option>
            <option value="font">Font</option>
            <option value="lottie">Lottie</option>
            <option value="audio">Audio</option>
            <option value="video">Video</option>
          </select>
        </div>
        <div className="flex gap-1.5">
          <input
            aria-label="Asset URL"
            placeholder="https://..."
            className={inputClass}
            value={uri}
            onChange={(e) => setUri(e.target.value)}
          />
          <button type="button" className={smallBtn} onClick={addAsset}>
            Add
          </button>
        </div>
      </div>

      {assets.map((asset) => (
        <div key={asset.id} className="flex items-center gap-2.5 rounded-xl border border-stone-200 bg-white p-2">
          {asset.kind === 'image' || asset.kind === 'icon' ? (
            <img src={asset.uri} alt={asset.name} className="h-9 w-9 shrink-0 rounded-lg object-cover bg-stone-100" />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-[10px] font-semibold uppercase text-stone-500">
              {asset.kind}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-stone-800">{asset.name}</div>
            <div className="truncate text-[10px] text-stone-400">{asset.uri}</div>
          </div>
          <button
            type="button"
            aria-label={`Remove asset ${asset.name}`}
            onClick={() => onChange(assets.filter((a) => a.id !== asset.id))}
            className="text-stone-400 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </section>
  );
}

function BackendStudio({
  connectors,
  screens,
  onChangeConnectors,
}: {
  connectors: BaasConnector[];
  screens: Project['screens'];
  onChangeConnectors: (next: BaasConnector[]) => void;
}) {
  const activeProject = useCloudStore((s) => s.activeProject);
  const [secretKeys, setSecretKeys] = useState<string[]>([]);
  const [secretKey, setSecretKey] = useState('');
  const [secretVal, setSecretVal] = useState('');
  const [secretError, setSecretError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeProject) {
      setSecretKeys([]);
      return;
    }
    void listProjectSecrets(activeProject.id)
      .then((res) => setSecretKeys(res.keys))
      .catch((err) => setSecretError(err instanceof Error ? err.message : 'Could not load secrets'));
  }, [activeProject]);

  const saveSecret = async () => {
    if (!activeProject || !secretKey.trim() || !secretVal) return;
    setSecretError(null);
    try {
      const res = await updateProjectSecrets(activeProject.id, { [secretKey.trim()]: secretVal });
      setSecretKeys(res.keys);
      setSecretKey('');
      setSecretVal('');
    } catch (err) {
      setSecretError(err instanceof Error ? err.message : 'Could not save secret');
    }
  };

  const removeSecret = async (key: string) => {
    if (!activeProject) return;
    setSecretError(null);
    try {
      const res = await updateProjectSecrets(activeProject.id, { [key]: null });
      setSecretKeys(res.keys);
    } catch (err) {
      setSecretError(err instanceof Error ? err.message : 'Could not delete secret');
    }
  };

  const addConnector = (provider: BaasConnector['provider']) => {
    onChangeConnectors([
      ...connectors,
      {
        id: `conn_${Date.now().toString(36)}`,
        name: provider === 'supabase' ? 'Supabase' : provider === 'firebase' ? 'Firebase' : 'REST Auth',
        provider,
        baseUrl: '',
        authEnabled: true,
        loginScreenId: screens[0]?.id,
      },
    ]);
  };

  return (
    <section className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <KeyRound className="h-3.5 w-3.5 text-orange-600" aria-hidden />
          <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Server-side API Secrets</h3>
        </div>
        <p className="text-[11px] text-stone-500">
          Reference secrets in API headers or URLs as <code className="font-mono">{'{{secret:KEY}}'}</code>. Values stay on the server and are never exported to APKs.
        </p>
        {!activeProject ? (
          <p className="rounded-lg bg-stone-50 p-2 text-xs text-stone-500">
            Save or open a cloud project to manage server-side secrets.
          </p>
        ) : (
          <>
            {secretError && <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{secretError}</p>}
            <div className="flex gap-1.5">
              <input
                aria-label="Secret key"
                placeholder="OPENAI_KEY"
                className={inputClass}
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value)}
              />
              <input
                aria-label="Secret value"
                type="password"
                placeholder="sk-..."
                className={inputClass}
                value={secretVal}
                onChange={(e) => setSecretVal(e.target.value)}
              />
              <button type="button" className={smallBtn} onClick={() => void saveSecret()}>
                Save
              </button>
            </div>
            {secretKeys.map((key) => (
              <div key={key} className="flex items-center justify-between rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs">
                <span className="font-mono text-stone-800">{key}</span>
                <button
                  type="button"
                  aria-label={`Delete secret ${key}`}
                  onClick={() => void removeSecret(key)}
                  className="text-stone-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </>
        )}
      </div>

      <div className="space-y-2 border-t border-stone-200 pt-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Auth & BaaS Connectors</h3>
        <div className="flex flex-wrap gap-1.5">
          {(['supabase', 'firebase', 'rest'] as const).map((provider) => (
            <button key={provider} type="button" className={smallBtn} onClick={() => addConnector(provider)}>
              <Plus className="h-3 w-3" /> {provider}
            </button>
          ))}
        </div>
        {connectors.map((conn, index) => (
          <div key={conn.id} className="space-y-1.5 rounded-xl border border-stone-200 bg-stone-50 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <input
                aria-label={`Connector name ${conn.id}`}
                className={inputClass}
                value={conn.name}
                onChange={(e) =>
                  onChangeConnectors(connectors.map((c, i) => (i === index ? { ...c, name: e.target.value } : c)))
                }
              />
              <button
                type="button"
                aria-label={`Remove connector ${conn.name}`}
                onClick={() => onChangeConnectors(connectors.filter((_, i) => i !== index))}
                className="text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <input
              aria-label={`Connector URL ${conn.id}`}
              placeholder="https://xyz.supabase.co"
              className={inputClass}
              value={conn.baseUrl}
              onChange={(e) =>
                onChangeConnectors(connectors.map((c, i) => (i === index ? { ...c, baseUrl: e.target.value } : c)))
              }
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function CustomCodeEditor({
  customCode,
  onChange,
}: {
  customCode: NonNullable<Project['customCode']>;
  onChange: (next: NonNullable<Project['customCode']>) => void;
}) {
  const [depName, setDepName] = useState('');
  const [depVer, setDepVer] = useState('^1.0.0');
  const [compName, setCompName] = useState('');

  return (
    <section className="space-y-4">
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">npm dependencies</h3>
        <div className="flex gap-1.5">
          <input
            aria-label="Package name"
            placeholder="dayjs"
            className={inputClass}
            value={depName}
            onChange={(e) => setDepName(e.target.value)}
          />
          <input
            aria-label="Package version"
            placeholder="^1.11.0"
            className={`${inputClass} w-24`}
            value={depVer}
            onChange={(e) => setDepVer(e.target.value)}
          />
          <button
            type="button"
            className={smallBtn}
            onClick={() => {
              if (!depName.trim()) return;
              onChange({
                ...customCode,
                dependencies: { ...customCode.dependencies, [depName.trim()]: depVer.trim() || 'latest' },
              });
              setDepName('');
            }}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        {Object.entries(customCode.dependencies).map(([pkg, ver]) => (
          <div key={pkg} className="flex items-center justify-between rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs">
            <span className="font-mono text-stone-800">{pkg}</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-stone-500">{ver}</span>
              <button
                type="button"
                aria-label={`Remove dependency ${pkg}`}
                onClick={() => {
                  const next = { ...customCode.dependencies };
                  delete next[pkg];
                  onChange({ ...customCode, dependencies: next });
                }}
                className="text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Custom components</h3>
        <div className="flex gap-1.5">
          <input
            aria-label="Custom component name"
            placeholder="BadgeCard"
            className={inputClass}
            value={compName}
            onChange={(e) => setCompName(e.target.value)}
          />
          <button
            type="button"
            className={smallBtn}
            onClick={() => {
              const name = compName.trim();
              if (!name) return;
              onChange({
                ...customCode,
                components: {
                  ...customCode.components,
                  [name]: `export function ${name}() {\n  return null;\n}\n`,
                },
              });
              setCompName('');
            }}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        {Object.entries(customCode.components).map(([name, src]) => (
          <div key={name} className="space-y-1.5 rounded-xl border border-stone-200 p-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-stone-800">{name}.tsx</span>
              <button
                type="button"
                aria-label={`Remove component ${name}`}
                onClick={() => {
                  const next = { ...customCode.components };
                  delete next[name];
                  onChange({ ...customCode, components: next });
                }}
                className="text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <textarea
              aria-label={`Source for ${name}`}
              className={`${inputClass} min-h-24 font-mono text-xs`}
              value={src}
              onChange={(e) =>
                onChange({ ...customCode, components: { ...customCode.components, [name]: e.target.value } })
              }
            />
          </div>
        ))}
      </div>
    </section>
  );
}
