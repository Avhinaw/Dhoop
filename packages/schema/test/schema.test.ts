import { describe, expect, it } from 'vitest';
import { styleSchema } from '../src/style';
import { getComponent, listComponents } from '../src/registry';
import {
  blocks,
  constrainPercentageWidth,
  evaluateApiCondition,
  animationSchema,
  actionConditionMatches,
  parseProject,
  projectSchema,
  sampleProject,
  styleForTheme,
  type Node,
  type Project,
} from '../src';

const clone = (): Project => JSON.parse(JSON.stringify(sampleProject)) as Project;
const firstRoot = (p: Project): Node => {
  const screen = p.screens[0];
  if (!screen) throw new Error('sample has no screen');
  return screen.root;
};
const firstChild = (p: Project): Node => {
  const child = firstRoot(p).children[0];
  if (!child) throw new Error('sample has no child');
  return child;
};

describe('sample project', () => {
  it('is valid', () => {
    expect(projectSchema.safeParse(sampleProject).success).toBe(true);
  });

  describe('API visibility conditions', () => {
    it('evaluates existence, empty, text, and numeric comparisons', () => {
      expect(evaluateApiCondition({ requestId: 'profile', path: '$.name', operator: 'exists' }, 'Ada')).toBe(true);
      expect(evaluateApiCondition({ requestId: 'profile', path: '$.name', operator: 'isEmpty' }, '')).toBe(true);
      expect(evaluateApiCondition({ requestId: 'profile', path: '$.role', operator: 'equals', value: 'admin' }, 'admin')).toBe(true);
      expect(evaluateApiCondition({ requestId: 'profile', path: '$.role', operator: 'contains', value: 'adm' }, 'admin')).toBe(true);
      expect(evaluateApiCondition({ requestId: 'profile', path: '$.count', operator: 'greaterThan', value: '2' }, 3)).toBe(true);
      expect(evaluateApiCondition({ requestId: 'profile', path: '$.role', operator: 'notExists' }, undefined)).toBe(true);
    });

    it('requires visibility conditions to reference an existing API request', () => {
      const project = clone();
      const title = firstChild(project);
      title.visibilityCondition = { requestId: 'missing', path: '$.active', operator: 'equals', value: 'true' };
      expect(projectSchema.safeParse(project).success).toBe(false);
    });
  });

  it('uses View, Text and Button', () => {
    const types = new Set<string>();
    const walk = (n: Node): void => {
      types.add(n.type);
      n.children.forEach(walk);
    };
    walk(firstRoot(sampleProject));
    expect([...types].sort()).toEqual(['Button', 'Text', 'View']);
  });

  it('normalizes a legacy project into the foundation IR shape', () => {
    const legacy = JSON.parse(JSON.stringify(sampleProject)) as Record<string, unknown>;
    delete legacy.metadata;
    delete legacy.designTokens;
    delete legacy.variables;
    delete legacy.navigation;
    delete legacy.assets;
    delete legacy.customCode;
    const parsed = parseProject(legacy);
    expect(parsed.metadata.packageName).toBe('com.dhoop.app');
    expect(parsed.designTokens.colors).toEqual({});
    expect(parsed.variables).toEqual([]);
    expect(parsed.navigation.mode).toBe('stack');
    expect(parsed.assets).toEqual([]);
    expect(parsed.customCode.dependencies).toEqual({});
  });

  it('validates project variables and navigation routes', () => {
    const project = clone();
    project.variables = [{ id: 'session', name: 'Session', scope: 'user', valueType: 'object', initialValue: {} }];
    project.navigation = {
      mode: 'stack',
      initialScreenId: 'screen-home',
      routes: [{ screenId: 'screen-home', protected: true }],
      deepLinks: {},
    };
    expect(projectSchema.safeParse(project).success).toBe(true);
    expect(projectSchema.safeParse({ ...project, variables: [{ ...project.variables[0], id: 'not valid' }] }).success).toBe(false);
  });

  it('validates animation declarations and applies safe defaults', () => {
    expect(animationSchema.parse({ preset: 'fade' })).toEqual({
      preset: 'fade',
      trigger: 'onLoad',
      duration: 300,
      delay: 0,
      repeat: 0,
      easing: 'easeOut',
    });
    expect(animationSchema.safeParse({ preset: 'wobble' }).success).toBe(false);
    expect(animationSchema.safeParse({ preset: 'fade', duration: -1 }).success).toBe(false);
  });

  it('evaluates Logic Studio conditions and rejects missing action targets', () => {
    expect(actionConditionMatches({ requestId: 'profile', path: '$.active', operator: 'equals', value: 'true' }, true)).toBe(true);
    const project = clone();
    project.screens[0]!.root.children[2]!.actions = [{ id: 'open', type: 'navigate', trigger: 'onPress', screenId: 'missing' }];
    expect(projectSchema.safeParse(project).success).toBe(false);
  });
});

describe('themes and templates', () => {
  it('maps known light palette colors while preserving custom colors', () => {
    expect(styleForTheme({ backgroundColor: '#ffffff', color: '#111111', borderColor: '#123456' }, 'dark')).toEqual({
      backgroundColor: '#171717',
      color: '#fafaf9',
      borderColor: '#123456',
    });
    expect(styleForTheme({ color: '#ffffff' }, 'dark')).toEqual({ color: '#ffffff' });
    expect(styleForTheme({ backgroundColor: '#ffffff' }, 'light')).toEqual({ backgroundColor: '#ffffff' });
  });

  it('caps percentage widths at the parent while leaving fixed pixel sizes unrestricted', () => {
    expect(constrainPercentageWidth({ width: '100%' })).toEqual({ width: '100%', maxWidth: '100%' });
    expect(constrainPercentageWidth({ width: '100%' }, 'row')).toEqual({
      width: '100%',
      maxWidth: '100%',
      flexShrink: 1,
    });
    expect(constrainPercentageWidth({ width: '50%' })).toEqual({ width: '50%', maxWidth: '100%' });
    expect(constrainPercentageWidth({ width: '100%', maxWidth: '80%' })).toEqual({
      width: '100%',
      maxWidth: '80%',
    });
    expect(constrainPercentageWidth({ width: '100%', maxWidth: '150%' })).toEqual({
      width: '100%',
      maxWidth: '100%',
    });
    expect(constrainPercentageWidth({ width: '120%' })).toEqual({ width: '120%' });
    expect(constrainPercentageWidth({ width: 500 })).toEqual({ width: 500 });
    expect(constrainPercentageWidth({ width: '100%', flexShrink: 0 }, 'row')).toEqual({
      width: '100%',
      maxWidth: '100%',
      flexShrink: 0,
    });
  });

  it.each(blocks.map((block) => [block.name, block] as const))(
    'builds a valid %s template',
    (_name, block) => {
      let nextId = 0;
      const root = block.build((type) => `${block.id}-${type}-${nextId++}`);
      const project = clone();
      project.screens[0]?.root.children.push(root);
      expect(projectSchema.safeParse(project).success).toBe(true);
    },
  );
});

describe('project validation rejects bad input', () => {
  it('non-object input', () => {
    expect(() => parseProject(null)).toThrow();
    expect(() => parseProject('nope')).toThrow();
  });

  it('missing name', () => {
    const { name: _name, ...rest } = clone();
    expect(projectSchema.safeParse(rest).success).toBe(false);
  });

  it('wrong schemaVersion', () => {
    expect(projectSchema.safeParse({ ...clone(), schemaVersion: 99 }).success).toBe(false);
  });

  it('rejects unknown themes', () => {
    const p = { ...clone(), theme: 'purple' };
    expect(projectSchema.safeParse(p).success).toBe(false);
  });

  it('unknown component type', () => {
    const p = clone();
    firstChild(p).type = 'Marquee';
    const r = projectSchema.safeParse(p);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain('Unknown component type');
  });

  it('invalid props for a component', () => {
    const p = clone();
    const cta = firstRoot(p).children[2];
    if (!cta) throw new Error('missing button');
    cta.props = { title: '' };
    expect(projectSchema.safeParse(p).success).toBe(false);
  });

  it('unknown prop on a component', () => {
    const p = clone();
    firstChild(p).props = { text: 'hi', bogus: true };
    expect(projectSchema.safeParse(p).success).toBe(false);
  });

  it('children on a leaf component', () => {
    const p = clone();
    const title = firstChild(p);
    title.children = [{ id: 'x', type: 'Text', props: { text: 'a' }, style: {}, children: [] }];
    const r = projectSchema.safeParse(p);
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.message.includes('cannot have children'))).toBe(true);
  });

  it('duplicate node ids', () => {
    const p = clone();
    firstChild(p).id = 'root';
    expect(projectSchema.safeParse(p).success).toBe(false);
  });

  it('rejects duplicate screen ids and unknown navigation destinations', () => {
    const p = clone();
    p.screens.push({ ...p.screens[0]!, name: 'Another screen' });
    const duplicateScreenResult = projectSchema.safeParse(p);
    expect(duplicateScreenResult.success).toBe(false);
    expect(duplicateScreenResult.error?.issues.some((issue) => issue.message.includes('Duplicate screen id'))).toBe(true);

    const withNavigation = clone();
    const button = firstRoot(withNavigation).children[2];
    if (!button) throw new Error('missing button');
    button.props = { ...button.props, navigateTo: 'missing-screen' };
    expect(projectSchema.safeParse(withNavigation).success).toBe(false);
  });

  it('invalid style value', () => {
    const p = clone();
    firstChild(p).style = { backgroundColor: 'not-a-color' };
    expect(projectSchema.safeParse(p).success).toBe(false);
  });

  it('unsupported style key', () => {
    const p = clone();
    firstChild(p).style = { shadowColor: '#000000' } as never;
    expect(projectSchema.safeParse(p).success).toBe(false);
  });
});

describe('style schema', () => {
  it('accepts valid styles', () => {
    expect(
      styleSchema.safeParse({
        flex: 1,
        padding: 8,
        width: '50%',
        maxWidth: '100%',
        color: 'rgba(0,0,0,0.5)',
        fontFamily: 'Inter',
        fontWeight: '600',
        fontStyle: 'italic',
        lineHeight: 24,
        letterSpacing: 0.5,
        textDecorationLine: 'underline',
        textTransform: 'uppercase',
      })
        .success,
    ).toBe(true);
  });

  it.each([
    { padding: -1 },
    { opacity: 2 },
    { width: 'abc' },
    { flexDirection: 'diagonal' },
    { color: 'red' },
    { fontFamily: '   ' },
    { fontStyle: 'oblique' },
  ])('rejects %o', (bad) => {
    expect(styleSchema.safeParse(bad).success).toBe(false);
  });
});

describe('registry', () => {
  it('registers the visual editor components', () => {
    expect(listComponents().map((c) => c.type)).toEqual([
      'View',
      'Text',
      'Button',
      'TextInput',
      'Image',
      'ScrollView',
      'Pressable',
      'Switch',
      'FlatList',
      'SectionList',
      'Alert',
      'ActivityIndicator',
      'Modal',
      'LinearGradient',
      'Card',
      'Badge',
      'Avatar',
      'Divider',
      'ProgressBar',
      'Icon',
      'Repeater',
      'Tabs',
      'BottomSheet',
      'Carousel',
      'Checkbox',
      'Select',
      'MapView',
      'Chart',
      'Video',
      'Audio',
      'WebView',
    ]);
    expect(getComponent('Nope')).toBeUndefined();
  });

  it('provides searchable category and platform metadata for every palette component', () => {
    expect(listComponents().every((component) => component.category && component.description && component.platformSupport?.includes('android'))).toBe(true);
  });

  it.each(listComponents().map((c) => [c.type, c] as const))(
    '%s defaults are valid against its own schemas',
    (_type, def) => {
      expect(def.propsSchema.safeParse(def.defaultProps).success).toBe(true);
      expect(styleSchema.safeParse(def.defaultStyle).success).toBe(true);
    },
  );
});
