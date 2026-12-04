import { create } from 'zustand';

export type Mode = 'regular' | 'advanced';
export type LeftTab = 'add' | 'layers';
export type RightTab = 'properties' | 'code' | 'json';

interface UiState {
  mode: Mode;
  leftTab: LeftTab;
  rightTab: RightTab;
  hoveredId: string | null;
  /** Node whose text is being edited in place on the canvas. */
  editingId: string | null;

  setMode: (mode: Mode) => void;
  setLeftTab: (tab: LeftTab) => void;
  setRightTab: (tab: RightTab) => void;
  setHovered: (id: string | null) => void;
  setEditing: (id: string | null) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  mode: 'regular',
  leftTab: 'add',
  rightTab: 'properties',
  hoveredId: null,
  editingId: null,

  // Regular has no tabs, so always land on the default ones when switching.
  setMode: (mode) => set({ mode, leftTab: 'add', rightTab: 'properties' }),
  setLeftTab: (leftTab) => set({ leftTab }),
  setRightTab: (rightTab) => set({ rightTab }),
  setHovered: (hoveredId) => set((s) => (s.hoveredId === hoveredId ? s : { hoveredId })),
  setEditing: (editingId) => set({ editingId }),
}));

export const resetUiStore = (): void =>
  useUiStore.setState({ mode: 'regular', leftTab: 'add', rightTab: 'properties', hoveredId: null, editingId: null });
