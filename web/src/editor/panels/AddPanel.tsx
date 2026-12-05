import { blocks, listComponents } from '@dhoop/schema';
import { sectionTitle } from '../../ui/primitives';
import { beginTargetDrag } from '../drag/actions';
import { metaFor } from '../componentMeta';
import { useEditorStore } from '../store';

const card =
  'cursor-grab touch-none select-none rounded-xl border border-stone-200 bg-white p-3 text-left transition hover:border-orange-300 hover:shadow-sm active:cursor-grabbing';

/** Elements and ready-made blocks. Drag them onto the canvas, or click to add near the selection. */
export function AddPanel() {
  const addNode = useEditorStore((s) => s.addNode);
  const addComponent = useEditorStore((s) => s.addComponent);
  const insertBlock = useEditorStore((s) => s.insertBlock);

  return (
    <div className="p-4">
      <h2 className={sectionTitle}>Elements</h2>
      <div className="mb-6 grid grid-cols-2 gap-2">
        {listComponents().map((def) => {
          const { label, hint, icon: Icon } = metaFor(def.type, def.label);
          return (
            <button
              key={def.type}
              type="button"
              aria-label={`Add ${label}`}
              title={hint}
              className={card}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                beginTargetDrag(
                  { x: e.clientX, y: e.clientY },
                  {
                    dragging: { kind: 'new', type: def.type },
                    label,
                    onDrop: (t) => addNode(t.parentId, def.type, t.index),
                    onClick: () => addComponent(def.type),
                  },
                );
              }}
            >
              <Icon className="mb-2 h-5 w-5 text-orange-600" aria-hidden />
              <div className="text-sm font-medium text-stone-800">{label}</div>
            </button>
          );
        })}
      </div>

      <h2 className={sectionTitle}>Blocks</h2>
      <div className="grid gap-2">
        {blocks.map((block) => (
          <button
            key={block.id}
            type="button"
            aria-label={`Add ${block.name} block`}
            className={card}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              beginTargetDrag(
                { x: e.clientX, y: e.clientY },
                {
                  dragging: { kind: 'block' },
                  label: block.name,
                  onDrop: (t) => insertBlock(block.id, { parentId: t.parentId, index: t.index }),
                  onClick: () => insertBlock(block.id),
                },
              );
            }}
          >
            <div className="text-sm font-medium text-stone-800">{block.name}</div>
            <div className="mt-0.5 text-xs text-stone-500">{block.description}</div>
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-stone-400">
        Drag onto the canvas, or click to add next to what&apos;s selected.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-stone-400">
        StyleSheet styles are edited on each element and generated in the exported React Native code.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-stone-400">
        Select a Button or Pressable to connect it to another screen.
      </p>
    </div>
  );
}
