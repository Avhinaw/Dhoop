import { LIMITS, defaultScreens, validateProjectData } from './project-data.validator';

const node = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  type: 'View',
  props: {},
  style: {},
  children: [],
  ...extra,
});
const screen = (root: unknown, id = 's1') => ({ id, name: 'Screen', root });
const messages = (schemaVersion: unknown, screens: unknown): string[] =>
  validateProjectData(schemaVersion, screens).map((i) => `${i.path}: ${i.message}`);
const apiMessages = (apiRequests: unknown, screens: unknown = defaultScreens()): string[] =>
  validateProjectData(1, screens, apiRequests).map((i) => `${i.path}: ${i.message}`);

describe('validateProjectData', () => {
  it('accepts the default blank project and a nested tree', () => {
    expect(validateProjectData(1, defaultScreens())).toEqual([]);
    expect(validateProjectData(1, [screen(node('a', { children: [node('b', { children: [node('c')] })] }))])).toEqual([]);
    expect(validateProjectData(1, [])).toEqual([]);
  });

  it('checks the version and that screens is an array', () => {
    expect(messages(0, [])).toEqual(['schemaVersion: must be a positive integer']);
    expect(messages(1.5, [])[0]).toContain('schemaVersion');
    expect(messages(2, [])[0]).toContain('newer than the supported');
    expect(messages(1, {})).toEqual(['screens: must be an array']);
  });

  it('reports the path of the offending field', () => {
    const out = messages(1, [screen(node('a', { children: [node('b', { type: 'no spaces' })] }))]);
    expect(out).toEqual(['screens[0].root.children[0].type: must be a component name (letters and digits, starting with a letter)']);
  });

  it('requires props, style and children of the right kind', () => {
    const out = messages(1, [screen({ id: 'a', type: 'View', props: [], style: 'x' })]);
    expect(out).toEqual([
      'screens[0].root.props: must be an object',
      'screens[0].root.style: must be an object',
      'screens[0].root.children: must be an array',
    ]);
  });

  it('rejects duplicate node ids across screens and duplicate screen ids', () => {
    expect(messages(1, [screen(node('a'), 's1'), screen(node('a'), 's2')])[0]).toContain('duplicate id "a"');
    expect(messages(1, [screen(node('a'), 's1'), screen(node('b'), 's1')])[0]).toContain('duplicate screen id');
  });

  it('rejects keys that MongoDB would treat as operators or paths', () => {
    expect(messages(1, [screen(node('a', { props: { $set: 1 } }))])[0]).toContain('not an allowed key');
    expect(messages(1, [screen(node('a', { style: { 'a.b': 1 } }))])[0]).toContain('not an allowed key');
    expect(messages(1, [screen(node('a', { props: { nested: { $gt: 1 } } }))])[0]).toContain('not an allowed key');
    expect(messages(1, [screen(node('a', { props: JSON.parse('{"__proto__": {"x": 1}}') }))])[0]).toContain('not an allowed key');
  });

  it('enforces size limits', () => {
    const tooManyScreens = Array.from({ length: LIMITS.screens + 1 }, (_, i) => screen(node(`n${i}`), `s${i}`));
    expect(messages(1, tooManyScreens)[0]).toContain('at most');

    const manyNodes = node('root', { children: Array.from({ length: LIMITS.nodes + 5 }, (_, i) => node(`c${i}`)) });
    expect(messages(1, [screen(manyNodes)].slice(0, 1)).some((m) => m.includes('at most'))).toBe(true);

    let deep: Record<string, unknown> = node('leaf');
    for (let i = 0; i < LIMITS.treeDepth + 2; i++) deep = node(`d${i}`, { children: [deep] });
    expect(messages(1, [screen(deep)]).some((m) => m.includes('nested deeper'))).toBe(true);
  });

  it('caps how many issues it reports', () => {
    const bad = Array.from({ length: 100 }, () => 'x');
    expect(validateProjectData(1, bad).length).toBeLessThanOrEqual(LIMITS.maxIssues);
  });

  it('validates API request definitions and their screen and press-trigger references', () => {
    const screens = [{
      id: 'home',
      name: 'Home',
      root: node('root', { children: [node('button', { type: 'Button' })] }),
    }];
    const request = {
      id: 'load',
      name: 'Load data',
      method: 'GET',
      url: 'https://example.test/data',
      headers: {},
      screenId: 'home',
      trigger: 'press',
      triggerNodeId: 'button',
    };
    expect(apiMessages([request], screens)).toEqual([]);
    expect(apiMessages([{ ...request, screenId: 'missing' }], screens)).toContain(
      'apiRequests[0].screenId: must reference an existing screen',
    );
    expect(apiMessages([{ ...request, triggerNodeId: 'root' }], screens)).toContain(
      'apiRequests[0].triggerNodeId: a press trigger must reference a Button or Pressable',
    );
    expect(apiMessages([{ ...request, method: 'TRACE' }], screens)).toContain(
      'apiRequests[0].method: must be a supported HTTP method',
    );
  });
});
