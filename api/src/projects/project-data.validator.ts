/**
 * Structural validation of a project's data (its screens and component trees).
 *
 * This checks shape and safety limits, not which components exist or which props/styles
 * are valid for them. That deeper, registry-aware check lives in @dhoop/schema; to enforce
 * it on the server too, replace `validateProjectData` with a call to its `parseProject`
 * (this is the only place that needs to change).
 */
export const CURRENT_SCHEMA_VERSION = 1;

export interface DataIssue {
  path: string;
  message: string;
}

export const LIMITS = {
  screens: 50,
  nodes: 5000,
  treeDepth: 50,
  valueDepth: 10,
  idLength: 100,
  nameLength: 100,
  typeLength: 50,
  maxIssues: 20,
} as const;

const TYPE_PATTERN = /^[A-Za-z][A-Za-z0-9]*$/;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isShortString = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length >= 1 && value.length <= max;

/** Keys MongoDB treats as operators or paths, plus prototype pollution. */
const isUnsafeKey = (key: string): boolean => key.startsWith('$') || key.includes('.') || key === '__proto__';

export function validateProjectData(schemaVersion: unknown, screens: unknown): DataIssue[] {
  const issues: DataIssue[] = [];
  const add = (path: string, message: string): void => {
    if (issues.length < LIMITS.maxIssues) issues.push({ path, message });
  };

  if (!Number.isInteger(schemaVersion) || (schemaVersion as number) < 1) {
    add('schemaVersion', 'must be a positive integer');
  } else if ((schemaVersion as number) > CURRENT_SCHEMA_VERSION) {
    add('schemaVersion', `is newer than the supported version (${CURRENT_SCHEMA_VERSION})`);
  }

  if (!Array.isArray(screens)) {
    add('screens', 'must be an array');
    return issues;
  }
  if (screens.length > LIMITS.screens) add('screens', `can have at most ${LIMITS.screens} screens`);

  const seenIds = new Set<string>();
  let nodeCount = 0;

  const checkValues = (value: unknown, path: string, depth: number): void => {
    if (depth > LIMITS.valueDepth) return add(path, `is nested deeper than ${LIMITS.valueDepth} levels`);
    if (Array.isArray(value)) return value.forEach((item, i) => checkValues(item, `${path}[${i}]`, depth + 1));
    if (isPlainObject(value)) {
      for (const [key, child] of Object.entries(value)) {
        if (isUnsafeKey(key)) add(`${path}.${key}`, 'is not an allowed key');
        else checkValues(child, `${path}.${key}`, depth + 1);
      }
    }
  };

  const checkNode = (node: unknown, path: string, depth: number): void => {
    if (!isPlainObject(node)) return add(path, 'must be an object');
    if (depth > LIMITS.treeDepth) return add(path, `is nested deeper than ${LIMITS.treeDepth} levels`);
    if (++nodeCount > LIMITS.nodes) {
      if (nodeCount === LIMITS.nodes + 1) add(path, `project can have at most ${LIMITS.nodes} nodes`);
      return;
    }

    if (!isShortString(node.id, LIMITS.idLength)) add(`${path}.id`, `must be a string of 1-${LIMITS.idLength} characters`);
    else if (seenIds.has(node.id)) add(`${path}.id`, `duplicate id "${node.id}"`);
    else seenIds.add(node.id);

    if (!isShortString(node.type, LIMITS.typeLength) || !TYPE_PATTERN.test(node.type)) {
      add(`${path}.type`, 'must be a component name (letters and digits, starting with a letter)');
    }
    for (const field of ['props', 'style'] as const) {
      if (!isPlainObject(node[field])) add(`${path}.${field}`, 'must be an object');
      else checkValues(node[field], `${path}.${field}`, 1);
    }
    if (!Array.isArray(node.children)) add(`${path}.children`, 'must be an array');
    else node.children.forEach((child, i) => checkNode(child, `${path}.children[${i}]`, depth + 1));
  };

  const screenIds = new Set<string>();
  screens.slice(0, LIMITS.screens).forEach((screen, i) => {
    const path = `screens[${i}]`;
    if (!isPlainObject(screen)) return add(path, 'must be an object');
    if (!isShortString(screen.id, LIMITS.idLength)) add(`${path}.id`, `must be a string of 1-${LIMITS.idLength} characters`);
    else if (screenIds.has(screen.id)) add(`${path}.id`, `duplicate screen id "${screen.id}"`);
    else screenIds.add(screen.id);
    if (!isShortString(screen.name, LIMITS.nameLength)) add(`${path}.name`, `must be a string of 1-${LIMITS.nameLength} characters`);
    checkNode(screen.root, `${path}.root`, 1);
  });

  return issues;
}

/** A blank project: one screen with an empty full-height View. */
export function defaultScreens(): Record<string, unknown>[] {
  return [
    {
      id: 'screen-home',
      name: 'Home',
      root: { id: 'root', type: 'View', props: {}, style: { flex: 1 }, children: [] },
    },
  ];
}
