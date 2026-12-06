import { z } from 'zod';
import type { Node } from './node';
import type { Project } from './project';
import { getComponent } from './registry';
import { styleSchema } from './style';

export interface NodeLocation {
  node: Node;
  /** null when the node is a screen root. */
  parent: Node | null;
  index: number;
}

function locateIn(node: Node, parent: Node | null, index: number, id: string): NodeLocation | undefined {
  if (node.id === id) return { node, parent, index };
  for (const [i, child] of node.children.entries()) {
    const found = locateIn(child, node, i, id);
    if (found) return found;
  }
  return undefined;
}

/** Finds a node (and where it sits) anywhere in the project. */
export function locateNode(project: Project, id: string): NodeLocation | undefined {
  for (const screen of project.screens) {
    const found = locateIn(screen.root, null, 0, id);
    if (found) return found;
  }
  return undefined;
}

/** True if `id` is `ancestor` itself or anywhere below it. */
export function isSelfOrDescendant(ancestor: Node, id: string): boolean {
  return locateIn(ancestor, null, 0, id) !== undefined;
}

const propsRecord = z.record(z.string(), z.unknown());

/** A fresh node with the registry's default props and style. Throws on an unknown type. */
export function createNode(type: string, id: string): Node {
  const def = getComponent(type);
  if (!def) throw new Error(`Unknown component type "${type}"`);
  return {
    id,
    type,
    props: propsRecord.parse(def.defaultProps),
    style: styleSchema.parse(def.defaultStyle),
    children: [],
  };
}

/** Deep copy of a subtree where every node gets a fresh id from `makeId` (called parent-first). */
export function cloneNode(node: Node, makeId: (type: string) => string): Node {
  return {
    id: makeId(node.type),
    type: node.type,
    props: propsRecord.parse(JSON.parse(JSON.stringify(node.props))),
    style: styleSchema.parse(node.style),
    children: node.children.map((child) => cloneNode(child, makeId)),
    ...(node.bindings ? { bindings: JSON.parse(JSON.stringify(node.bindings)) } : {}),
    ...(node.visibilityCondition ? { visibilityCondition: JSON.parse(JSON.stringify(node.visibilityCondition)) } : {}),
  };
}
