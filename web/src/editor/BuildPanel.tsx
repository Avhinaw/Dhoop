import { useEffect, useMemo, useState } from 'react';
import { Archive, Check, Copy, Download, FileText, Globe, LoaderCircle, QrCode, Smartphone, X } from 'lucide-react';
import { generateExpoProject } from '@dhoop/codegen';
import { apiRequest, buildPath, downloadBuild, type BuildRecord } from './cloudApi';
import { exportActiveCloudProjectZip } from './CloudPanel';
import { useCloudStore } from './cloudStore';
import { useEditorStore } from './store';

const inputClass =
  'w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 placeholder:text-stone-500 transition-colors duration-200 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20';
const buttonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-medium text-stone-200 transition-all duration-200 ease-out hover:bg-stone-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';
const primaryClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white transition-all duration-200 ease-out hover:bg-orange-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';
const activeStatuses = new Set(['queued', 'dispatching', 'in_progress']);

type PublishTab = 'mobile' | 'web' | 'expo-go';
type BuildTarget = 'android-apk' | 'android-aab';
type DisplayMode = 'safe-area' | 'compact' | 'fullscreen';

function defaultPackageName(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'app';
  return `com.dhoop.${slug}`;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

/** Deterministic 21x21 visual QR matrix seeded from text for Expo Go preview. */
function buildQrGrid(seedText: string): boolean[][] {
  const size = 21;
  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const placeFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const border = x === 0 || x === 6 || y === 0 || y === 6;
        const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y]![ox + x] = border || inner;
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(size - 7, 0);
  placeFinder(0, size - 7);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inFinder =
        (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
      if (inFinder) continue;
      hash ^= x * 31 + y * 17;
      hash = Math.imul(hash, 16777619);
      grid[y]![x] = (hash & 1) === 1;
    }
  }
  return grid;
}

export function BuildPanel({ onClose }: { onClose: () => void }) {
  const active = useCloudStore((state) => state.activeProject);
  const project = useEditorStore((state) => state.project);
  const updateProjectFoundation = useEditorStore((state) => state.updateProjectFoundation);
  const projectName = project.name;
  const metadata = project.metadata;

  const [tab, setTab] = useState<PublishTab>('mobile');
  const [target, setTarget] = useState<BuildTarget>('android-apk');
  const [appName, setAppName] = useState(projectName);
  const [packageName, setPackageName] = useState(metadata?.packageName ?? defaultPackageName(projectName));
  const [versionName, setVersionName] = useState(metadata?.versionName ?? '1.0.0');
  const [versionCode, setVersionCode] = useState(String(metadata?.versionCode ?? 1));
  const [displayMode, setDisplayMode] = useState<DisplayMode>(metadata?.displayMode ?? 'safe-area');
  const [buildType, setBuildType] = useState<'debug' | 'release'>('release');
  const [build, setBuild] = useState<BuildRecord | null>(null);
  const [history, setHistory] = useState<BuildRecord[]>([]);
  const [logs, setLogs] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const generated = useMemo(() => {
    try {
      return generateExpoProject(project);
    } catch {
      return null;
    }
  }, [project]);
  const slug = generated?.slug ?? 'dhoop-app';
  const expoUrl = `exp://u.expo.dev/dhoop/${slug}`;
  const qrGrid = useMemo(() => buildQrGrid(expoUrl), [expoUrl]);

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
    const platform = 'android';
    const artifactFormat = target === 'android-aab' ? 'aab' : 'apk';
    try {
      const created = await apiRequest<BuildRecord>('/builds', {
        method: 'POST',
        body: {
          projectId: active.id,
          platform,
          artifactFormat,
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

  const downloadWebBundle = async () => {
    setBusy(true);
    setError(null);
    try {
      await exportActiveCloudProjectZip(slug);
    } catch (issue) {
      setError(messageOf(issue));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs">
      <section
        style={{ colorScheme: 'dark' }}
        className="animate-modal-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-stone-800 bg-stone-950 text-stone-100 shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-stone-800 bg-stone-900 px-5 py-4">
          <div>
            <h1 className="text-base font-semibold text-stone-100">Publish & Build Studio</h1>
            <p className="text-xs text-stone-400">Build Android APK/AAB, deploy Web, or preview in Expo Go.</p>
          </div>
          <button className={buttonClass} onClick={onClose} type="button">
            <X className="h-3.5 w-3.5" /> Close
          </button>
        </header>

        <div className="flex gap-1 border-b border-stone-800 bg-stone-900 px-5 py-2" role="tablist" aria-label="Publish targets">
          {(
            [
              { id: 'mobile', label: 'Mobile Builds', icon: Smartphone },
              { id: 'web', label: 'Web Deploy', icon: Globe },
              { id: 'expo-go', label: 'Expo Go QR', icon: QrCode },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 ease-out active:scale-[0.98] ${
                tab === id
                  ? 'bg-orange-500/15 text-orange-300 ring-1 ring-inset ring-orange-500/30'
                  : 'text-stone-400 hover:bg-stone-800 hover:text-stone-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {label}
            </button>
          ))}
        </div>

        <main className="smooth-scroll min-h-0 space-y-5 overflow-y-auto p-5">
          <div key={tab} className="animate-panel-enter space-y-5">
          {error && <p role="alert" className="rounded-lg border border-red-800/60 bg-red-950/50 px-3 py-2 text-xs text-red-300">{error}</p>}

          {tab === 'mobile' && (
            <>
              {!active && <p className="rounded-lg border border-amber-700/50 bg-amber-950/40 px-3 py-2 text-xs text-amber-300">Open a cloud project first so the build is associated with your saved project.</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-stone-300 sm:col-span-2">
                  Target platform & format
                  <select className={`${inputClass} mt-1`} value={target} onChange={(e) => setTarget(e.target.value as BuildTarget)}>
                    <option value="android-apk">Android APK (Direct install)</option>
                    <option value="android-aab">Android AAB (Google Play Store)</option>
                  </select>
                </label>
                <label className="text-xs font-medium text-stone-300">App name<input className={`${inputClass} mt-1`} value={appName} onChange={(event) => setAppName(event.target.value)} /></label>
                <label className="text-xs font-medium text-stone-300">Package / Bundle ID<input className={`${inputClass} mt-1`} value={packageName} onChange={(event) => setPackageName(event.target.value)} /></label>
                <label className="text-xs font-medium text-stone-300">Version name<input className={`${inputClass} mt-1`} value={versionName} onChange={(event) => setVersionName(event.target.value)} /></label>
                <label className="text-xs font-medium text-stone-300">Version code<input className={`${inputClass} mt-1`} type="number" min="1" value={versionCode} onChange={(event) => setVersionCode(event.target.value)} /></label>
                <label className="text-xs font-medium text-stone-300">Build type<select className={`${inputClass} mt-1`} value={buildType} onChange={(event) => setBuildType(event.target.value as 'debug' | 'release')}><option value="release">Release</option><option value="debug">Debug</option></select></label>
                <label className="text-xs font-medium text-stone-300 sm:col-span-2">
                  App screen size &amp; safe area
                  <select
                    className={`${inputClass} mt-1`}
                    value={displayMode}
                    onChange={(event) => {
                      const nextMode = event.target.value as DisplayMode;
                      setDisplayMode(nextMode);
                      updateProjectFoundation({
                        metadata: {
                          description: metadata?.description ?? '',
                          versionName,
                          versionCode: Number(versionCode) || 1,
                          packageName,
                          displayMode: nextMode,
                        },
                      });
                    }}
                  >
                    <option value="safe-area">Safe Area (Below status bar)</option>
                    <option value="compact">Compact (Padded frame)</option>
                    <option value="fullscreen">Full Screen (Edge-to-edge)</option>
                  </select>
                </label>
              </div>
              <button className={primaryClass} disabled={busy || !active} onClick={() => void startBuild()} type="button">
                {busy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                Queue {target === 'android-aab' ? 'AAB' : 'APK'} build
              </button>
              {build && <BuildStatusCard record={build} onLogs={() => void showLogs(build)} onDownload={() => void saveApk(build)} />}
              {logs && <pre className="max-h-64 overflow-auto rounded-lg border border-stone-800 bg-stone-900 p-3 text-[11px] text-stone-200">{logs}</pre>}
              <div>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">Recent builds</h2>
                <div className="space-y-2">{history.map((record) => <BuildStatusCard key={record.id} record={record} onLogs={() => void showLogs(record)} onDownload={() => void saveApk(record)} />)}{history.length === 0 && <p className="text-xs text-stone-400">No builds yet.</p>}</div>
              </div>
            </>
          )}

          {tab === 'web' && (
            <div className="space-y-4 rounded-xl border border-stone-800 bg-stone-900 p-4">
              <div>
                <h2 className="text-sm font-semibold text-stone-100">Static Web Deployment</h2>
                <p className="mt-1 text-xs text-stone-400">
                  Export your multi-file Expo project pre-configured with Metro Web bundler (`app.json`) for instant deployment to Vercel, Netlify, or Cloudflare Pages.
                </p>
              </div>
              <div className="rounded-lg border border-stone-800 bg-stone-950 p-3 font-mono text-xs text-stone-200">
                <div># 1. Unzip {slug}-expo.zip</div>
                <div>npm install</div>
                <div>npx expo export --platform web</div>
              </div>
              <button type="button" className={primaryClass} disabled={busy} onClick={() => void downloadWebBundle()}>
                <Archive className="h-3.5 w-3.5" aria-hidden />
                Download Web-Ready Expo ZIP
              </button>
            </div>
          )}

          {tab === 'expo-go' && (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-stone-800 bg-stone-900 p-5 text-center sm:flex-row sm:text-left">
              <div className="shrink-0 rounded-xl border border-stone-700 bg-white p-3 shadow-sm">
                <svg width="126" height="126" viewBox="0 0 21 21" aria-label="Expo Go QR code">
                  {qrGrid.map((row, y) =>
                    row.map((on, x) =>
                      on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#111827" /> : null,
                    ),
                  )}
                </svg>
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <h2 className="text-sm font-semibold text-stone-100">Preview on Phone with Expo Go</h2>
                <p className="text-xs text-stone-400">
                  Download the Expo project ZIP, run <code className="font-mono text-stone-200">npx expo start</code>, and scan the terminal QR code with Expo Go on Android.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className={primaryClass}
                    onClick={() => void downloadWebBundle()}
                    disabled={busy}
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden />
                    Download Expo ZIP
                  </button>
                  <button
                    type="button"
                    className={buttonClass}
                    onClick={() => {
                      void navigator.clipboard?.writeText('npm install && npx expo start');
                      setCopiedCmd(true);
                      setTimeout(() => setCopiedCmd(false), 1500);
                    }}
                  >
                    {copiedCmd ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedCmd ? 'Copied!' : 'Copy start command'}
                  </button>
                </div>
              </div>
            </div>
          )}
          </div>
        </main>
      </section>
    </div>
  );
}

function BuildStatusCard({ record, onLogs, onDownload }: { record: BuildRecord; onLogs: () => void; onDownload: () => void }) {
  return (
    <article className="rounded-xl border border-stone-800 bg-stone-900 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="text-sm font-medium capitalize text-stone-100">{record.status.replace('_', ' ')}</p><p className="text-xs text-stone-400">{record.stage} · {new Date(record.createdAt).toLocaleString()}</p></div>
        <div className="flex gap-1.5">{record.status === 'succeeded' && record.artifactFilename && <button className={primaryClass} onClick={onDownload} type="button"><Download className="h-3.5 w-3.5" /> Download</button>}{record.status !== 'queued' && <button className={buttonClass} onClick={onLogs} type="button"><FileText className="h-3.5 w-3.5" /> Logs</button>}</div>
      </div>
      {record.errorInfo && <p className="mt-2 text-xs text-red-400">{record.errorInfo}</p>}
    </article>
  );
}
