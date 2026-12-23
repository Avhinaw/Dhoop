import {
  constrainPercentageWidth,
  getComponent,
  parseProject,
  styleForTheme,
  type AppTheme,
  type ApiRequest,
  type LogicAction,
  type Node,
  type Project,
  type Screen,
} from '@dhoop/schema';
import { printChild, printElement, type JsxChild, type JsxElement } from './jsx';
import { toCamelCase, toPascalCase, UniqueNames } from './names';
import { getCodegen } from './registry';
import { printStyleEntry } from './styles';

export interface ScreenOutput {
  componentName: string;
  source: string;
  stylesSource: string | null;
  imports: Set<string>;
}

export function hasNode(root: Node, predicate: (node: Node) => boolean): boolean {
  return predicate(root) || root.children.some((child) => hasNode(child, predicate));
}

function setAttribute(element: JsxElement, name: string, value: string): void {
  const index = element.attrs.findIndex((attribute) => attribute.startsWith(`${name}=`));
  if (index < 0) element.attrs.push(value);
  else element.attrs[index] = value;
}

function logicActionStatement(action: LogicAction): string | null {
  if (action.type === 'navigate' && action.screenId) return `navigate(${JSON.stringify(action.screenId)});`;
  if (action.type === 'apiRequest' && action.requestId) {
    const run = `runApiRequest(${JSON.stringify(action.requestId)})`;
    if (!action.screenId && !action.message) return `void ${run};`;
    const success = action.screenId ? `navigate(${JSON.stringify(action.screenId)});` : '';
    const failure = action.message ? `Alert.alert(${JSON.stringify(action.message)});` : '';
    return `void ${run}.then((ok) => { if (ok) { ${success} } else { ${failure} } });`;
  }
  if ((action.type === 'setVariable' || action.type === 'createVariable' || action.type === 'updateVariable') && action.variableId) {
    return `setInputValue(${JSON.stringify(action.variableId)}, ${JSON.stringify(String(action.value ?? ''))});`;
  }
  if (action.type === 'deleteVariable' && action.variableId) {
    return `setInputValue(${JSON.stringify(action.variableId)}, '');`;
  }
  if (action.type === 'getVariable' && action.variableId && action.targetVariableId) {
    return `setInputValue(${JSON.stringify(action.targetVariableId)}, String(inputValues[${JSON.stringify(action.variableId)}] ?? ''));`;
  }
  if (action.type === 'appendToArray' && action.variableId) {
    const key = JSON.stringify(action.variableId);
    return `setInputValue(${key}, JSON.stringify([...JSON.parse(inputValues[${key}] || '[]'), ${JSON.stringify(action.value ?? '')}]));`;
  }
  if (action.type === 'removeFromArray' && action.variableId) {
    const key = JSON.stringify(action.variableId);
    return `setInputValue(${key}, JSON.stringify((JSON.parse(inputValues[${key}] || '[]') as unknown[]).filter((item) => String(item) !== ${JSON.stringify(String(action.value ?? ''))})));`;
  }
  if (action.type === 'setObjectProperty' && action.variableId && action.property) {
    const key = JSON.stringify(action.variableId);
    return `setInputValue(${key}, JSON.stringify({ ...JSON.parse(inputValues[${key}] || '{}'), ${JSON.stringify(action.property)}: ${JSON.stringify(action.value ?? '')} }));`;
  }
  if (action.type === 'getObjectProperty' && action.variableId && action.property && action.targetVariableId) {
    const key = JSON.stringify(action.variableId);
    return `setInputValue(${JSON.stringify(action.targetVariableId)}, String((JSON.parse(inputValues[${key}] || '{}') as Record<string, unknown>)[${JSON.stringify(action.property)}] ?? ''));`;
  }
  if (action.type === 'toggleVariable' && action.variableId) {
    const key = JSON.stringify(action.variableId);
    return `setInputValue(${key}, String(inputValues[${key}] !== 'true'));`;
  }
  if ((action.type === 'incrementVariable' || action.type === 'decrementVariable') && action.variableId) {
    const key = JSON.stringify(action.variableId);
    const step = typeof action.value === 'number' ? action.value : Number(action.value ?? 1) || 1;
    const delta = action.type === 'incrementVariable' ? step : -step;
    return `setInputValue(${key}, String((Number(inputValues[${key}] ?? 0) || 0) + (${delta})));`;
  }
  if (action.type === 'showMessage') return `Alert.alert(${JSON.stringify(action.message ?? 'Logic action completed')});`;
  if (action.type === 'wait') return `/* wait ${action.delayMs ?? 1000}ms */`;
  if (action.type === 'setVisibility' && action.targetNodeId) {
    return `setInputValue(${JSON.stringify(`__visible:${action.targetNodeId}`)}, ${JSON.stringify(String(action.visible ?? true))});`;
  }
  if (action.type === 'setStyle' && action.targetNodeId) {
    return `setInputValue(${JSON.stringify(`__style:${action.targetNodeId}:${action.styleProp ?? 'color'}`)}, ${JSON.stringify(typeof action.value === 'string' ? action.value : JSON.stringify(action.value ?? ''))});`;
  }
  if (action.type === 'goBack') return `navigate('__back');`;
  if (action.type === 'openUrl' && action.url) return `/* openUrl: ${JSON.stringify(action.url)} */`;
  if (action.type === 'dataOp' && action.variableId) {
    const outKey = JSON.stringify(action.targetVariableId || action.variableId);
    return `/* dataOp(${action.operation ?? 'concat'}): ${outKey} */`;
  }
  if (action.type === 'loop') {
    if (action.operation === 'break') return `break;`;
    if (action.operation === 'continue') return `continue;`;
    return `/* loop(${action.operation ?? 'repeat'}): ${JSON.stringify(action.variableId ?? '')} */`;
  }
  return null;
}

export function generateScreen(
  screen: Screen,
  componentName: string,
  supportsNavigation: boolean,
  hasRuntime: boolean,
  requests: ApiRequest[],
  theme: AppTheme,
): ScreenOutput {
  const stylesVar = `${toCamelCase(componentName)}Styles`;
  const styleKeys = new UniqueNames();
  const styleLines: string[] = [];
  const imports = new Set<string>();

  const toElement = (node: Node, parentFlexDirection?: Node['style']['flexDirection']): JsxChild => {
    const entry = getCodegen(node.type);
    if (!entry) throw new Error(`No codegen for component type "${node.type}"`);
    entry.imports.forEach((name) => imports.add(name));
    const component = getComponent(node.type);

    const sourceStyle = { ...node.style };
    if (theme === 'dark') {
      if (node.id === screen.root.id) sourceStyle.backgroundColor ??= '#171717';
      if (node.type === 'Text') sourceStyle.color ??= '#fafaf9';
      if (node.type === 'Image' && !node.props.source) sourceStyle.backgroundColor ??= '#292524';
    }
    const {
      backgroundGradientStart,
      backgroundGradientEnd,
      backgroundGradientDirection,
      ...rnStyle
    } = constrainPercentageWidth(styleForTheme(sourceStyle, theme), parentFlexDirection);
    let styleAttrs: string[] = [];
    if (Object.keys(rnStyle).length > 0) {
      const key = styleKeys.next(toCamelCase(node.id), 'node');
      styleLines.push(...printStyleEntry(key, rnStyle));
      const resp = node.responsiveStyles;
      if (resp && (resp.ios || resp.android || resp.web)) {
        imports.add('Platform');
        const platformParts = [
          ...(resp.ios ? [`ios: ${JSON.stringify(resp.ios)}`] : []),
          ...(resp.android ? [`android: ${JSON.stringify(resp.android)}`] : []),
          ...(resp.web ? [`web: ${JSON.stringify(resp.web)}`] : []),
        ];
        styleAttrs = [`style={[${stylesVar}.${key}, Platform.select({ ${platformParts.join(', ')} })]}`];
      } else {
        styleAttrs = [`style={${stylesVar}.${key}}`];
      }
    }

    const sourceBinding = node.bindings?.source;
    const props = sourceBinding && node.type === 'Image'
      ? { ...node.props, source: '__DHOOP_API_BOUND_IMAGE__' }
      : node.props;
    const childFlexDirection = node.style.flexDirection ?? component?.defaultStyle.flexDirection ?? 'column';
    const element = entry.generate(
      props,
      styleAttrs,
      node.children.map((child) => toElement(child, childFlexDirection)),
      theme,
      node.id,
    );
    for (const [property, binding] of Object.entries(node.bindings ?? {})) {
      const value = `getApiValue(apiData[${JSON.stringify(binding.requestId)}], ${JSON.stringify(binding.path)})`;
      if (node.type === 'Text' && property === 'text') {
        element.children = [{ expression: `String(${value} ?? '')` }];
      } else if (node.type === 'Image' && property === 'source') {
        setAttribute(element, 'source', `source={{ uri: String(${value} ?? '') }}`);
      } else if (node.type === 'FlatList' && property === 'items') {
        setAttribute(element, 'data', `data={Array.isArray(${value}) ? ${value} : []}`);
        setAttribute(
          element,
          'renderItem',
          `renderItem={({ item }) => <Text${theme === 'dark' ? ' style={{ color: "#fafaf9" }}' : ''}>{typeof item === "string" ? item : JSON.stringify(item)}</Text>}`,
        );
      }
    }

    if (node.type === 'Button' || node.type === 'Pressable') {
      const actions: string[] = [];
      if (typeof node.props.navigateTo === 'string') {
        actions.push(`navigate(${JSON.stringify(node.props.navigateTo)});`);
      }
      requests
        .filter((request) => request.trigger === 'press' && request.triggerNodeId === node.id)
        .forEach((request) => actions.push(`void runApiRequest(${JSON.stringify(request.id)});`));
      (node.actions ?? [])
        .filter((action) => action.trigger === 'onPress')
        .map(logicActionStatement)
        .filter((statement): statement is string => statement !== null)
        .forEach((statement) => {
          if (statement.includes('Alert.alert')) imports.add('Alert');
          actions.push(statement);
        });
      (node.conditionalBehaviors ?? []).forEach((behavior) => {
        const statements = behavior.actions
          .filter((action) => action.trigger === 'onPress')
          .map(logicActionStatement)
          .filter((statement): statement is string => statement !== null);
        if (statements.length > 0) {
          const { requestId, path, variableId, inputNodeId, operator, value } = behavior.condition;
          const actualExpr = inputNodeId
            ? `inputValues[${JSON.stringify(inputNodeId)}]`
            : variableId
              ? `inputValues[${JSON.stringify(variableId)}]`
              : `getApiValue(apiData[${JSON.stringify(requestId ?? '')}], ${JSON.stringify(path ?? '$')})`;
          const condition = `evaluateApiCondition(${actualExpr}, ${JSON.stringify(operator)}, ${JSON.stringify(value ?? '')})`;
          actions.push(`if (${condition}) { ${statements.join(' ')} }`);
        }
      });
      if (actions.length > (node.props.navigateTo ? 1 : 0)) {
        setAttribute(element, 'onPress', `onPress={() => { ${actions.join(' ')} }}`);
      }
    }
    if (node.type === 'Modal' && hasRuntime) {
      const key = JSON.stringify(`__visible:${node.id}`);
      const fallback = Boolean(node.props.visible);
      setAttribute(
        element,
        'visible',
        `visible={inputValues[${key}] !== undefined ? inputValues[${key}] === 'true' : ${fallback}}`,
      );
    }
    if (node.visibilityCondition) {
      const { requestId, path, variableId, inputNodeId, operator, value } = node.visibilityCondition;
      const actualExpr = inputNodeId
        ? `inputValues[${JSON.stringify(inputNodeId)}]`
        : variableId
          ? `inputValues[${JSON.stringify(variableId)}]`
          : `getApiValue(apiData[${JSON.stringify(requestId ?? '')}], ${JSON.stringify(path ?? '$')})`;
      const condition = `evaluateApiCondition(${actualExpr}, ${JSON.stringify(operator)}, ${JSON.stringify(value ?? '')})`;
      return { expression: `${condition} ? (${printElement(element, 0)}) : null` };
    }
    if (backgroundGradientStart && backgroundGradientEnd) {
      const coords =
        backgroundGradientDirection === 'vertical'
          ? { start: '{ x: 0, y: 0 }', end: '{ x: 0, y: 1 }' }
          : backgroundGradientDirection === 'horizontal'
            ? { start: '{ x: 0, y: 0 }', end: '{ x: 1, y: 0 }' }
            : backgroundGradientDirection === 'diagonalReverse'
              ? { start: '{ x: 1, y: 0 }', end: '{ x: 0, y: 1 }' }
              : { start: '{ x: 0, y: 0 }', end: '{ x: 1, y: 1 }' };
      if (element.tag === 'View') {
        element.tag = 'LinearGradient';
        element.attrs = [
          `colors={[${JSON.stringify(backgroundGradientStart)}, ${JSON.stringify(backgroundGradientEnd)}]}`,
          `start={${coords.start}}`,
          `end={${coords.end}}`,
          ...element.attrs,
        ];
      } else {
        return {
          tag: 'LinearGradient',
          attrs: [
            `colors={[${JSON.stringify(backgroundGradientStart)}, ${JSON.stringify(backgroundGradientEnd)}]}`,
            `start={${coords.start}}`,
            `end={${coords.end}}`,
          ],
          children: [element],
        };
      }
    }
    if (node.animation && node.animation.preset !== 'none') {
      return {
        tag: 'AnimatedNode',
        attrs: [`animation={${JSON.stringify(node.animation)}}`],
        children: [element],
      };
    }
    return element;
  };

  const root = toElement(screen.root);
  const screenProps: string[] = [];
  const screenTypes: string[] = [];
  if (supportsNavigation) {
    screenProps.push('navigate');
    screenTypes.push('navigate: (screenId: string) => void');
  }
  if (hasRuntime) {
    screenProps.push('apiData', 'inputValues', 'setInputValue');
    screenTypes.push(
      'apiData: Record<string, unknown>',
      'inputValues: Record<string, string>',
      'setInputValue: (nodeId: string, value: string) => void',
    );
    if (requests.length > 0) {
      screenProps.push('runApiRequest');
      screenTypes.push('runApiRequest: (requestId: string) => void');
    }
  }
  const signature = screenProps.length
    ? `function ${componentName}({ ${screenProps.join(', ')} }: { ${screenTypes.join('; ')} }) {`
    : `function ${componentName}() {`;
  const source = [signature, '  return (', printChild(root, 2), '  );', '}'].join('\n');

  let stylesSource: string | null = null;
  if (styleLines.length > 0) {
    imports.add('StyleSheet');
    stylesSource = [`const ${stylesVar} = StyleSheet.create({`, ...styleLines, '});'].join('\n');
  }
  return { componentName, source, stylesSource, imports };
}

const HEADER = '// Generated by Dhoop from the project tree. Edit the project, not this file.';

export function apiRuntimeSource(requests: ApiRequest[]): string[] {
  if (requests.length === 0) return [];
  return [
    `const apiRequests = ${JSON.stringify(requests)};`,
    `function replaceApiTokens(value: string, inputs: Record<string, string>, encode: boolean): string {
  return value.replace(/\\{\\{input:([^}]+)\\}\\}/g, (_match, id: string) => {
    const input = inputs[id] ?? '';
    return encode ? encodeURIComponent(input) : input;
  });
}`,
    `function resolveApiBody(value: unknown, inputs: Record<string, string>): unknown {
  if (typeof value === 'string') return replaceApiTokens(value, inputs, false);
  if (Array.isArray(value)) return value.map((item) => resolveApiBody(item, inputs));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, resolveApiBody(child, inputs)]));
  }
  return value;
}`,
  ];
}

export const API_VALUE_HELPER = `function getApiValue(data: unknown, path: string): unknown {
  if (path === '' || path === '$') return data;
  const parts = path.replace(/^\\$\\.?/, '').match(/(?:[^.[\\]]+)|\\[(?:\\d+|"(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*')\\]/g) ?? [];
  return parts.reduce<unknown>((current, part) => {
    let key = part;
    if (part.startsWith('[')) {
      const segment = part.slice(1, -1);
      if (segment.startsWith('"')) {
        try { key = JSON.parse(segment) as string; } catch { key = segment.slice(1, -1); }
      } else if (segment.startsWith("'")) {
        key = segment.slice(1, -1).replace(/\\\\(['\\\\])/g, '$1');
      } else {
        key = segment;
      }
    }
    if (current === null || typeof current !== 'object') return undefined;
    return (current as Record<string, unknown>)[key];
  }, data);
}`;

export const API_CONDITION_HELPER = `function evaluateApiCondition(actual: unknown, operator: string, expected: string): boolean {
  if (operator === 'exists') return actual !== undefined && actual !== null;
  if (operator === 'notExists') return actual === undefined || actual === null;
  if (operator === 'isEmpty') return actual === undefined || actual === null || actual === '' || (Array.isArray(actual) && actual.length === 0);
  if (operator === 'isNotEmpty') return !(actual === undefined || actual === null || actual === '' || (Array.isArray(actual) && actual.length === 0));
  if (operator === 'equals') return actual !== undefined && String(actual) === expected;
  if (operator === 'notEquals') return actual !== undefined && String(actual) !== expected;
  if (operator === 'contains') return typeof actual === 'string' ? actual.includes(expected) : Array.isArray(actual) && actual.some((item) => String(item) === expected);
  if (operator === 'greaterThan' || operator === 'lessThan') {
    const actualNumber = typeof actual === 'number' ? actual : Number(actual);
    const expectedNumber = Number(expected);
    if (!Number.isFinite(actualNumber) || !Number.isFinite(expectedNumber)) return false;
    return operator === 'greaterThan' ? actualNumber > expectedNumber : actualNumber < expectedNumber;
  }
  return false;
}`;

export function requestRunnerSource(): string {
  return `const runApiRequest = async (requestId: string): Promise<boolean> => {
    const request = apiRequests.find((item) => item.id === requestId);
    if (!request) return false;
    try {
      const url = replaceApiTokens(request.url, inputValues, true);
      const headers = Object.fromEntries(Object.entries(request.headers).map(([key, value]) => [key, replaceApiTokens(value, inputValues, false)]));
      const body = request.method !== 'GET' && request.body?.trim()
        ? JSON.stringify(resolveApiBody(JSON.parse(request.body), inputValues))
        : undefined;
      if (body && !Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')) headers['Content-Type'] = 'application/json';
      const response = await fetch(url, { method: request.method, headers, ...(body === undefined ? {} : { body }) });
      const text = await response.text();
      let data: unknown = null;
      if (text) {
        try { data = JSON.parse(text); } catch { data = text; }
      }
      if (!response.ok) throw new Error(\`API returned HTTP \${response.status} \${response.statusText}\`.trim());
      setApiData((current) => ({ ...current, [requestId]: data }));
      return true;
    } catch (error) {
      console.error(\`API request "\${request.name}" failed\`, error);
      return false;
    }
  };`;
}

/** Generates the contents of an Expo `App.tsx` from a project tree. */
export function generateExpoApp(input: Project): string {
  const project = parseProject(input);
  const requests = project.apiRequests ?? [];
  const screenNames = new UniqueNames();
  const hasConfiguredNavigation = (node: Node): boolean =>
    typeof node.props.navigateTo === 'string' ||
    (node.actions ?? []).some((action) => (action.type === 'navigate' || action.type === 'apiRequest') && action.screenId !== undefined) ||
    (node.conditionalBehaviors ?? []).some((behavior) => behavior.actions.some((action) => (action.type === 'navigate' || action.type === 'apiRequest') && action.screenId !== undefined)) ||
    node.children.some(hasConfiguredNavigation);
  const supportsNavigation =
    project.screens.length > 1 || project.screens.some((screen) => hasConfiguredNavigation(screen.root));
  const hasRuntime =
    requests.length > 0 ||
    project.screens.some((screen) =>
      hasNode(
        screen.root,
        (node) =>
          node.type === 'TextInput' ||
          (node.type === 'Text' && typeof node.props.text === 'string' && node.props.text.includes('{{var:')) ||
          Object.keys(node.bindings ?? {}).length > 0 ||
          node.visibilityCondition !== undefined ||
          (node.actions?.length ?? 0) > 0 ||
          (node.conditionalBehaviors?.length ?? 0) > 0,
      ),
    );
  const hasScreenLoadRequest = requests.some((request) => request.trigger === 'screenLoad');
  const theme = 'light' as const;
  const screens = project.screens.map((screen) =>
    generateScreen(
      screen,
      screenNames.next(`${toPascalCase(screen.name)}Screen`, 'Screen'),
      supportsNavigation,
      hasRuntime,
      requests,
      theme,
    ),
  );

  const rnImports = [...new Set(screens.flatMap((screen) => [...screen.imports]))].sort();
  const first = screens[0];
  const persistentVars = (project.variables ?? []).filter((v) => v.scope === 'persistent' || v.scope === 'user');
  const initialVarEntries = Object.fromEntries(
    (project.variables ?? [])
      .filter((v) => v.initialValue !== undefined)
      .map((v) => [v.id, String(v.initialValue)]),
  );
  const appLines = ['export default function App() {'];
  if (hasRuntime) {
    appLines.push(
      '  const [apiData, setApiData] = useState<Record<string, unknown>>({});',
      `  const [inputValues, setInputValues] = useState<Record<string, string>>(${JSON.stringify(initialVarEntries)});`,
      persistentVars.length > 0
        ? `  const persistentVarIds = new Set(${JSON.stringify(persistentVars.map((v) => v.id))});`
        : '',
      persistentVars.length > 0
        ? '  const setInputValue = (nodeId: string, value: string) => { setInputValues((current) => ({ ...current, [nodeId]: value })); if (persistentVarIds.has(nodeId)) void AsyncStorage.setItem(`dhoop.var.${nodeId}`, value); };'
        : '  const setInputValue = (nodeId: string, value: string) => setInputValues((current) => ({ ...current, [nodeId]: value }));',
    );
    if (persistentVars.length > 0) {
      appLines.push(
        '  useEffect(() => {',
        `    void Promise.all(${JSON.stringify(persistentVars.map((v) => v.id))}.map(async (id) => [id, await AsyncStorage.getItem(\`dhoop.var.\${id}\`)] as const)).then((entries) => {`,
        '      const restored: Record<string, string> = {};',
        '      for (const [id, val] of entries) { if (val !== null) restored[id] = val; }',
        '      if (Object.keys(restored).length > 0) setInputValues((current) => ({ ...current, ...restored }));',
        '    });',
        '  }, []);',
      );
    }
    if (requests.length > 0) appLines.push(...requestRunnerSource().split('\n').map((line) => `  ${line}`));
  }
  if (supportsNavigation) {
    const firstScreenId = project.screens[0]?.id;
    appLines.push(
      `  const [screenId, setScreenId] = useState(${JSON.stringify(firstScreenId)});`,
      '  const navigate = (nextScreenId: string) => setScreenId(nextScreenId);',
    );
  }
  if (hasScreenLoadRequest) {
    const screenIdExpression = supportsNavigation ? 'screenId' : JSON.stringify(project.screens[0]?.id);
    appLines.push(
      `  useEffect(() => {`,
      `    apiRequests.filter((request) => request.trigger === 'screenLoad' && request.screenId === ${screenIdExpression}).forEach((request) => void runApiRequest(request.id));`,
      `  }, [${supportsNavigation ? 'screenId' : ''}]);`,
    );
  }

  const runtimeProps = hasRuntime
    ? ' apiData={apiData} inputValues={inputValues} setInputValue={setInputValue}' +
      (requests.length > 0 ? ' runApiRequest={runApiRequest}' : '')
    : '';
  if (!first) {
    appLines.push('  return null;');
  } else if (supportsNavigation) {
    appLines.push(
      '  switch (screenId) {',
      ...project.screens.map(
        (screen, index) =>
          `    case ${JSON.stringify(screen.id)}: return <${screens[index]?.componentName} navigate={navigate}${runtimeProps} />;`,
      ),
      `    default: return <${first.componentName} navigate={navigate}${runtimeProps} />;`,
      '  }',
    );
  } else {
    appLines.push(`  return <${first.componentName}${runtimeProps} />;`);
  }
  appLines.push('}');

  const needsUseState = supportsNavigation || hasRuntime;
  const needsUseEffect = hasScreenLoadRequest || (hasRuntime && persistentVars.length > 0);
  const hasGradient = project.screens.some((screen) =>
    hasNode(
      screen.root,
      (node) =>
        node.type === 'LinearGradient' ||
        Boolean(node.style.backgroundGradientStart && node.style.backgroundGradientEnd),
    ),
  );
  const hasIcon = project.screens.some((screen) => hasNode(screen.root, (node) => node.type === 'Icon'));
  const hasMapView = project.screens.some((screen) => hasNode(screen.root, (node) => node.type === 'MapView'));
  const mapSource = screens.map((s) => s.source).join('\n');
  const mapNamed = hasMapView ? ['Marker', 'Circle', 'Polyline'].filter((name) => mapSource.includes(`<${name}`)) : [];
  const mapImport = hasMapView
    ? [
        mapNamed.length > 0
          ? `import MapView, { ${mapNamed.join(', ')} } from 'react-native-maps';`
          : "import MapView from 'react-native-maps';",
      ]
    : [];
  const top = [
    HEADER,
    ...(needsUseState || needsUseEffect
      ? [`import { ${[...(needsUseEffect ? ['useEffect'] : []), ...(needsUseState ? ['useState'] : [])].join(', ')} } from 'react';`]
      : []),
    ...(rnImports.length > 0 ? [`import { ${rnImports.join(', ')} } from 'react-native';`] : []),
    ...(hasGradient ? ["import { LinearGradient } from 'expo-linear-gradient';"] : []),
    ...(hasIcon ? ["import { Ionicons } from '@expo/vector-icons';"] : []),
    ...(hasRuntime && persistentVars.length > 0 ? ["import AsyncStorage from '@react-native-async-storage/async-storage';"] : []),
    ...mapImport,
  ].join('\n');
  const hasBindings = project.screens.some((screen) =>
    hasNode(screen.root, (node) => Object.keys(node.bindings ?? {}).length > 0),
  );
  const hasConditions = project.screens.some((screen) =>
    hasNode(screen.root, (node) => node.visibilityCondition !== undefined || (node.conditionalBehaviors?.length ?? 0) > 0),
  );
  const blocks = [
    top,
    ...apiRuntimeSource(requests),
    ...(hasBindings || hasConditions ? [API_VALUE_HELPER] : []),
    ...(hasConditions ? [API_CONDITION_HELPER] : []),
    ...screens.map((screen) => screen.source),
    appLines.join('\n'),
    ...screens.flatMap((screen) => (screen.stylesSource ? [screen.stylesSource] : [])),
  ];
  return `${blocks.join('\n\n')}\n`;
}
