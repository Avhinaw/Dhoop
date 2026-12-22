import { useMemo, useState } from 'react';
import { BookmarkPlus, Search, Trash2 } from 'lucide-react';
import { blocks, listComponents, type ComponentCategory, type ComponentSymbol } from '@dhoop/schema';
import { sectionTitle } from '../../ui/primitives';
import { beginTargetDrag } from '../drag/actions';
import { metaFor } from '../componentMeta';
import { useEditorStore } from '../store';

const EMPTY_SYMBOLS: readonly ComponentSymbol[] = [];

const card = 'min-w-0 cursor-grab touch-none select-none rounded-xl border border-stone-200 bg-white p-3 text-left transition hover:border-orange-300 hover:shadow-sm active:cursor-grabbing';
const categories: readonly ComponentCategory[] = ['Form', 'Media', 'Advanced'];

/** Searchable component library. Drag items onto the canvas, or click to add near the selection. */
export function AddPanel() {
  const addNode = useEditorStore((s) => s.addNode);
  const addComponent = useEditorStore((s) => s.addComponent);
  const insertBlock = useEditorStore((s) => s.insertBlock);
  const insertSymbol = useEditorStore((s) => s.insertSymbol);
  const deleteSymbol = useEditorStore((s) => s.deleteSymbol);
  const symbols = useEditorStore((s) => s.project.components ?? EMPTY_SYMBOLS);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ComponentCategory | 'All'>('All');
  const normalizedQuery = query.trim().toLowerCase();
  const allComponents = useMemo(() => listComponents().filter((def) => def.type !== 'View'), []);
  const filtered = useMemo(() => allComponents.filter((def) => {
    const matchesCategory = category === 'All' || def.category === category;
    const text = `${def.label} ${def.type} ${def.description ?? ''}`.toLowerCase();
    return matchesCategory && (!normalizedQuery || text.includes(normalizedQuery));
  }), [allComponents, category, normalizedQuery]);

  return (
    <div className="overflow-x-hidden p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className={sectionTitle}>Components</h2>
        <span className="text-[10px] text-stone-400">{filtered.length}/{allComponents.length}</span>
      </div>
      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-stone-400" aria-hidden />
        <input aria-label="Search components" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search components" className="w-full rounded-lg border border-stone-300 bg-white py-1.5 pl-8 pr-2 text-sm outline-none focus:border-orange-500" />
      </label>
      <div role="tablist" aria-label="Component categories" className="mb-4 flex flex-wrap gap-1.5">
        {(['All', ...categories] as const).map((item) => (
          <button key={item} type="button" role="tab" aria-selected={category === item} onClick={() => setCategory(item)} className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ${category === item ? 'bg-orange-100 text-orange-800' : 'bg-stone-100 text-stone-500 hover:text-stone-800'}`}>
            {item}
          </button>
        ))}
      </div>
      <div className="mb-6 grid grid-cols-2 gap-2">
        {filtered.map((def) => {
          const { label, hint, icon: Icon } = metaFor(def.type, def.label);
          return (
            <button key={def.type} type="button" aria-label={`Add ${label}`} title={def.description ?? hint} className={card} onPointerDown={(event) => {
              if (event.button !== 0) return;
              beginTargetDrag({ x: event.clientX, y: event.clientY }, {
                dragging: { kind: 'new', type: def.type },
                label,
                onDrop: (target) => addNode(target.parentId, def.type, target.index),
                onClick: () => addComponent(def.type),
              });
            }}>
              <Icon className="mb-2 h-5 w-5 text-orange-600" aria-hidden />
              <div className="text-sm font-medium text-stone-800">{label}</div>
              <div className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-stone-500">{def.description ?? hint}</div>
            </button>
          );
        })}
        {filtered.length === 0 && <p className="col-span-2 rounded-lg bg-stone-50 p-3 text-xs text-stone-500">No components match your search.</p>}
      </div>

      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className={sectionTitle}>Reusable Components</h2>
          <span className="text-[10px] text-stone-400">{symbols.length}</span>
        </div>
        {symbols.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50/50 p-3 text-xs leading-relaxed text-stone-500">
            Select any element, group, or page and click <BookmarkPlus className="inline h-3.5 w-3.5 text-orange-600" /> <strong>Save as reusable component</strong> to reuse it across any screen.
          </p>
        ) : (
          <div className="grid gap-2">
            {symbols.map((sym) => (
              <div key={sym.id} className="group relative flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Insert ${sym.name} symbol`}
                  className={`${card} flex-1 pr-8`}
                  onPointerDown={(event) => {
                    if (event.button !== 0) return;
                    beginTargetDrag({ x: event.clientX, y: event.clientY }, {
                      dragging: { kind: 'block' },
                      label: sym.name,
                      onDrop: (target) => insertSymbol(sym.id, { parentId: target.parentId, index: target.index }),
                      onClick: () => insertSymbol(sym.id),
                    });
                  }}
                >
                  <div className="text-sm font-medium text-stone-800">{sym.name}</div>
                  <div className="mt-0.5 text-xs text-stone-500">
                    Reusable {sym.root.type} ({sym.root.children.length} items)
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${sym.name} symbol`}
                  title="Delete reusable component"
                  onClick={() => deleteSymbol(sym.id)}
                  className="absolute right-2 top-2 rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <h2 className={sectionTitle}>Blocks</h2>
      <div className="grid gap-2">
        {blocks.map((block) => (
          <button key={block.id} type="button" aria-label={`Add ${block.name} block`} className={card} onPointerDown={(event) => {
            if (event.button !== 0) return;
            beginTargetDrag({ x: event.clientX, y: event.clientY }, {
              dragging: { kind: 'block' }, label: block.name,
              onDrop: (target) => insertBlock(block.id, { parentId: target.parentId, index: target.index }),
              onClick: () => insertBlock(block.id),
            });
          }}>
            <div className="text-sm font-medium text-stone-800">{block.name}</div>
            <div className="mt-0.5 text-xs text-stone-500">{block.description}</div>
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-stone-400">Drag onto the canvas, or click to add next to what&apos;s selected. Components are shared by preview and React Native code generation.</p>
      <p className="mt-2 text-xs leading-relaxed text-stone-400">StyleSheet styles are edited on each element and generated in the exported React Native code.</p>
      <p className="mt-2 text-xs leading-relaxed text-stone-400">Select a Button or Pressable to connect it to another screen.</p>
    </div>
  );
}
