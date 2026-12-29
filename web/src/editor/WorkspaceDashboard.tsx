import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Archive,
  ArrowLeft,
  Download,
  FolderKanban,
  Hammer,
  Layers,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import type { Project } from '@dhoop/schema';
import dhoopLogo from '../assets/Dhoop Builder Sunset Logo_withou.webp';
import { LoadingScreen } from '../ui/LoadingScreen';
import { useLocomotiveScroll } from '../ui/useLocomotiveScroll';
import {
  applyCloudProjectData,
  AuthForm,
  saveCurrentEditorAsCloudProject,
} from './CloudPanel';
import { FoundationPanel } from './panels/FoundationPanel';
import {
  apiRequest,
  clearSession,
  downloadBuild,
  downloadProjectZip,
  getRefreshToken,
  hasSavedSession,
  projectPath,
  saveSession,
  versionPath,
  type AuthTokens,
  type AuthUser,
  type BuildRecord,
  type ProjectData,
  type ProjectSummary,
  type ProjectVersion,
} from './cloudApi';
import { useCloudStore } from './cloudStore';
import { useEditorStore } from './store';
import { buildCommerceTemplate, type FullAppTemplate } from './templates/commerceApp';
import { buildMiniCommerceTemplate } from './templates/miniCommerceApp';
import { buildSocialTemplate } from './templates/socialApp';

export type DashboardTab = 'projects' | 'templates' | 'builds' | 'project' | 'account';

const fieldClass =
  'w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-xs text-stone-100 placeholder:text-stone-500 transition-colors duration-200 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20';
const buttonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs font-medium text-stone-200 transition-all duration-200 ease-out hover:bg-stone-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';
const primaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white transition-all duration-200 ease-out hover:bg-orange-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export function WorkspaceDashboard({
  initialTab = 'projects',
  onBackToEditor,
  onOpenBuild,
}: {
  initialTab?: DashboardTab;
  onBackToEditor: () => void;
  onOpenBuild: () => void;
}) {
  const user = useCloudStore((s) => s.user);
  const setUser = useCloudStore((s) => s.setUser);
  const activeProject = useCloudStore((s) => s.activeProject);
  const setActiveProject = useCloudStore((s) => s.setActiveProject);

  const [tab, setTab] = useState<DashboardTab>(initialTab);
  const mainScrollRef = useRef<HTMLElement>(null);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [builds, setBuilds] = useState<BuildRecord[]>([]);
  const [search, setSearch] = useState('');
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string>('Syncing workspace…');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [health, setHealth] = useState<string>('Checking API…');

  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  const [versionsFor, setVersionsFor] = useState<string | null>(null);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [versionDetails, setVersionDetails] = useState<
    Record<
      string,
      {
        screens: Project['screens'];
        schemaVersion: number;
        theme?: Project['theme'];
        apiRequests?: Project['apiRequests'];
      }
    >
  >({});

  useLocomotiveScroll(mainScrollRef, { resizeDeps: [projects.length, builds.length, versionsFor] }, [tab, Boolean(user)]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let mounted = true;
    void apiRequest<{ status: string; database: string }>('/health', { auth: false })
      .then((result) => {
        if (mounted) setHealth(`Live ${result.status}`);
      })
      .catch((issue) => {
        if (mounted) setHealth(messageOf(issue));
      });
    if (hasSavedSession()) {
      void apiRequest<AuthUser>('/users/me')
        .then((currentUser) => {
          if (!mounted) return;
          setUser(currentUser);
          setProfileName(currentUser.name);
        })
        .catch((issue) => {
          if (mounted) setError(messageOf(issue));
        });
    }
    return () => {
      mounted = false;
    };
  }, [setUser]);

  const loadData = async (query = search) => {
    if (!user) return;
    setBusy(true);
    setBusyLabel('Loading workspace projects…');
    setError(null);
    try {
      const [projRes, buildRes] = await Promise.all([
        apiRequest<{ items: ProjectSummary[] }>(
          `/projects?page=1&limit=100&sort=updatedAt&order=desc${query ? `&search=${encodeURIComponent(query)}` : ''}`,
        ),
        apiRequest<BuildRecord[]>('/builds'),
      ]);
      setProjects(projRes.items);
      setBuilds(buildRes);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [user, search]);

  const perform = async (action: () => Promise<void>, label = 'Working…') => {
    setBusy(true);
    setBusyLabel(label);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (issue) {
      setError(messageOf(issue));
    } finally {
      setBusy(false);
    }
  };

  const openProjectInEditor = async (summary: ProjectSummary) => {
    const data = await apiRequest<ProjectData>(`${projectPath(summary.id)}/data`);
    applyCloudProjectData(
      { id: summary.id, name: summary.name, revision: data.revision ?? summary.revision },
      data,
    );
    onBackToEditor();
  };

  const saveCurrentAsProject = async () => {
    const created = await saveCurrentEditorAsCloudProject(newName.trim() || undefined);
    setNewName('');
    setActiveProject({ id: created.id, name: created.name, revision: created.revision });
    await loadData();
    onBackToEditor();
  };

  const createBlankProject = async () => {
    const name = newName.trim();
    if (!name) throw new Error('Enter a project name.');
    const project = await apiRequest<ProjectSummary>('/projects', {
      method: 'POST',
      body: { name, schemaVersion: 1 },
    });
    setNewName('');
    const data = await apiRequest<ProjectData>(`${projectPath(project.id)}/data`);
    applyCloudProjectData(project, data);
    await loadData();
    onBackToEditor();
  };

  const renameProject = async (project: ProjectSummary) => {
    const name = window.prompt('New project name', project.name)?.trim();
    if (!name || name === project.name) return;
    await apiRequest<ProjectSummary>(projectPath(project.id), { method: 'PATCH', body: { name } });
    if (activeProject?.id === project.id) {
      const current = useEditorStore.getState().project;
      useEditorStore.getState().replaceProject({ ...current, name });
      useCloudStore.getState().updateActiveProject({ name });
    }
    await loadData();
  };

  const duplicateProject = async (project: ProjectSummary) => {
    await apiRequest<ProjectSummary>(`${projectPath(project.id)}/duplicate`, { method: 'POST', body: {} });
    await loadData();
  };

  const buildProject = (summary: ProjectSummary) => {
    setActiveProject({
      id: summary.id,
      name: summary.name,
      revision: summary.revision,
    });
    onOpenBuild();
  };

  const exportZip = async (summary: ProjectSummary) => {
    const blob = await downloadProjectZip(summary.id);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${summary.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'dhoop-app'}-expo.zip`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const deleteProject = async (summary: ProjectSummary) => {
    if (!window.confirm(`Permanently delete "${summary.name}" and all its versions?`)) return;
    await apiRequest<void>(projectPath(summary.id), { method: 'DELETE' });
    if (activeProject?.id === summary.id) setActiveProject(null);
    setProjects((list) => list.filter((p) => p.id !== summary.id));
  };

  const loadVersions = async (projectId: string) => {
    if (versionsFor === projectId) {
      setVersionsFor(null);
      return;
    }
    const result = await apiRequest<ProjectVersion[]>(versionPath(projectId));
    setVersionsFor(projectId);
    setVersions(result);
    setVersionDetails({});
  };

  const createVersion = async (project: ProjectSummary) => {
    const label = window.prompt('Snapshot name', `Revision ${project.revision}`) ?? '';
    if (!label.trim()) return;
    await apiRequest<ProjectVersion>(versionPath(project.id), { method: 'POST', body: { label } });
    const result = await apiRequest<ProjectVersion[]>(versionPath(project.id));
    setVersions(result);
  };

  const openVersion = async (project: ProjectSummary, version: ProjectVersion) => {
    const detail = await apiRequest<ProjectData>(versionPath(project.id, version.id));
    setVersionDetails((current) => ({ ...current, [version.id]: detail }));
  };

  const applyVersion = (project: ProjectSummary, version: ProjectVersion) => {
    const detail = versionDetails[version.id];
    if (!detail) return;
    applyCloudProjectData(
      { id: project.id, name: project.name, revision: activeProject?.revision ?? project.revision },
      detail,
    );
    useCloudStore.getState().setSaveMessage('Snapshot loaded into the editor; save to replace the current cloud data.');
    onBackToEditor();
  };

  const restoreVersion = async (project: ProjectSummary, version: ProjectVersion) => {
    if (!window.confirm(`Restore "${project.name}" to "${version.label || 'this snapshot'}"?`)) return;
    const restored = await apiRequest<ProjectSummary & ProjectData>(
      `${versionPath(project.id, version.id)}/restore`,
      { method: 'POST' },
    );
    applyCloudProjectData(restored, restored);
    await loadData();
    const result = await apiRequest<ProjectVersion[]>(versionPath(project.id));
    setVersions(result);
    setNotice('Snapshot restored.');
  };

  const removeVersion = async (project: ProjectSummary, version: ProjectVersion) => {
    if (!window.confirm(`Delete snapshot "${version.label || 'Untitled'}"?`)) return;
    await apiRequest<void>(versionPath(project.id, version.id), { method: 'DELETE' });
    const result = await apiRequest<ProjectVersion[]>(versionPath(project.id));
    setVersions(result);
  };

  const signOut = async (allDevices: boolean) => {
    if (allDevices) {
      await apiRequest<void>('/auth/logout-all', { method: 'POST' });
    } else {
      const refreshToken = getRefreshToken();
      if (refreshToken) {
        await apiRequest<void>('/auth/logout', { method: 'POST', auth: false, body: { refreshToken } });
      }
    }
    clearSession();
    setUser(null);
    setActiveProject(null);
    setProjects([]);
    setBuilds([]);
    setNotice(allDevices ? 'Signed out of all devices.' : 'Signed out.');
  };

  const updateProfile = async (event: FormEvent) => {
    event.preventDefault();
    const updated = await apiRequest<AuthUser>('/users/me', { method: 'PATCH', body: { name: profileName } });
    setUser(updated);
    setNotice('Profile updated.');
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    const tokens = await apiRequest<AuthTokens>('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    });
    saveSession(tokens);
    setUser(tokens.user);
    setCurrentPassword('');
    setNewPassword('');
    setNotice('Password changed. Other sessions have been signed out.');
  };

  const deleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    if (!window.confirm('Delete your account and all projects permanently? This cannot be undone.')) return;
    await apiRequest<void>('/users/me', { method: 'DELETE', body: { password: deletePassword } });
    clearSession();
    setUser(null);
    setActiveProject(null);
    setProjects([]);
    setBuilds([]);
    setNotice('Account deleted.');
  };

  const loadTemplate = (template: FullAppTemplate) => {
    useEditorStore.getState().replaceProject({ schemaVersion: 1, ...template });
    setActiveProject(null);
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
    <div data-editor-theme="dark" className="relative flex h-full flex-col bg-stone-950 text-stone-100">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-stone-900 px-4 py-2 lg:h-14 lg:flex-nowrap lg:px-6 lg:py-0">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 lg:flex-none lg:flex-nowrap lg:gap-4">
          <img src={dhoopLogo} alt="Dhoop logo" className="h-9 w-auto max-w-[140px] shrink-0 rounded-md object-contain" />
          <button
            type="button"
            onClick={onBackToEditor}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-medium text-stone-200 transition-all duration-200 ease-out hover:bg-stone-700 active:scale-[0.98]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to Editor
          </button>
          <nav className="smooth-scroll flex w-full gap-1 overflow-x-auto pb-1 lg:w-auto lg:overflow-visible lg:pb-0" aria-label="Workspace sections">
            {(
              [
                { id: 'projects', label: 'Projects', icon: FolderKanban },
                { id: 'templates', label: 'Templates', icon: Layers },
                { id: 'builds', label: 'Builds', icon: Hammer },
                { id: 'project', label: 'Project Settings', icon: Settings },
                { id: 'account', label: 'Account', icon: User },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-200 ease-out active:scale-[0.98] ${tab === id ? 'bg-orange-500/20 text-orange-300 shadow-sm' : 'text-stone-400 hover:bg-stone-800 hover:text-stone-100'
                  }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden text-[11px] text-stone-500 md:inline">{health}</span>
          {user ? (
            <button
              type="button"
              onClick={() => setTab('account')}
              className="hidden rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-300 hover:bg-stone-700 sm:inline"
            >
              {user.email}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTab('account')}
              className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700"
            >
              Sign in
            </button>
          )}
        </div>
      </header>

      <main ref={mainScrollRef} className="smooth-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div key={tab} className="animate-panel-enter mx-auto max-w-6xl space-y-6">
          {error && (
            <p role="alert" className="rounded-xl border border-red-800/60 bg-red-950/50 px-4 py-2.5 text-xs text-red-300">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-xl border border-emerald-800/60 bg-emerald-950/50 px-4 py-2.5 text-xs text-emerald-300">
              {notice}
            </p>
          )}

          {tab === 'projects' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-stone-100">Your App Projects</h1>
                  <p className="text-xs text-stone-400">
                    Open, export to Expo ZIP, snapshot versions, or manage your cloud apps.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
                  <label className="relative min-w-0 flex-1 sm:flex-none">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-500" />
                    <input
                      aria-label="Search workspace projects"
                      placeholder="Search projects..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full rounded-lg border border-stone-700 bg-stone-900 py-1.5 pl-8 pr-3 text-xs text-stone-100 placeholder:text-stone-500 outline-none focus:border-orange-500 sm:w-auto"
                    />
                  </label>
                  {user && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void loadData(search)}
                      className={buttonClass}
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Refresh
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={useShopWaveTemplate}
                    className={primaryButtonClass}
                  >
                    <Plus className="h-3.5 w-3.5" /> New 12-Screen App
                  </button>
                </div>
              </div>

              {!user ? (
                <div className="py-4">
                  <AuthForm
                    dark
                    onSignedIn={(currentUser) => {
                      setUser(currentUser);
                      setProfileName(currentUser.name);
                      setError(null);
                    }}
                  />
                </div>
              ) : (
                <>
                  <form
                    className="flex flex-wrap gap-2 rounded-2xl border border-stone-800 bg-stone-900 p-3.5 shadow-xs"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void perform(createBlankProject);
                    }}
                  >
                    <input
                      aria-label="New project name"
                      className={`${fieldClass} min-w-48 flex-1`}
                      maxLength={100}
                      placeholder="New project name (optional when saving current app)"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                    />
                    <button
                      className={primaryButtonClass}
                      type="button"
                      disabled={busy}
                      onClick={() => void perform(saveCurrentAsProject)}
                    >
                      Save current app
                    </button>
                    <button className={buttonClass} type="submit" disabled={busy}>
                      Create blank
                    </button>
                  </form>

                  {busy && projects.length === 0 ? (
                    <LoadingScreen
                      variant="skeleton"
                      title="Loading projects…"
                      count={3}
                    />
                  ) : projects.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-stone-800 bg-stone-900/60 p-8 text-center text-sm text-stone-400">
                      No projects found. Save your current app or create a blank project above.
                    </p>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {projects.map((p) => (
                        <article
                          key={p.id}
                          data-scroll
                          data-scroll-offset="30%, 0%"
                          className="flex flex-col justify-between rounded-2xl border border-stone-800 bg-stone-900 p-4 shadow-sm"
                        >
                          <div>
                            <h2 className="truncate text-sm font-semibold text-stone-100">{p.name}</h2>
                            <p className="mt-1 text-xs text-stone-400">
                              {p.screenCount} screen{p.screenCount === 1 ? '' : 's'} · Rev {p.revision}
                            </p>
                            <p className="mt-0.5 text-[11px] text-stone-500">
                              Updated {new Date(p.updatedAt).toLocaleString()}
                            </p>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void perform(() => openProjectInEditor(p), `Opening ${p.name}…`)}
                              className="rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-stone-900 hover:bg-white disabled:opacity-50"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void perform(() => exportZip(p), `Exporting ${p.name} ZIP…`)}
                              className={buttonClass}
                            >
                              <Archive className="h-3 w-3" /> Export ZIP
                            </button>
                            <button
                              type="button"
                              onClick={() => buildProject(p)}
                              className="inline-flex items-center gap-1 rounded-lg border border-orange-500/30 bg-orange-500/15 px-2.5 py-1.5 text-xs font-semibold text-orange-300 hover:bg-orange-500/25"
                            >
                              <Download className="h-3 w-3" /> Build APK
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void perform(() => renameProject(p))}
                              className={buttonClass}
                            >
                              Rename
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void perform(() => duplicateProject(p))}
                              className={buttonClass}
                            >
                              Duplicate
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void perform(() => loadVersions(p.id))}
                              className={buttonClass}
                            >
                              Versions
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${p.name}`}
                              disabled={busy}
                              onClick={() => void perform(() => deleteProject(p))}
                              className="ml-auto rounded-lg border border-red-800/60 px-2 py-1.5 text-xs text-red-400 hover:bg-red-950/60 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {versionsFor === p.id && (
                            <div className="mt-4 border-t border-stone-800 pt-3">
                              <div className="mb-2 flex items-center justify-between">
                                <h3 className="text-xs font-semibold text-stone-300">Snapshots</h3>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void perform(() => createVersion(p))}
                                  className={buttonClass}
                                >
                                  Create snapshot
                                </button>
                              </div>
                              {versions.length === 0 ? (
                                <p className="text-xs text-stone-500">No snapshots yet.</p>
                              ) : (
                                <div className="space-y-2">
                                  {versions.map((version) => (
                                    <div
                                      key={version.id}
                                      className="flex flex-col gap-1.5 rounded-lg bg-stone-800/70 px-2.5 py-2"
                                    >
                                      <span className="text-[11px] text-stone-300">
                                        {version.label || 'Untitled snapshot'} · rev {version.revision} ·{' '}
                                        {new Date(version.createdAt).toLocaleString()}
                                      </span>
                                      <div className="flex flex-wrap gap-1.5">
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => void perform(() => openVersion(p, version))}
                                          className={buttonClass}
                                        >
                                          Load details
                                        </button>
                                        {versionDetails[version.id] && (
                                          <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() => applyVersion(p, version)}
                                            className={buttonClass}
                                          >
                                            Open in editor
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => void perform(() => restoreVersion(p, version))}
                                          className={buttonClass}
                                        >
                                          Restore
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => void perform(() => removeVersion(p, version))}
                                          className={`${buttonClass} text-red-400`}
                                        >
                                          Delete
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {tab === 'templates' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold text-stone-100">Starter App Templates</h1>
                <p className="text-xs text-stone-400">Launch a complete multi-screen app and customize every screen.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <article
                  data-scroll
                  data-scroll-offset="30%, 0%"
                  className="rounded-2xl border border-orange-800/50 bg-gradient-to-br from-orange-950/60 to-stone-900 p-5 shadow-sm"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-orange-400" />
                    <span className="rounded-full bg-orange-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      12 Screens
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-stone-100">ShopWave Commerce</h2>
                  <p className="mt-1 text-xs text-stone-300">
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
                <article
                  data-scroll
                  data-scroll-offset="30%, 0%"
                  className="rounded-2xl border border-pink-800/50 bg-gradient-to-br from-pink-950/60 to-stone-900 p-5 shadow-sm"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-pink-400" />
                    <span className="rounded-full bg-pink-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      12 Screens
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-stone-100">InstaVibe Social</h2>
                  <p className="mt-1 text-xs text-stone-300">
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
                <article
                  data-scroll
                  data-scroll-offset="30%, 0%"
                  className="rounded-2xl border border-emerald-800/50 bg-gradient-to-br from-emerald-950/60 to-stone-900 p-5 shadow-sm"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-400" />
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      5 Screens · Live API
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-stone-100">MarketLite API Store</h2>
                  <p className="mt-1 text-xs text-stone-300">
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
                  <h1 className="text-xl font-bold text-stone-100">Build History</h1>
                  <p className="text-xs text-stone-400">Android APK/AAB, iOS, and Web builds across your projects.</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenBuild}
                  className={primaryButtonClass}
                >
                  <Download className="h-3.5 w-3.5" /> Build APK / Publish
                </button>
              </div>
              {busy && builds.length === 0 ? (
                <LoadingScreen variant="skeleton" title="Loading build history…" count={3} />
              ) : builds.length === 0 ? (
                <p className="text-xs text-stone-400">No builds recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {builds.map((b) => (
                    <article
                      key={b.id}
                      data-scroll
                      data-scroll-offset="30%, 0%"
                      className="flex items-center justify-between rounded-xl border border-stone-800 bg-stone-900 p-3.5"
                    >
                      <div>
                        <div className="text-sm font-semibold capitalize text-stone-100">{b.status.replace('_', ' ')}</div>
                        <div className="text-xs text-stone-400">
                          v{b.versionName} ({b.versionCode}) · {b.stage} · {new Date(b.createdAt).toLocaleString()}
                        </div>
                      </div>
                      {b.status === 'succeeded' && b.artifactFilename && (
                        <button
                          type="button"
                          onClick={() => void downloadBuild(b.id)}
                          className={primaryButtonClass}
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
            <div className="rounded-2xl border border-stone-800 bg-stone-900 p-2 shadow-sm">
              <FoundationPanel />
            </div>
          )}

          {tab === 'account' && (
            <div className="mx-auto max-w-xl">
              {!user ? (
                <AuthForm
                  dark
                  onSignedIn={(currentUser) => {
                    setUser(currentUser);
                    setProfileName(currentUser.name);
                    setError(null);
                    setTab('projects');
                  }}
                />
              ) : (
                <div className="space-y-6 rounded-2xl border border-stone-800 bg-stone-900 p-6 shadow-sm">
                  <div>
                    <h1 className="text-lg font-semibold text-stone-100">Account</h1>
                    <p className="text-xs text-stone-400">{user.email}</p>
                  </div>

                  <form className="border-t border-stone-800 pt-4" onSubmit={(event) => void perform(() => updateProfile(event))}>
                    <label className="mb-2 block text-xs font-medium text-stone-300">
                      Display name
                      <input
                        className={`${fieldClass} mt-1`}
                        maxLength={80}
                        value={profileName}
                        onChange={(event) => setProfileName(event.target.value)}
                      />
                    </label>
                    <button className={buttonClass} type="submit" disabled={busy}>
                      Update profile
                    </button>
                  </form>

                  <form className="border-t border-stone-800 pt-4" onSubmit={(event) => void perform(() => changePassword(event))}>
                    <h2 className="mb-2 text-xs font-semibold text-stone-200">Change password</h2>
                    <input
                      aria-label="Current password"
                      required
                      type="password"
                      autoComplete="current-password"
                      className={`${fieldClass} mb-2`}
                      placeholder="Current password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                    />
                    <input
                      aria-label="New password"
                      required
                      minLength={8}
                      maxLength={72}
                      type="password"
                      autoComplete="new-password"
                      className={`${fieldClass} mb-2`}
                      placeholder="New password (8–72 characters)"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                    />
                    <button className={buttonClass} type="submit" disabled={busy}>
                      Change password
                    </button>
                  </form>

                  <div className="flex flex-wrap gap-2 border-t border-stone-800 pt-4">
                    <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => signOut(false))}>
                      <LogOut className="h-3.5 w-3.5" /> Sign out
                    </button>
                    <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => signOut(true))}>
                      Sign out all devices
                    </button>
                  </div>

                  <form className="border-t border-red-900/50 pt-4" onSubmit={(event) => void perform(() => deleteAccount(event))}>
                    <h2 className="mb-1 text-xs font-semibold text-red-400">Delete account</h2>
                    <p className="mb-2 text-[11px] text-stone-400">
                      This permanently deletes your account and all projects.
                    </p>
                    <input
                      aria-label="Password to delete account"
                      required
                      type="password"
                      className={`${fieldClass} mb-2`}
                      placeholder="Confirm password"
                      value={deletePassword}
                      onChange={(event) => setDeletePassword(event.target.value)}
                    />
                    <button
                      className={`${buttonClass} border-red-800/60 text-red-400 hover:bg-red-950/60`}
                      type="submit"
                      disabled={busy}
                    >
                      Delete account
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
      {busy && (projects.length > 0 || tab === 'account' || tab === 'project') && (
        <LoadingScreen
          variant="overlay"
          title={busyLabel}
          subtitle="Syncing with Dhoop Cloud"
        />
      )}
    </div>
  );
}
