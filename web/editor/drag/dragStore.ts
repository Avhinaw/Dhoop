import { create } from 'zustand';
import type { Dragging, DropTarget, Point } from './geometry';

export type DropArea = 'canvas' | 'layers' | null;

interface DragState {
  dragging: Dragging | null;
  label: string;
  point: Point | null;
  target: DropTarget | null;
  area: DropArea;
  start: (dragging: Dragging, label: string, point: Point) => void;
  move: (point: Point, target: DropTarget | null, area: DropArea) => void;
  end: () => void;
}

/** Live state of a structured drag (ghost position and the drop indicator). */
export const useDragStore = create<DragState>()((set) => ({
  dragging: null,
  label: '',
  point: null,
  target: null,
  area: null,
  start: (dragging, label, point) => set({ dragging, label, point, target: null, area: null }),
  move: (point, target, area) => set({ point, target, area }),
  end: () => set({ dragging: null, point: null, target: null, area: null }),
}));
