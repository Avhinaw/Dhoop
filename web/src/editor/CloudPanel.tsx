import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Cloud, LoaderCircle, LogOut, RefreshCw, X } from 'lucide-react';
import type { Project } from '@dhoop/schema';
import dhoopLogo from '../assets/Dhoop Builder Sunset Logo_withou.webp';
import { LoadingScreen } from '../ui/LoadingScreen';
import { useLocomotiveScroll } from '../ui/useLocomotiveScroll';
import {
  apiRequest,
  clearSession,
  downloadProjectZip,
  getRefreshToken,
  hasSavedSession,
  projectPath,
  saveSession,
  versionPath,
  type AuthTokens,
  type AuthUser,
  type ProjectSummary,
  type ProjectData,
  type ProjectVersion,
} from './cloudApi';
import { useCloudStore } from './cloudStore';
import { useEditorStore } from './store';

const fieldClass =
  'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100';
const buttonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50';
const primaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export function applyCloudProjectData(
  summary: Pick<ProjectSummary, 'id' | 'name' | 'revision'>,
  data: ProjectData,
): void {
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
  useCloudStore.getState().setActiveProject({ id: summary.id, name: summary.name, revision: summary.revision });
}

export async function saveActiveCloudProject(): Promise<void> {
  const active = useCloudStore.getState().activeProject;
  if (!active) return;
  try {
    const project = useEditorStore.getState().project;
    const result = await apiRequest<{ revision: number }>(`${projectPath(active.id)}/data`, {
      method: 'PUT',
      body: {
        schemaVersion: project.schemaVersion,
        screens: project.screens,
        theme: project.theme ?? 'light',
        apiRequests: project.apiRequests ?? [],
        metadata: project.metadata ?? {},
        designTokens: project.designTokens ?? {},
        variables: project.variables ?? [],
        navigation: project.navigation ?? {},
        assets: project.assets ?? [],
        customCode: project.customCode ?? {},
        revision: active.revision,
      },
    });
    useCloudStore.getState().updateActiveProject({ name: project.name, revision: result.revision });
    useCloudStore.getState().setSaveMessage(`Saved at revision ${result.revision}.`);
  } catch (error) {
    useCloudStore.getState().setSaveMessage(`Save failed: ${messageOf(error)}`);
  }
}

export async function saveCurrentEditorAsCloudProject(customName?: string): Promise<ProjectSummary> {
  const project = useEditorStore.getState().project;
  const name = (customName ?? project.name).trim() || 'Untitled';
  const created = await apiRequest<ProjectSummary>('/projects', {
    method: 'POST',
    body: {
      name,
      description: project.metadata?.description ?? '',
      schemaVersion: project.schemaVersion,
      screens: project.screens,
      theme: project.theme ?? 'light',
      apiRequests: project.apiRequests ?? [],
      metadata: project.metadata ?? {},
      designTokens: project.designTokens ?? {},
      variables: project.variables ?? [],
      navigation: project.navigation ?? {},
      assets: project.assets ?? [],
      customCode: project.customCode ?? {},
    },
  });
  useCloudStore.getState().setActiveProject({ id: created.id, name: created.name, revision: created.revision });
  useCloudStore.getState().setSaveMessage(`Saved "${created.name}" to the Cloud.`);
  return created;
}

export async function exportActiveCloudProjectZip(slug = 'dhoop-app'): Promise<void> {
  let active = useCloudStore.getState().activeProject;
  if (!active) {
    const created = await saveCurrentEditorAsCloudProject();
    active = { id: created.id, name: created.name, revision: created.revision };
  } else {
    await saveActiveCloudProject();
    const saveMessage = useCloudStore.getState().saveMessage;
    if (saveMessage?.startsWith('Save failed:')) {
      throw new Error(saveMessage);
    }
  }
  const blob = await downloadProjectZip(active.id);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slug}-expo.zip`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AuthForm({
  onSignedIn,
  dark = false,
}: {
  onSignedIn: (user: AuthUser) => void;
  dark?: boolean;
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('Syncing with Dhoop Cloud…');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const tokens = await apiRequest<AuthTokens>(`/auth/${mode}`, {
        method: 'POST',
        auth: false,
        body: mode === 'signup' ? { name, email, password } : { email, password },
      });
      saveSession(tokens);
      onSignedIn(tokens.user);
    } catch (issue) {
      setError(messageOf(issue));
    } finally {
      setBusy(false);
    }
  };

  const inputClass = dark
    ? 'w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 placeholder:text-stone-500 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20'
    : fieldClass;

  return (
    <form
      onSubmit={submit}
      className={`mx-auto w-full max-w-sm rounded-2xl border p-6 shadow-sm ${
        dark
          ? 'border-stone-800 bg-stone-900 text-stone-100'
          : 'border-stone-200 bg-white text-stone-900'
      }`}
    >
      <h2 className={`text-lg font-semibold ${dark ? 'text-stone-100' : 'text-stone-900'}`}>
        {mode === 'login' ? 'Sign in to Dhoop' : 'Create your account'}
      </h2>
      <p className={`mb-5 mt-1 text-sm ${dark ? 'text-stone-400' : 'text-stone-500'}`}>
        Save, manage, and restore your app projects from the cloud.
      </p>
      {mode === 'signup' && (
        <label className={`mb-3 block text-xs font-medium ${dark ? 'text-stone-300' : 'text-stone-600'}`}>
          Name
          <input required maxLength={80} autoComplete="name" className={`${inputClass} mt-1`} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
      )}
      <label className={`mb-3 block text-xs font-medium ${dark ? 'text-stone-300' : 'text-stone-600'}`}>
        Email
        <input required type="email" autoComplete="email" className={`${inputClass} mt-1`} value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className={`mb-4 block text-xs font-medium ${dark ? 'text-stone-300' : 'text-stone-600'}`}>
        Password
        <input required type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} className={`${inputClass} mt-1`} value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      {error && (
        <p
          role="alert"
          className={`mb-3 rounded-lg px-3 py-2 text-xs ${
            dark ? 'border border-red-800/60 bg-red-950/50 text-red-300' : 'bg-red-50 text-red-700'
          }`}
        >
          {error}
        </p>
      )}
      <button type="submit" className={`${primaryButtonClass} w-full`} disabled={busy}>
        {busy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
        {mode === 'login' ? 'Sign in' : 'Create account'}
      </button>
      <button
        type="button"
        className={`mt-4 w-full text-center text-xs ${
          dark ? 'text-stone-400 hover:text-orange-400' : 'text-stone-500 hover:text-orange-700'
        }`}
        onClick={() => {
          setMode((current) => (current === 'login' ? 'signup' : 'login'));
          setError(null);
        }}
      >
        {mode === 'login' ? 'New to Dhoop? Create an account' : 'Already registered? Sign in'}
      </button>
    </form>
  );
}

export function CloudPanel({ onClose }: { onClose: () => void }) {
  const user = useCloudStore((state) => state.user);
  const setUser = useCloudStore((state) => state.setUser);
  const setActiveProject = useCloudStore((state) => state.setActiveProject);
  const activeProject = useCloudStore((state) => state.activeProject);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [search, setSearch] = useState('');
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('Syncing with Dhoop Cloud…');
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<string>('Checking API…');
  const [profileName, setProfileName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [versionsFor, setVersionsFor] = useState<string | null>(null);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [versionDetails, setVersionDetails] = useState<Record<string, { screens: Project['screens']; schemaVersion: number; theme?: Project['theme']; apiRequests?: Project['apiRequests'] }>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const mainScrollRef = useRef<HTMLElement>(null);

  useLocomotiveScroll(mainScrollRef, { resizeDeps: [projects.length, versionsFor] }, [Boolean(user)]);

  const perform = async (action: () => Promise<void>, label = 'Syncing with Dhoop Cloud…') => {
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

  const loadProjects = async (query = search) => {
    if (!user) return;
    const result = await apiRequest<{ items: ProjectSummary[] }>('/projects?page=1&limit=100&sort=updatedAt&order=desc' + (query ? `&search=${encodeURIComponent(query)}` : ''));
    setProjects(result.items);
  };

  useEffect(() => {
    let mounted = true;
    void apiRequest<{ status: string; database: string }>('/health', { auth: false })
      .then((result) => {
        if (mounted) setHealth(`Live ${result.status};`);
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

  useEffect(() => {
    if (user) void loadProjects().catch((issue) => setError(messageOf(issue)));
  }, [user]);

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
    setNotice(allDevices ? 'Signed out of all devices.' : 'Signed out.');
  };

  const saveCurrentAsProject = async () => {
    const created = await saveCurrentEditorAsCloudProject(newName.trim() || undefined);
    setNewName('');
    await loadProjects();
    useCloudStore.getState().setActiveProject({ id: created.id, name: created.name, revision: created.revision });
    onClose();
  };

  const createProject = async () => {
    const name = newName.trim();
    if (!name) throw new Error('Enter a project name.');
    const project = await apiRequest<ProjectSummary>('/projects', {
      method: 'POST',
      body: { name, schemaVersion: 1 },
    });
    setNewName('');
    await loadProjects();
    const data = await apiRequest<{
      schemaVersion: number;
      revision: number;
      screens: Project['screens'];
      theme?: Project['theme'];
      apiRequests?: Project['apiRequests'];
    }>(`${projectPath(project.id)}/data`);
    applyCloudProjectData(project, data);
    onClose();
  };

  const openProject = async (project: ProjectSummary) => {
    const data = await apiRequest<ProjectData>(`${projectPath(project.id)}/data`);
    applyCloudProjectData({ id: project.id, name: project.name, revision: data.revision ?? project.revision }, data);
    onClose();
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
    await loadProjects();
  };

  const duplicateProject = async (project: ProjectSummary) => {
    await apiRequest<ProjectSummary>(`${projectPath(project.id)}/duplicate`, { method: 'POST', body: {} });
    await loadProjects();
  };

  const deleteProject = async (project: ProjectSummary) => {
    if (!window.confirm(`Permanently delete "${project.name}" and all its versions?`)) return;
    await apiRequest<void>(projectPath(project.id), { method: 'DELETE' });
    if (activeProject?.id === project.id) setActiveProject(null);
    await loadProjects();
  };

  const loadVersions = async (projectId: string) => {
    const result = await apiRequest<ProjectVersion[]>(versionPath(projectId));
    setVersionsFor(projectId);
    setVersions(result);
    setVersionDetails({});
  };

  const createVersion = async (project: ProjectSummary) => {
    const label = window.prompt('Snapshot name', `Revision ${project.revision}`) ?? '';
    if (!label.trim()) return;
    await apiRequest<ProjectVersion>(versionPath(project.id), { method: 'POST', body: { label } });
    await loadVersions(project.id);
  };

  const openVersion = async (project: ProjectSummary, version: ProjectVersion) => {
    const detail = await apiRequest<ProjectData>(versionPath(project.id, version.id));
    setVersionDetails((current) => ({ ...current, [version.id]: detail }));
  };

  const applyVersion = (project: ProjectSummary, version: ProjectVersion) => {
    const detail = versionDetails[version.id];
    if (!detail) return;
    applyCloudProjectData({ id: project.id, name: project.name, revision: activeProject?.revision ?? project.revision }, detail);
    useCloudStore.getState().setSaveMessage('Snapshot loaded into the editor; save to replace the current cloud data.');
    onClose();
  };

  const restoreVersion = async (project: ProjectSummary, version: ProjectVersion) => {
    if (!window.confirm(`Restore "${project.name}" to "${version.label || 'this snapshot'}"?`)) return;
    const restored = await apiRequest<ProjectSummary & {
      screens: Project['screens'];
      theme?: Project['theme'];
      apiRequests?: Project['apiRequests'];
      metadata?: Project['metadata'];
      designTokens?: Project['designTokens'];
      variables?: Project['variables'];
      navigation?: Project['navigation'];
      assets?: Project['assets'];
      customCode?: Project['customCode'];
    }>(`${versionPath(project.id, version.id)}/restore`, { method: 'POST' });
    applyCloudProjectData(restored, restored);
    await loadProjects();
    await loadVersions(project.id);
    setNotice('Snapshot restored.');
  };

  const removeVersion = async (project: ProjectSummary, version: ProjectVersion) => {
    if (!window.confirm(`Delete snapshot "${version.label || 'Untitled'}"?`)) return;
    await apiRequest<void>(versionPath(project.id, version.id), { method: 'DELETE' });
    await loadVersions(project.id);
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
    setNotice('Account deleted.');
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-stone-50 text-stone-900">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-stone-200 bg-white px-5">
        <div className="flex items-center gap-2">
          <img src={dhoopLogo} alt="Dhoop logo" className="h-10 w-auto max-w-[160px] shrink-0 rounded-lg object-contain" />
          <div>
            <h1 className="text-sm font-semibold">Cloud projects</h1>
            <p className="text-[11px] text-stone-500">{health}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {user && <span className="hidden text-xs text-stone-500 sm:inline">{user.email}</span>}
          <button type="button" className={buttonClass} onClick={onClose}><X className="h-3.5 w-3.5" /> Back to builder</button>
        </div>
      </header>

      <main ref={mainScrollRef} className="smooth-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-8">
        {!user ? (
          <div className="mx-auto max-w-3xl">
            {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <AuthForm onSignedIn={(currentUser) => {
              setUser(currentUser);
              setProfileName(currentUser.name);
              setError(null);
            }} />
          </div>
        ) : (
          <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">Your projects</h2>
                  <p className="mt-1 text-sm text-stone-500">Open a project to edit it, then use Save cloud in the builder.</p>
                </div>
                <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void perform(() => loadProjects(search)); }}>
                  <input aria-label="Search projects" className={`${fieldClass} w-52`} placeholder="Search projects" value={search} onChange={(event) => setSearch(event.target.value)} />
                  <button className={buttonClass} type="submit" disabled={busy}><RefreshCw className="h-3.5 w-3.5" /> Search</button>
                </form>
              </div>

              <form className="mb-4 flex flex-wrap gap-2 rounded-xl border border-stone-200 bg-white p-3" onSubmit={(event) => { event.preventDefault(); void perform(createProject); }}>
                <input aria-label="New project name" className={`${fieldClass} min-w-44 flex-1`} maxLength={100} placeholder="New project name" value={newName} onChange={(event) => setNewName(event.target.value)} />
                <button className={primaryButtonClass} type="button" disabled={busy} onClick={() => void perform(saveCurrentAsProject)}>Save current app</button>
                <button className={buttonClass} type="submit" disabled={busy}>Create blank</button>
              </form>

              {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              {notice && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</p>}

              <div className="space-y-3">
                {projects.map((project) => (
                  <article key={project.id} className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold">{project.name}</h3>
                        <p className="mt-1 text-xs text-stone-500">Revision {project.revision} · {project.screenCount} screen{project.screenCount === 1 ? '' : 's'} · Updated {new Date(project.updatedAt).toLocaleString()}</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button className={primaryButtonClass} type="button" disabled={busy} onClick={() => void perform(() => openProject(project), `Opening ${project.name}…`)}>Open</button>
                        <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => renameProject(project))}>Rename</button>
                        <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => duplicateProject(project))}>Duplicate</button>
                        <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => loadVersions(project.id))}>Versions</button>
                        <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(async () => {
                          const detail = await apiRequest<ProjectSummary & { screens: Project['screens'] }>(projectPath(project.id));
                          setNotice(`${detail.name}: schema ${detail.schemaVersion}, ${detail.screens.length} screens.`);
                        })}>Details</button>
                        <button className={`${buttonClass} text-red-700`} type="button" disabled={busy} onClick={() => void perform(() => deleteProject(project))}>Delete</button>
                      </div>
                    </div>

                    {versionsFor === project.id && (
                      <div className="mt-4 border-t border-stone-100 pt-3">
                        <div className="mb-2 flex items-center justify-between">
                          <h4 className="text-xs font-semibold text-stone-700">Snapshots</h4>
                          <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => createVersion(project))}>Create snapshot</button>
                        </div>
                        {versions.length === 0 ? <p className="text-xs text-stone-500">No snapshots yet.</p> : (
                          <div className="space-y-2">
                            {versions.map((version) => (
                              <div key={version.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2">
                                <span className="text-xs text-stone-700">{version.label || 'Untitled snapshot'} · revision {version.revision} · {new Date(version.createdAt).toLocaleString()}</span>
                                <div className="flex gap-1.5">
                                  <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => openVersion(project, version))}>Load details</button>
                                  {versionDetails[version.id] && <button className={buttonClass} type="button" disabled={busy} onClick={() => applyVersion(project, version)}>Open in editor</button>}
                                  <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => restoreVersion(project, version))}>Restore</button>
                                  <button className={`${buttonClass} text-red-700`} type="button" disabled={busy} onClick={() => void perform(() => removeVersion(project, version))}>Delete</button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                ))}
                {busy && projects.length === 0 ? (
                  <LoadingScreen variant="skeleton" title="Loading cloud projects…" count={3} />
                ) : projects.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">No projects found. Create your first cloud project above.</p>
                ) : null}
              </div>
            </section>

            <aside className="h-fit rounded-xl border border-stone-200 bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold">Account</h2>
              <p className="mb-3 text-xs text-stone-500">{user.email}</p>
              <form className="border-t border-stone-100 pt-3" onSubmit={(event) => void perform(() => updateProfile(event))}>
                <label className="mb-2 block text-xs font-medium text-stone-600">Display name
                  <input className={`${fieldClass} mt-1`} maxLength={80} value={profileName} onChange={(event) => setProfileName(event.target.value)} />
                </label>
                <button className={buttonClass} type="submit" disabled={busy}>Update profile</button>
              </form>
              <form className="mt-4 border-t border-stone-100 pt-3" onSubmit={(event) => void perform(() => changePassword(event))}>
                <h3 className="mb-2 text-xs font-semibold">Change password</h3>
                <input aria-label="Current password" required type="password" autoComplete="current-password" className={`${fieldClass} mb-2`} placeholder="Current password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
                <input aria-label="New password" required minLength={8} maxLength={72} type="password" autoComplete="new-password" className={`${fieldClass} mb-2`} placeholder="New password (8–72 characters)" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
                <button className={buttonClass} type="submit" disabled={busy}>Change password</button>
              </form>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
                <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => signOut(false))}><LogOut className="h-3.5 w-3.5" /> Sign out</button>
                <button className={buttonClass} type="button" disabled={busy} onClick={() => void perform(() => signOut(true))}>Sign out all devices</button>
              </div>
              <form className="mt-4 border-t border-red-100 pt-3" onSubmit={(event) => void perform(() => deleteAccount(event))}>
                <h3 className="mb-1 text-xs font-semibold text-red-700">Delete account</h3>
                <p className="mb-2 text-[11px] text-stone-500">This permanently deletes your account and all projects.</p>
                <input aria-label="Password to delete account" required type="password" className={`${fieldClass} mb-2`} placeholder="Confirm password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} />
                <button className={`${buttonClass} border-red-200 text-red-700 hover:bg-red-50`} type="submit" disabled={busy}>Delete account</button>
              </form>
            </aside>
          </div>
        )}
      </main>
      {busy && projects.length > 0 && (
        <LoadingScreen variant="overlay" title={busyLabel} subtitle="Please wait a moment" />
      )}
      {busy && projects.length === 0 && !user && (
        <div className="pointer-events-none absolute bottom-4 right-4 z-40">
          <LoadingScreen variant="pill" title={busyLabel} />
        </div>
      )}
    </div>
  );
}
