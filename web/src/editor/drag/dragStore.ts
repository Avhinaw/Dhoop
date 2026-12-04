import { create } from 'zustand';
import type { Dragging, DropTarget, Point } from './geometry';

interface DragState {
  dragging: Dragging | null;
  label: string;
  point: Point | null;
  target: DropTarget | null;
  start: (dragging: Dragging, label: string, point: Point) => void;
  move: (point: Point, target: DropTarget | null) => void;
  end: () => void;
}

/** Live state of a structured drag (ghost position and the drop indicator). */
export const useDragStore = create<DragState>()((set) => ({
  dragging: null,
  label: '',
  point: null,
  target: null,
  start: (dragging, label, point) => set({ dragging, label, point, target: null }),
  move: (point, target) => set({ point, target }),
  end: () => set({ dragging: null, point: null, target: null }),
}));
