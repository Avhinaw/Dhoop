import { create } from 'zustand';
import type { AuthUser, ProjectSummary } from './cloudApi';

interface ActiveCloudProject {
  id: string;
  name: string;
  revision: number;
}

interface CloudState {
  user: AuthUser | null;
  activeProject: ActiveCloudProject | null;
  saveMessage: string | null;
  setUser: (user: AuthUser | null) => void;
  setActiveProject: (project: ActiveCloudProject | null) => void;
  updateActiveProject: (project: Partial<ActiveCloudProject>) => void;
  setSaveMessage: (message: string | null) => void;
}

export const useCloudStore = create<CloudState>()((set) => ({
  user: null,
  activeProject: null,
  saveMessage: null,
  setUser: (user) => set({ user }),
  setActiveProject: (activeProject) => set({ activeProject, saveMessage: null }),
  updateActiveProject: (patch) =>
    set((state) => ({
      activeProject: state.activeProject ? { ...state.activeProject, ...patch } : null,
    })),
  setSaveMessage: (saveMessage) => set({ saveMessage }),
}));

export type { ProjectSummary };
