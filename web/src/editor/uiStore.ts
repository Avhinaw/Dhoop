import { create } from 'zustand';

export type Mode = 'regular' | 'advanced';
export type LeftTab = 'add' | 'layers';
export type RightTab = 'screens' | 'data' | 'properties' | 'foundation' | 'code' | 'json';
export type DeviceType = 'mobile' | 'tablet';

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
  hoveredId: string | null;
  /** Node whose text is being edited in place on the canvas. */
  editingId: string | null;

  setMode: (mode: Mode) => void;
  setLeftTab: (tab: LeftTab) => void;
  setRightTab: (tab: RightTab) => void;
  setDeviceType: (type: DeviceType) => void;
  setViewportPreset: (presetId: string) => void;
  setViewportSize: (width: number, height: number) => void;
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
  hoveredId: null,
  editingId: null,

  // Switching modes returns the inspector to the default Properties tab.
  setMode: (mode) => set({ mode, leftTab: 'add', rightTab: 'properties' }),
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
    hoveredId: null,
    editingId: null,
  });
