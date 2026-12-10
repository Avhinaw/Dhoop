import { useEffect, useState } from 'react';
import { Download, FileText, LoaderCircle, X } from 'lucide-react';
import { apiRequest, buildPath, downloadBuild, type BuildRecord } from './cloudApi';
import { useCloudStore } from './cloudStore';
import { useEditorStore } from './store';

const inputClass =
  'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-100';
const buttonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50';
const primaryClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50';
const activeStatuses = new Set(['queued', 'dispatching', 'in_progress']);

function defaultPackageName(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'app';
  return `com.dhoop.${slug}`;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export function BuildPanel({ onClose }: { onClose: () => void }) {
  const active = useCloudStore((state) => state.activeProject);
  const projectName = useEditorStore((state) => state.project.name);
  const [appName, setAppName] = useState(projectName);
  const [packageName, setPackageName] = useState(defaultPackageName(projectName));
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('1');
  const [buildType, setBuildType] = useState<'debug' | 'release'>('release');
  const [build, setBuild] = useState<BuildRecord | null>(null);
  const [history, setHistory] = useState<BuildRecord[]>([]);
  const [logs, setLogs] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadHistory = async () => {
    const result = await apiRequest<BuildRecord[]>('/builds');
    setHistory(result);
  };

  useEffect(() => {
    void loadHistory().catch((issue) => setError(messageOf(issue)));
  }, []);

  useEffect(() => {
    if (!build || !activeStatuses.has(build.status)) return;
    const timer = window.setInterval(() => {
      void apiRequest<BuildRecord>(buildPath(build.id))
        .then((current) => {
          setBuild(current);
          setHistory((items) => [current, ...items.filter((item) => item.id !== current.id)]);
        })
        .catch((issue) => setError(messageOf(issue)));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [build]);

  const startBuild = async () => {
    if (!active) {
      setError('Open or create a cloud project before building.');
      return;
    }
    setBusy(true);
    setError(null);
    setLogs(null);
    try {
      const created = await apiRequest<BuildRecord>('/builds', {
        method: 'POST',
        body: {
          projectId: active.id,
          platform: 'android',
          buildType,
          appName,
          packageName,
          versionName,
          versionCode: Number(versionCode),
          sourceMode: 'editor',
        },
      });
      setBuild(created);
      setHistory((items) => [created, ...items.filter((item) => item.id !== created.id)]);
    } catch (issue) {
      setError(messageOf(issue));
    } finally {
      setBusy(false);
    }
  };

  const showLogs = async (record: BuildRecord) => {
    setBusy(true);
    setError(null);
    try {
      setLogs(await apiRequest<string>(`${buildPath(record.id)}/logs`));
    } catch (issue) {
      setError(messageOf(issue));
    } finally {
      setBusy(false);
    }
  };

  const saveApk = async (record: BuildRecord) => {
    setBusy(true);
    setError(null);
    try {
      const url = URL.createObjectURL(await downloadBuild(record.id));
      const link = document.createElement('a');
      link.href = url;
      link.download = record.artifactFilename ?? 'dhoop-app.apk';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (issue) {
      setError(messageOf(issue));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-stone-900/40 p-4">
      <section className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-stone-50 shadow-2xl">
        <header className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4">
          <div>
            <h1 className="text-base font-semibold">Build Android APK</h1>
            <p className="text-xs text-stone-500">Builds run on an isolated GitHub-hosted runner.</p>
          </div>
          <button className={buttonClass} onClick={onClose} type="button"><X className="h-3.5 w-3.5" /> Close</button>
        </header>
        <main className="min-h-0 space-y-5 overflow-y-auto p-5">
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
          {!active && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">Open a cloud project first so the build is associated with your saved project.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-stone-600">App name<input className={`${inputClass} mt-1`} value={appName} onChange={(event) => setAppName(event.target.value)} /></label>
            <label className="text-xs font-medium text-stone-600">Package name<input className={`${inputClass} mt-1`} value={packageName} onChange={(event) => setPackageName(event.target.value)} /></label>
            <label className="text-xs font-medium text-stone-600">Version name<input className={`${inputClass} mt-1`} value={versionName} onChange={(event) => setVersionName(event.target.value)} /></label>
            <label className="text-xs font-medium text-stone-600">Version code<input className={`${inputClass} mt-1`} type="number" min="1" value={versionCode} onChange={(event) => setVersionCode(event.target.value)} /></label>
            <label className="text-xs font-medium text-stone-600">Build type<select className={`${inputClass} mt-1`} value={buildType} onChange={(event) => setBuildType(event.target.value as 'debug' | 'release')}><option value="release">Release</option><option value="debug">Debug</option></select></label>
          </div>
          <button className={primaryClass} disabled={busy || !active} onClick={() => void startBuild()} type="button">{busy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />} Queue APK build</button>
          {build && <BuildStatusCard record={build} onLogs={() => void showLogs(build)} onDownload={() => void saveApk(build)} />}
          {logs && <pre className="max-h-64 overflow-auto rounded-lg bg-stone-900 p-3 text-[11px] text-stone-100">{logs}</pre>}
          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">Recent builds</h2>
            <div className="space-y-2">{history.map((record) => <BuildStatusCard key={record.id} record={record} onLogs={() => void showLogs(record)} onDownload={() => void saveApk(record)} />)}{history.length === 0 && <p className="text-xs text-stone-500">No builds yet.</p>}</div>
          </div>
        </main>
      </section>
    </div>
  );
}

function BuildStatusCard({ record, onLogs, onDownload }: { record: BuildRecord; onLogs: () => void; onDownload: () => void }) {
  return (
    <article className="rounded-xl border border-stone-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="text-sm font-medium capitalize">{record.status.replace('_', ' ')}</p><p className="text-xs text-stone-500">{record.stage} · {new Date(record.createdAt).toLocaleString()}</p></div>
        <div className="flex gap-1.5">{record.status === 'succeeded' && record.artifactFilename && <button className={primaryClass} onClick={onDownload} type="button"><Download className="h-3.5 w-3.5" /> Download APK</button>}{record.status !== 'queued' && <button className={buttonClass} onClick={onLogs} type="button"><FileText className="h-3.5 w-3.5" /> Logs</button>}</div>
      </div>
      {record.errorInfo && <p className="mt-2 text-xs text-red-700">{record.errorInfo}</p>}
    </article>
  );
}
