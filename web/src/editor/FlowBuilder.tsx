import { useEffect, useState, type PointerEvent } from 'react';
import type { Node } from '@dhoop/schema';
import { useEditorStore } from './store';

type Kind = 'tap' | 'if' | 'api' | 'show' | 'hide' | 'go' | 'set' | 'toast' | 'wait';
type Block = { id: string; kind: Kind; x: number; y: number; a: string; b: string };
type Wire = { from: string; port: number; to: string };
type Flow = { blocks: Block[]; wires: Wire[] };

const KINDS: Record<Kind, { name: string; outs: string[]; a?: string; b?: string }> = {
  tap: { name: 'When tapped', outs: ['Then'], a: 'element' },
  if: { name: 'If', outs: ['Yes', 'No'], a: 'Variable', b: 'Equals' },
  api: { name: 'API call (mock)', outs: ['Success', 'Error'], a: 'Request name', b: 'result' },
  show: { name: 'Show element', outs: ['Then'], a: 'element' },
  hide: { name: 'Hide element', outs: ['Then'], a: 'element' },
  go: { name: 'Go to screen', outs: ['Then'], a: 'screen' },
  set: { name: 'Set variable', outs: ['Then'], a: 'Variable', b: 'Value' },
  toast: { name: 'Show message', outs: ['Then'], a: 'Message' },
  wait: { name: 'Wait', outs: ['Then'], a: 'Seconds' },
};
const W = 210;
const uid = () => Math.random().toString(36).slice(2, 8);
const start = (): Flow => ({ blocks: [{ id: uid(), kind: 'tap', x: 40, y: 80, a: '', b: '' }], wires: [] });
const walk = (node: Node): Node[] => [node, ...node.children.flatMap(walk)];

export function FlowBuilder({ onClose }: { onClose: () => void }) {
  const project = useEditorStore((s) => s.project);
  const storageKey = `dhoop-flow:${project.name}`;
  const [flow, setFlow] = useState<Flow>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? (JSON.parse(saved) as Flow) : start();
    } catch {
      return start();
    }
  });
  const [link, setLink] = useState<{ from: string; port: number } | null>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [lit, setLit] = useState<string[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(flow));
    } catch {
      /* storage unavailable: the flow lasts while this popup is open */
    }
  }, [flow, storageKey]);

  const elements = project.screens.flatMap((s) =>
    walk(s.root).slice(1).map((n) => ({ value: n.id, label: `${s.name}: ${String(n.props.title ?? n.props.text ?? n.type)}` })),
  );
  const screens = project.screens.map((s) => ({ value: s.id, label: s.name }));

  const patch = (id: string, change: Partial<Block>) =>
    setFlow((f) => ({ ...f, blocks: f.blocks.map((b) => (b.id === id ? { ...b, ...change } : b)) }));
  const add = (kind: Kind) =>
    setFlow((f) => ({ ...f, blocks: [...f.blocks, { id: uid(), kind, a: '', b: '', x: 60 + (f.blocks.length % 4) * 250, y: 80 + Math.floor(f.blocks.length / 4) * 190 }] }));
  const remove = (id: string) =>
    setFlow((f) => ({ blocks: f.blocks.filter((b) => b.id !== id), wires: f.wires.filter((w) => w.from !== id && w.to !== id) }));
  const connect = (to: string) => {
    if (!link || link.from === to) return;
    setFlow((f) => ({ ...f, wires: [...f.wires.filter((w) => w.from !== link.from || w.port !== link.port), { ...link, to }] }));
    setLink(null);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const r = e.currentTarget.getBoundingClientRect();
    patch(drag.id, { x: Math.max(0, e.clientX - r.left - drag.dx), y: Math.max(0, e.clientY - r.top - drag.dy) });
  };

  // Simulated run: nothing is sent anywhere.
  const run = () => {
    const vars: Record<string, string> = {};
    const lines: string[] = [];
    const seen: string[] = [];
    const visit = (id: string) => {
      const block = flow.blocks.find((b) => b.id === id);
      if (!block) return;
      if (seen.includes(id)) return void lines.push('Stopped: the flow loops back on itself.');
      seen.push(id);
      const { kind, a, b } = block;
      const target = [...elements, ...screens].find((o) => o.value === a)?.label ?? (a || '(not set)');
      let port = 0;
      if (kind === 'if') port = (vars[a] ?? '') === b ? 0 : 1;
      if (kind === 'api') port = b === 'error' ? 1 : 0;
      if (kind === 'set') vars[a] = b;
      lines.push(`${KINDS[kind].name}: ${target}${kind === 'if' || kind === 'api' ? ` → ${KINDS[kind].outs[port]}` : ''}`);
      const next = flow.wires.find((w) => w.from === id && w.port === port);
      if (next) visit(next.to);
    };
    flow.blocks.filter((b) => b.kind === 'tap').forEach((b) => visit(b.id));
    setLog(lines);
    setLit([...seen]);
  };

  const portY = (port: number) => 108 + port * 28;
  const pill = 'rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium';

  return (
    <div role="dialog" aria-modal="true" aria-label="Logic flow" tabIndex={-1} ref={(el) => { if (el && !el.contains(document.activeElement)) el.focus(); }}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose(); }}
      className="fixed inset-0 z-[105] flex flex-col gap-3 p-4 text-white">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="mr-2 text-base">Logic flow</strong>
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <button key={k} type="button" className={pill} onClick={() => add(k)}>+ {KINDS[k].name}</button>
        ))}
        <span className="flex-1" />
        <button type="button" className={`${pill} bg-orange-600`} onClick={run}>Test run</button>
        <button type="button" className={pill} onClick={() => { setFlow(start()); setLog([]); setLit([]); }}>Clear</button>
        <button type="button" className={pill} onClick={onClose}>Close</button>
      </div>
      <p className="text-xs text-white/70">{link ? 'Now click the dot on the left of the next block.' : 'Drag a block by its title. Click an output, then the next block’s left dot. Click a wire to remove it.'}</p>
      <div className="relative min-h-0 flex-1 overflow-auto rounded-xl border border-white/20">
        <div className="relative h-[1200px] w-[2000px]" onPointerMove={move} onPointerUp={() => setDrag(null)} onPointerLeave={() => setDrag(null)}>
          <svg className="absolute inset-0 h-full w-full">
            {flow.wires.map((w) => {
              const from = flow.blocks.find((b) => b.id === w.from);
              const to = flow.blocks.find((b) => b.id === w.to);
              if (!from || !to) return null;
              const x1 = from.x + W, y1 = from.y + portY(w.port), y2 = to.y + 18;
              return <path key={`${w.from}-${w.port}`} d={`M${x1} ${y1} C${x1 + 70} ${y1} ${to.x - 70} ${y2} ${to.x} ${y2}`} fill="none"
                stroke={lit.includes(w.from) && lit.includes(w.to) ? '#d9ff5c' : '#c4b5fd'} strokeWidth={3} className="cursor-pointer"
                onClick={() => setFlow((f) => ({ ...f, wires: f.wires.filter((x) => x !== w) }))} />;
            })}
          </svg>
          {flow.blocks.map((block) => {
            const def = KINDS[block.kind];
            const options = def.a === 'element' ? elements : def.a === 'screen' ? screens : null;
            return (
              <div key={block.id} className="absolute rounded-xl border p-2 text-xs" style={{ left: block.x, top: block.y, width: W, minHeight: 150, outline: lit.includes(block.id) ? '2px solid #d9ff5c' : undefined }}>
                {block.kind !== 'tap' && <button type="button" aria-label={`Connect into ${def.name}`} onClick={() => connect(block.id)} className="absolute -left-2 top-2.5 h-4 w-4 rounded-full border-2 border-white bg-violet-500" />}
                <div className="flex cursor-move touch-none select-none justify-between font-semibold"
                  onPointerDown={(e) => { const r = e.currentTarget.parentElement!.getBoundingClientRect(); setDrag({ id: block.id, dx: e.clientX - r.left, dy: e.clientY - r.top }); }}>
                  {def.name}
                  <button type="button" aria-label={`Delete ${def.name}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => remove(block.id)}>✕</button>
                </div>
                <div className="mt-2 flex flex-col gap-1">
                  {options ? (
                    <select aria-label={def.name} value={block.a} onChange={(e) => patch(block.id, { a: e.target.value })} className="w-full border p-1">
                      <option value="">Choose {def.a}</option>
                      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  ) : (
                    <input aria-label={def.a} placeholder={def.a} value={block.a} onChange={(e) => patch(block.id, { a: e.target.value })} className="w-full border p-1" />
                  )}
                  {block.kind === 'api' ? (
                    <button type="button" className={pill} onClick={() => patch(block.id, { b: block.b === 'error' ? '' : 'error' })}>Test as: {block.b === 'error' ? 'Error' : 'Success'}</button>
                  ) : def.b ? (
                    <input aria-label={def.b} placeholder={def.b} value={block.b} onChange={(e) => patch(block.id, { b: e.target.value })} className="w-full border p-1" />
                  ) : null}
                </div>
                {def.outs.map((out, port) => (
                  <button key={out} type="button" onClick={() => setLink({ from: block.id, port })} className="absolute right-[-8px] flex items-center gap-1" style={{ top: portY(port) - 8 }}>
                    {out}<span className={`h-4 w-4 rounded-full border-2 border-white ${link?.from === block.id && link.port === port ? 'bg-lime-300' : 'bg-pink-500'}`} />
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      {log.length > 0 && <ol className="max-h-28 list-decimal overflow-auto pl-5 text-xs" aria-live="polite">{log.map((l, i) => <li key={i}>{l}</li>)}</ol>}
    </div>
  );
}
