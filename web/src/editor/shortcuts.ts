import { useEffect } from 'react';
import { useEditorStore } from './store';
import { useUiStore } from './uiStore';

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** Delete, duplicate, undo/redo and Escape. Ignored while typing in a field or in Play preview. */
export function useShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (useUiStore.getState().previewMode === 'play') return;
      const store = useEditorStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      const id = store.selectedNodeId;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        store.redo();
      } else if (mod && e.key.toLowerCase() === 'd' && id) {
        e.preventDefault();
        store.duplicateNode(id);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && id) {
        e.preventDefault();
        store.deleteNode(id);
      } else if (e.key === 'Escape') {
        store.selectNode(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
