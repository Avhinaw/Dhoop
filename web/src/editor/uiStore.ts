import { create } from 'zustand';

export type Mode = 'regular' | 'advanced';
export type PreviewMode = 'edit' | 'play';
export type LeftTab = 'add' | 'layers';
export type RightTab = 'screens' | 'data' | 'properties' | 'foundation' | 'code' | 'json';
export type DeviceType = 'mobile' | 'tablet';

export interface PlayEvent {
  id: string;
  time: string;
  message: string;
}

export const VIEWPORT_PRESETS = [
  { id: 'mobile-default', label: 'Default phone', type: 'mobile', width: 375, height: 812 },
  { id: 'iphone-se', label: 'iPhone SE', type: 'mobile', width: 375, height: 667 },
  { id: 'iphone-15', label: 'iPhone 15', type: 'mobile', width: 393, height: 852 },
  { id: 'iphone-15-plus', label: 'iPhone 15 Plus', type: 'mobile', width: 430, height: 932 },
  { id: 'pixel-8', label: 'Pixel 8', type: 'mobile', width: 412, height: 915 },
  { id: 'galaxy-s24', label: 'Galaxy S24', type: 'mobile', width: 360, height: 780 },
  { id: 'ipad-mini', label: 'iPad mini', type: 'tablet', width: 768, height: 1024 },
  { id: 'ipad-air', label: 'iPad Air', type: 'tablet', width: 820, height: 1180 },
  { id: 'ipad-pro-11', label: 'iPad Pro 11″', type: 'tablet', width: 834, height: 1194 },
  { id: 'ipad-pro-13', label: 'iPad Pro 13″', type: 'tablet', width: 1024, height: 1366 },
] as const;

interface UiState {
  mode: Mode;
  leftTab: LeftTab;
  rightTab: RightTab;
  deviceType: DeviceType;
  viewportPreset: string;
  viewportWidth: number;
  viewportHeight: number;
  canvasZoom: number;
  autoFit: boolean;
  hoveredId: string | null;
  /** Node whose text is being edited in place on the canvas. */
  editingId: string | null;
  previewMode: PreviewMode;
  diagnosticsOpen: boolean;
  playHistory: string[];
  playEvents: PlayEvent[];
  playToast: string | null;

  setMode: (mode: Mode) => void;
  setPreviewMode: (mode: PreviewMode, initialScreenId?: string) => void;
  setDiagnosticsOpen: (open: boolean) => void;
  pushPlayHistory: (screenId: string) => void;
  popPlayHistory: () => string | undefined;
  clearPlaySession: (initialScreenId?: string) => void;
  logPlayEvent: (message: string) => void;
  setPlayToast: (message: string | null) => void;
  setLeftTab: (tab: LeftTab) => void;
  setRightTab: (tab: RightTab) => void;
  setDeviceType: (type: DeviceType) => void;
  setViewportPreset: (presetId: string) => void;
  setViewportSize: (width: number, height: number) => void;
  setCanvasZoom: (zoom: number) => void;
  fitCanvasZoom: (zoom: number) => void;
  setHovered: (id: string | null) => void;
  setEditing: (id: string | null) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  mode: 'regular',
  leftTab: 'add',
  rightTab: 'properties',
  deviceType: 'mobile',
  viewportPreset: 'mobile-default',
  viewportWidth: 375,
  viewportHeight: 812,
  canvasZoom: 1,
  autoFit: true,
  hoveredId: null,
  editingId: null,
  previewMode: 'edit',
  diagnosticsOpen: false,
  playHistory: [],
  playEvents: [],
  playToast: null,

  // Switching modes returns the inspector to the default Properties tab.
  setMode: (mode) => set({ mode, leftTab: 'add', rightTab: 'properties' }),
  setPreviewMode: (previewMode, initialScreenId) =>
    set((s) => ({
      previewMode,
      hoveredId: null,
      editingId: null,
      playToast: null,
      playHistory: previewMode === 'play' && initialScreenId ? [initialScreenId] : s.playHistory,
      playEvents: previewMode === 'play' ? [] : s.playEvents,
    })),
  setDiagnosticsOpen: (diagnosticsOpen) => set({ diagnosticsOpen }),
  pushPlayHistory: (screenId) =>
    set((s) => ({
      playHistory: s.playHistory[s.playHistory.length - 1] === screenId ? s.playHistory : [...s.playHistory, screenId],
    })),
  popPlayHistory: () => {
    let target: string | undefined;
    set((s) => {
      if (s.playHistory.length <= 1) return s;
      const next = s.playHistory.slice(0, -1);
      target = next[next.length - 1];
      return { playHistory: next };
    });
    return target;
  },
  clearPlaySession: (initialScreenId) =>
    set({
      playHistory: initialScreenId ? [initialScreenId] : [],
      playEvents: [],
      playToast: null,
    }),
  logPlayEvent: (message) =>
    set((s) => ({
      playEvents: [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          message,
        },
        ...s.playEvents,
      ].slice(0, 25),
    })),
  setPlayToast: (playToast) => set({ playToast }),
  setLeftTab: (leftTab) => set({ leftTab }),
  setRightTab: (rightTab) => set({ rightTab }),
  setDeviceType: (deviceType) => {
    const preset = VIEWPORT_PRESETS.find((item) => item.type === deviceType);
    if (preset) {
      set({
        deviceType,
        viewportPreset: preset.id,
        viewportWidth: preset.width,
        viewportHeight: preset.height,
      });
    }
  },
  setViewportPreset: (viewportPreset) => {
    if (viewportPreset === 'custom') {
      set({ viewportPreset });
      return;
    }
    const preset = VIEWPORT_PRESETS.find((item) => item.id === viewportPreset);
    if (preset) {
      set({
        deviceType: preset.type,
        viewportPreset,
        viewportWidth: preset.width,
        viewportHeight: preset.height,
      });
    }
  },
  setViewportSize: (viewportWidth, viewportHeight) =>
    set({ viewportPreset: 'custom', viewportWidth, viewportHeight }),
  setCanvasZoom: (zoom) =>
    set({ canvasZoom: Math.min(1.5, Math.max(0.4, Math.round(zoom * 100) / 100)), autoFit: false }),
  fitCanvasZoom: (zoom) =>
    set({ canvasZoom: Math.min(1.5, Math.max(0.4, Math.round(zoom * 100) / 100)), autoFit: true }),
  setHovered: (hoveredId) => set((s) => (s.hoveredId === hoveredId ? s : { hoveredId })),
  setEditing: (editingId) => set({ editingId }),
}));

export const resetUiStore = (): void =>
  useUiStore.setState({
    mode: 'regular',
    leftTab: 'add',
    rightTab: 'properties',
    deviceType: 'mobile',
    viewportPreset: 'mobile-default',
    viewportWidth: 375,
    viewportHeight: 812,
    canvasZoom: 1,
    autoFit: true,
    hoveredId: null,
    editingId: null,
    previewMode: 'edit',
    diagnosticsOpen: false,
    playHistory: [],
    playEvents: [],
    playToast: null,
  });
