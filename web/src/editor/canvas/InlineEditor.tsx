import { useEffect, useRef, useState } from 'react';
import { getComponent, locateNode } from '@dhoop/schema';
import { nodeElement } from '../drag/dom';
import type { Rect } from '../drag/geometry';
import { useEditorStore } from '../store';
import { useUiStore } from '../uiStore';

/** The prop edited in place for a node (the first text field in its registry definition). */
export function inlineTextKey(type: string): string | null {
  return getComponent(type)?.fields.find((f) => f.kind === 'text')?.key ?? null;
}

/** Types straight onto the canvas: Enter saves, Escape cancels, clicking away saves. */
export function InlineEditor({ nodeId, rect }: { nodeId: string; rect: Rect }) {
  const node = useEditorStore((s) => locateNode(s.project, nodeId)?.node);
  const updateProps = useEditorStore((s) => s.updateProps);
  const setEditing = useUiStore((s) => s.setEditing);
  const key = node ? inlineTextKey(node.type) : null;
  const initial = node && key && typeof node.props[key] === 'string' ? String(node.props[key]) : '';
  const [value, setValue] = useState(initial);
  const [invalid, setInvalid] = useState(false);
  const field = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const done = useRef(false);

  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  if (!node || !key) return null;

  const finish = (save: boolean) => {
    if (done.current) return;
    if (save && value !== initial) {
      const result = updateProps(nodeId, { [key]: value });
      if (!result.ok) {
        setInvalid(true);
        return;
      }
    }
    done.current = true;
    setEditing(null);
  };

  const el = nodeElement(nodeId);
  const computed = el ? getComputedStyle(el) : null;
  const multiline = node.type === 'Text';
  const style = {
    left: rect.x,
    top: rect.y,
    width: Math.max(rect.width, 80),
    minHeight: Math.max(rect.height, 28),
    fontFamily: computed?.fontFamily,
    fontSize: computed?.fontSize,
    fontWeight: computed?.fontWeight,
    fontStyle: computed?.fontStyle,
    letterSpacing: computed?.letterSpacing,
    textAlign: computed?.textAlign as 'left' | 'center' | 'right' | undefined,
    textTransform: computed?.textTransform as 'none' | 'uppercase' | 'lowercase' | 'capitalize' | undefined,
    lineHeight: computed?.lineHeight,
  };
  const className = `glass-inline-editor pointer-events-auto absolute resize-none rounded-sm bg-white/95 px-1 text-stone-900 outline-none ring-2 ${
    invalid ? 'ring-red-500' : 'ring-orange-500'
  }`;
  const common = {
    ref: field,
    'data-keep-selection': true,
    'aria-label': 'Edit text',
    value,
    style,
    className,
    onChange: (e: { target: { value: string } }) => {
      setValue(e.target.value);
      setInvalid(false);
    },
    onBlur: () => finish(true),
    onKeyDown: (e: React.KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') finish(false);
      else if (e.key === 'Enter' && (!multiline || !e.shiftKey)) {
        e.preventDefault();
        finish(true);
      }
    },
  };

  return multiline ? <textarea {...common} rows={1} /> : <input {...common} />;
}
