import type { MouseEvent } from 'react';
import { EDITOR_ID_PREFIX, NodeRenderer, nodeIdFromDomId } from '@dhoop/renderer';
import { PhoneFrame } from '../PhoneFrame';
import { useEditorStore } from './store';

/** The phone preview; clicking a component selects it, clicking elsewhere clears the selection. */
export function Preview() {
  const screen = useEditorStore((s) => s.project.screens[0]);
  const selectedId = useEditorStore((s) => s.selectedNodeId);
  const selectNode = useEditorStore((s) => s.selectNode);

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target instanceof Element ? event.target : null;
    const hit = target?.closest(`[id^="${EDITOR_ID_PREFIX}"]`);
    selectNode(hit ? nodeIdFromDomId(hit.id) : null);
  };

  return (
    <PhoneFrame>
      {/* Plain div wrapper: a click here is the delegated handler for the whole tree. */}
      <div className="flex flex-1 flex-col" onClick={onClick}>
        {screen ? <NodeRenderer node={screen.root} editor={{ selectedId }} /> : <p>No screens</p>}
      </div>
    </PhoneFrame>
  );
}
