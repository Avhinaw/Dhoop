import { useEffect, useState } from 'react';
import { Archive, ArrowLeft, Download, FolderKanban, Hammer, Layers, LoaderCircle, Plus, Search, Settings, Sparkles, Trash2 } from 'lucide-react';
import dhoopLogo from '../assets/Dhoop Builder Sunset Logo_withou.webp';
import { FoundationPanel } from './panels/FoundationPanel';
import {
  apiRequest,
  downloadBuild,
  downloadProjectZip,
  projectPath,
  type BuildRecord,
  type ProjectData,
  type ProjectSummary,
} from './cloudApi';
import { useCloudStore } from './cloudStore';
import { useEditorStore } from './store';
import { buildCommerceTemplate, type FullAppTemplate } from './templates/commerceApp';
import { buildMiniCommerceTemplate } from './templates/miniCommerceApp';
import { buildSocialTemplate } from './templates/socialApp';

export type DashboardTab = 'projects' | 'templates' | 'builds' | 'project';

export function WorkspaceDashboard({
  initialTab = 'projects',
  onBackToEditor,
  onOpenAuth,
  onOpenBuild,
}: {
  initialTab?: DashboardTab;
  onBackToEditor: () => void;
  onOpenAuth: () => void;
  onOpenBuild: () => void;
}) {
  const user = useCloudStore((s) => s.user);
  const [tab, setTab] = useState<DashboardTab>(initialTab);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [builds, setBuilds] = useState<BuildRecord[]>([]);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      const [projRes, buildRes] = await Promise.all([
        apiRequest<{ items: ProjectSummary[] }>(
          `/projects?page=1&limit=50&sort=updatedAt&order=desc${search ? `&search=${encodeURIComponent(search)}` : ''}`,
        ),
        apiRequest<BuildRecord[]>('/builds'),
      ]);
      setProjects(projRes.items);
      setBuilds(buildRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workspace data.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [user, search]);

  const openProjectInEditor = async (summary: ProjectSummary) => {
    setBusy(true);
    try {
      const data = await apiRequest<ProjectData>(`${projectPath(summary.id)}/data`);
      useEditorStore.getState().replaceProject({
        schemaVersion: data.schemaVersion,
        name: summary.name,
        screens: data.screens,
        theme: data.theme ?? 'light',
        apiRequests: data.apiRequests ?? [],
        metadata: data.metadata,
        designTokens: data.designTokens,
        variables: data.variables,
        navigation: data.navigation,
        assets: data.assets,
        customCode: data.customCode,
      });
      useCloudStore.getState().setActiveProject({
        id: summary.id,
        name: summary.name,
        revision: data.revision ?? summary.revision,
      });
      onBackToEditor();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open project.');
    } finally {
      setBusy(false);
    }
  };

  const buildProject = (summary: ProjectSummary) => {
    useCloudStore.getState().setActiveProject({
      id: summary.id,
      name: summary.name,
      revision: summary.revision,
    });
    onOpenBuild();
  };

  const exportZip = async (summary: ProjectSummary) => {
    setBusy(true);
    try {
      const blob = await downloadProjectZip(summary.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${summary.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'dhoop-app'}-expo.zip`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setBusy(false);
    }
  };

  const deleteProject = async (summary: ProjectSummary) => {
    if (!window.confirm(`Delete "${summary.name}"?`)) return;
    setBusy(true);
    try {
      await apiRequest<void>(projectPath(summary.id), { method: 'DELETE' });
      setProjects((list) => list.filter((p) => p.id !== summary.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const loadTemplate = (template: FullAppTemplate) => {
    useEditorStore.getState().replaceProject({ schemaVersion: 1, ...template });
    useCloudStore.getState().setActiveProject(null);
    onBackToEditor();
  };

  const useShopWaveTemplate = () => {
    loadTemplate(buildCommerceTemplate(['#f7f7fb', '#ffffff', '#16161d', '#6d4aff'], 'light'));
  };

  const useInstaVibeTemplate = () => {
    loadTemplate(buildSocialTemplate(['#f7f7fb', '#ffffff', '#16161d', '#dd2a7b'], 'light'));
  };

  const useMarketLiteTemplate = () => {
    loadTemplate(buildMiniCommerceTemplate(['#f7f7fb', '#ffffff', '#16161d', '#10b981'], 'light'));
  };

  return (
    <div className="flex h-full flex-col bg-stone-50 text-stone-900">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-stone-200 bg-white px-6">
        <div className="flex items-center gap-4">
          <img src={dhoopLogo} alt="Dhoop logo" className="h-9 w-auto max-w-[140px] shrink-0 rounded-md object-contain" />
          <button
            type="button"
            onClick={onBackToEditor}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to Editor
          </button>
          <nav className="flex gap-1" aria-label="Workspace sections">
            {(
              [
                { id: 'projects', label: 'Projects', icon: FolderKanban },
                { id: 'templates', label: 'Templates', icon: Layers },
                { id: 'builds', label: 'Builds', icon: Hammer },
                { id: 'project', label: 'Project Settings', icon: Settings },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === id ? 'bg-orange-100 text-orange-800' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {label}
              </button>
            ))}
          </nav>
        </div>
        {!user && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
          >
            Sign in
          </button>
        )}
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
              {error}
            </p>
          )}

          {tab === 'projects' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold">Your App Projects</h1>
                  <p className="text-xs text-stone-500">Open, export to Expo ZIP, or manage your cloud apps.</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-400" />
                    <input
                      aria-label="Search workspace projects"
                      placeholder="Search projects..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="rounded-lg border border-stone-300 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-orange-500"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={useShopWaveTemplate}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> New 12-Screen App
                  </button>
                </div>
              </div>

              {!user ? (
                <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
                  <p className="text-sm font-medium text-stone-800">Sign in to access your cloud projects.</p>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="mt-3 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700"
                  >
                    Sign in / Create account
                  </button>
                </div>
              ) : busy && projects.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-stone-500">
                  <LoaderCircle className="h-4 w-4 animate-spin" /> Loading projects...
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {projects.map((p) => (
                    <article key={p.id} className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                      <div>
                        <h2 className="truncate text-sm font-semibold text-stone-900">{p.name}</h2>
                        <p className="mt-1 text-xs text-stone-500">
                          {p.screenCount} screen{p.screenCount === 1 ? '' : 's'} · Rev {p.revision}
                        </p>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openProjectInEditor(p)}
                          className="rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-stone-800"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => void exportZip(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          <Archive className="h-3 w-3" /> Export ZIP
                        </button>
                        <button
                          type="button"
                          onClick={() => buildProject(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100"
                        >
                          <Download className="h-3 w-3" /> Build APK
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${p.name}`}
                          onClick={() => void deleteProject(p)}
                          className="ml-auto rounded-lg border border-red-200 px-2 py-1.5 text-xs text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'templates' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold">Starter App Templates</h1>
                <p className="text-xs text-stone-500">Launch a complete multi-screen app and customize every screen.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <article className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-5 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-orange-600" />
                    <span className="rounded-full bg-orange-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      12 Screens
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-stone-900">ShopWave Commerce</h2>
                  <p className="mt-1 text-xs text-stone-600">
                    Full-fledged mobile commerce app with onboarding, auth, catalog, search filters, product detail, reviews, cart, checkout, orders, and profile.
                  </p>
                  <button
                    type="button"
                    onClick={useShopWaveTemplate}
                    className="mt-4 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-700"
                  >
                    Use ShopWave Template
                  </button>
                </article>
                <article className="rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-50 to-white p-5 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-pink-600" />
                    <span className="rounded-full bg-pink-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      12 Screens
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-stone-900">InstaVibe Social</h2>
                  <p className="mt-1 text-xs text-stone-600">
                    Instagram-style social media app with stories, home feed, explore, reels, comments, DMs, post composer, notifications, saved, and profile.
                  </p>
                  <button
                    type="button"
                    onClick={useInstaVibeTemplate}
                    className="mt-4 rounded-lg bg-pink-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pink-700"
                  >
                    Use InstaVibe Template
                  </button>
                </article>
                <article className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      5 Screens · Live API
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-stone-900">MarketLite API Store</h2>
                  <p className="mt-1 text-xs text-stone-600">
                    5-screen e-commerce app wired to FakeStore public API with live product repeater, cart totals, validated checkout, and order history.
                  </p>
                  <button
                    type="button"
                    onClick={useMarketLiteTemplate}
                    className="mt-4 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Use MarketLite Template
                  </button>
                </article>
              </div>
            </div>
          )}

          {tab === 'builds' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold">Build History</h1>
                  <p className="text-xs text-stone-500">Android APK/AAB, iOS, and Web builds across your projects.</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenBuild}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
                >
                  <Download className="h-3.5 w-3.5" /> Build APK / Publish
                </button>
              </div>
              {builds.length === 0 ? (
                <p className="text-xs text-stone-500">No builds recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {builds.map((b) => (
                    <article key={b.id} className="flex items-center justify-between rounded-xl border border-stone-200 bg-white p-3.5">
                      <div>
                        <div className="text-sm font-semibold capitalize">{b.status.replace('_', ' ')}</div>
                        <div className="text-xs text-stone-500">
                          v{b.versionName} ({b.versionCode}) · {b.stage} · {new Date(b.createdAt).toLocaleString()}
                        </div>
                      </div>
                      {b.status === 'succeeded' && b.artifactFilename && (
                        <button
                          type="button"
                          onClick={() => void downloadBuild(b.id)}
                          className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
                        >
                          Download
                        </button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'project' && (
            <div className="rounded-2xl border border-stone-200 bg-white p-2 shadow-sm">
              <FoundationPanel />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
