import { create } from 'zustand';

interface ApiRuntimeState {
  responses: Record<string, unknown>;
  errors: Record<string, string>;
  loading: Record<string, boolean>;
  inputValues: Record<string, string>;
  variableValues: Record<string, unknown>;
  bindingMessage: string | null;
  setResponse: (id: string, value: unknown) => void;
  setError: (id: string, message: string) => void;
  setLoading: (id: string, loading: boolean) => void;
  setInputValue: (id: string, value: string) => void;
  setVariableValue: (id: string, value: unknown, persistent?: boolean) => void;
  setBindingMessage: (message: string | null) => void;
  clearRequest: (id: string) => void;
  reset: () => void;
}

const PERSISTENT_VARS_KEY = 'dhoop.play.persistentVars';

function readPersistentVars(): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(PERSISTENT_VARS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const empty = () => ({
  responses: {},
  errors: {},
  loading: {},
  inputValues: {},
  variableValues: readPersistentVars(),
  bindingMessage: null,
});

export const useApiRuntimeStore = create<ApiRuntimeState>()((set) => ({
  ...empty(),
  setResponse: (id, value) =>
    set((state) => ({
      responses: { ...state.responses, [id]: value },
      errors: { ...state.errors, [id]: '' },
      loading: { ...state.loading, [id]: false },
    })),
  setError: (id, message) =>
    set((state) => ({
      errors: { ...state.errors, [id]: message },
      loading: { ...state.loading, [id]: false },
    })),
  setLoading: (id, loading) => set((state) => ({ loading: { ...state.loading, [id]: loading } })),
  setInputValue: (id, value) => set((state) => ({ inputValues: { ...state.inputValues, [id]: value } })),
  setVariableValue: (id, value, persistent = false) =>
    set((state) => {
      const next = { ...state.variableValues, [id]: value };
      if (persistent) {
        try {
          const current = readPersistentVars();
          localStorage.setItem(PERSISTENT_VARS_KEY, JSON.stringify({ ...current, [id]: value }));
        } catch {
          /* storage unavailable */
        }
      }
      return { variableValues: next };
    }),
  setBindingMessage: (bindingMessage) => set({ bindingMessage }),
  clearRequest: (id) =>
    set((state) => {
      const responses = { ...state.responses };
      const errors = { ...state.errors };
      const loading = { ...state.loading };
      delete responses[id];
      delete errors[id];
      delete loading[id];
      return { responses, errors, loading };
    }),
  reset: () => set(empty()),
}));
