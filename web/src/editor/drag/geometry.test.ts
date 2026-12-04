import { describe, expect, it } from 'vitest';
import { parseProject, type Node, type Project } from '@dhoop/schema';
import { resizeBox, resolveDrop, resolveLayerDrop, type Rect } from './geometry';

const n = (id: string, type: string, extra: Partial<Node> = {}): Node => ({
  id,
  type,
  props: type === 'Text' ? { text: id } : type === 'Button' ? { title: id } : {},
  style: {},
  children: [],
  ...extra,
});

// root (column) → [a, b, row(row) → [c, d], empty]
const project: Project = parseProject({
  schemaVersion: 1,
  name: 'T',
  screens: [
    {
      id: 's',
      name: 'S',
      root: n('root', 'View', {
        children: [
          n('a', 'Text'),
          n('b', 'Text'),
          n('row', 'View', { style: { flexDirection: 'row' }, children: [n('c', 'Text'), n('d', 'Text')] }),
          n('empty', 'View'),
        ],
      }),
    },
  ],
});

const rects: Record<string, Rect> = {
  root: { x: 0, y: 0, width: 300, height: 600 },
  a: { x: 0, y: 0, width: 300, height: 50 },
  b: { x: 0, y: 50, width: 300, height: 50 },
  row: { x: 0, y: 100, width: 300, height: 100 },
  c: { x: 0, y: 100, width: 150, height: 100 },
  d: { x: 150, y: 100, width: 150, height: 100 },
  empty: { x: 0, y: 200, width: 300, height: 100 },
};
const rectOf = (id: string) => rects[id];
const drop = (x: number, y: number, hitIds: string[], dragging = { kind: 'new', type: 'Text' } as const) =>
  resolveDrop({ project, point: { x, y }, hitIds, rectOf, dragging });

describe('resolveDrop', () => {
  it('drops before a leaf when the pointer is in its top half', () => {
    expect(drop(100, 10, ['a', 'root'])).toMatchObject({ parentId: 'root', index: 0 });
  });

  it('drops after a leaf when the pointer is in its bottom half', () => {
    expect(drop(100, 40, ['a', 'root'])).toMatchObject({ parentId: 'root', index: 1 });
  });

  it('treats a leaf with no children slot as a sibling target', () => {
    expect(drop(100, 90, ['b', 'root'])).toMatchObject({ parentId: 'root', index: 2 });
  });

  it('inserts into an empty container', () => {
    const t = drop(150, 250, ['empty', 'root']);
    expect(t).toMatchObject({ parentId: 'empty', index: 0 });
    expect(t?.indicator.kind).toBe('inside');
  });

  it('places among a container’s children by position along its main axis', () => {
    // pointer inside the row's interior, left of d's middle but right of c's middle
    expect(drop(120, 150, ['row', 'root'])).toMatchObject({ parentId: 'row', index: 1 });
    expect(drop(280, 150, ['row', 'root'])).toMatchObject({ parentId: 'row', index: 2 });
    expect(drop(10, 150, ['row', 'root'])).toMatchObject({ parentId: 'row', index: 0 });
  });

  it('uses a vertical bar in a row and a horizontal bar in a column', () => {
    const inRow = drop(120, 150, ['row', 'root']);
    const inColumn = drop(100, 10, ['a', 'root']);
    expect(inRow?.indicator.kind === 'line' && inRow.indicator.rect.width).toBeLessThan(5);
    expect(inColumn?.indicator.kind === 'line' && inColumn.indicator.rect.height).toBeLessThan(5);
  });

  it('drops beside a container when the pointer is at its edge', () => {
    // 2px from the row's bottom edge, so it goes after "row" in root rather than inside it
    expect(drop(100, 198, ['row', 'root'])).toMatchObject({ parentId: 'root', index: 3 });
  });

  it('lands inside the root when over its empty space', () => {
    expect(drop(100, 400, ['root'])).toMatchObject({ parentId: 'root', index: 4 });
  });

  it('returns null when nothing is under the pointer', () => {
    expect(drop(500, 500, [])).toBeNull();
  });

  describe('moving an existing node', () => {
    it('reports indexes as if the node were already removed', () => {
      // move "a" below "b": in the list without a, b is index 0, so after b is 1
      expect(drop(100, 90, ['b', 'root'], { kind: 'move', nodeId: 'a' } as never)).toMatchObject({
        parentId: 'root',
        index: 1,
      });
    });

    it('refuses to target itself or its descendants', () => {
      const t = resolveDrop({
        project,
        point: { x: 120, y: 150 },
        hitIds: ['c', 'row', 'root'],
        rectOf,
        dragging: { kind: 'move', nodeId: 'row' },
      });
      // c and row are skipped, so the target becomes root (beside nothing: pointer is inside root)
      expect(t?.parentId).toBe('root');
    });
  });

  it('ignores absolutely positioned children when picking a slot', () => {
    const p = parseProject({
      schemaVersion: 1,
      name: 'T',
      screens: [
        {
          id: 's',
          name: 'S',
          root: n('root', 'View', {
            children: [n('free', 'Text', { style: { position: 'absolute', left: 0, top: 0 } }), n('x', 'Text')],
          }),
        },
      ],
    });
    const r: Record<string, Rect> = {
      root: { x: 0, y: 0, width: 300, height: 300 },
      free: { x: 0, y: 0, width: 100, height: 100 },
      x: { x: 0, y: 0, width: 300, height: 40 },
    };
    const t = resolveDrop({
      project: p,
      point: { x: 100, y: 200 },
      hitIds: ['root'],
      rectOf: (id) => r[id],
      dragging: { kind: 'block' },
    });
    expect(t).toMatchObject({ parentId: 'root', index: 2 });
  });
});

describe('resolveLayerDrop', () => {
  it('places a layer before or after the row it targets', () => {
    expect(resolveLayerDrop(project, 'b', { x: 10, y: 52 }, rects.b!, { kind: 'new', type: 'Text' })).toMatchObject({
      parentId: 'root',
      index: 1,
      indicator: { kind: 'line' },
    });
    expect(resolveLayerDrop(project, 'b', { x: 10, y: 98 }, rects.b!, { kind: 'new', type: 'Text' })).toMatchObject({
      parentId: 'root',
      index: 2,
    });
  });

  it('nests into a container when dropped near its middle', () => {
    expect(resolveLayerDrop(project, 'row', { x: 20, y: 150 }, rects.row!, { kind: 'new', type: 'Text' })).toMatchObject({
      parentId: 'row',
      index: 2,
      indicator: { kind: 'inside' },
    });
  });

  it('rejects drops into the dragged layer or its descendants', () => {
    expect(resolveLayerDrop(project, 'c', { x: 20, y: 120 }, rects.c!, { kind: 'move', nodeId: 'row' })).toBeNull();
  });
});

describe('resizeBox', () => {
  const box = { left: 10, top: 20, width: 100, height: 50 };

  it('grows from the south-east corner', () => {
    expect(resizeBox(box, 'se', 20, 10)).toEqual({ left: 10, top: 20, width: 120, height: 60 });
  });

  it('keeps the opposite edge fixed when resizing from the north-west', () => {
    expect(resizeBox(box, 'nw', 10, 5)).toEqual({ left: 20, top: 25, width: 90, height: 45 });
  });

  it('never shrinks below the minimum size', () => {
    const r = resizeBox(box, 'w', 500, 0);
    expect(r.width).toBe(16);
    expect(r.left).toBe(94); // right edge stays at 110
  });
});
