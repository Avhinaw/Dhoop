import { projectSchema, type Node, type Project } from '@dhoop/schema';

export type DiagnosticSeverity = 'error' | 'warning';
export type DiagnosticCategory = 'Schema' | 'Navigation' | 'Media' | 'API' | 'Actions';

export interface DiagnosticIssue {
  id: string;
  severity: DiagnosticSeverity;
  category: DiagnosticCategory;
  message: string;
  screenId?: string;
  screenName?: string;
  nodeId?: string;
}

function resolvePathTarget(project: Project, path: (string | number)[]): { screenId?: string; screenName?: string; nodeId?: string } {
  if (path[0] !== 'screens' || typeof path[1] !== 'number') return {};
  const screen = project.screens[path[1]];
  if (!screen) return {};
  let current: Node | undefined = screen.root;
  let i = 2;
  if (path[i] === 'root') i += 1;
  while (current && i < path.length) {
    if (path[i] === 'children' && typeof path[i + 1] === 'number') {
      current = current.children[path[i + 1] as number];
      i += 2;
    } else {
      break;
    }
  }
  return { screenId: screen.id, screenName: screen.name, nodeId: current?.id };
}

export function analyzeProjectDiagnostics(project: Project): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];
  const parsed = projectSchema.safeParse(project);
  if (!parsed.success) {
    parsed.error.issues.forEach((issue, index) => {
      const target = resolvePathTarget(project, issue.path as (string | number)[]);
      issues.push({
        id: `schema-${index}-${issue.path.join('.')}`,
        severity: 'error',
        category: 'Schema',
        message: issue.message,
        ...target,
      });
    });
  }

  const reachable = new Set<string>();
  const initialId = project.navigation?.initialScreenId ?? project.screens[0]?.id;
  if (initialId) reachable.add(initialId);

  const pressTriggerNodes = new Set(
    (project.apiRequests ?? [])
      .filter((req) => req.trigger === 'press' && req.triggerNodeId)
      .map((req) => req.triggerNodeId as string),
  );

  const walk = (node: Node, screenId: string, screenName: string) => {
    if (typeof node.props.navigateTo === 'string' && node.props.navigateTo) {
      reachable.add(node.props.navigateTo);
    }
    for (const action of node.actions ?? []) {
      if (action.screenId) reachable.add(action.screenId);
    }
    for (const behavior of node.conditionalBehaviors ?? []) {
      for (const action of behavior.actions) {
        if (action.screenId) reachable.add(action.screenId);
      }
    }

    if (node.type === 'Image' && !node.props.source && !node.bindings?.source) {
      issues.push({
        id: `img-${node.id}`,
        severity: 'warning',
        category: 'Media',
        message: 'Image has no URL or API data binding.',
        screenId,
        screenName,
        nodeId: node.id,
      });
    }

    if (node.type === 'Button' || node.type === 'Pressable') {
      const hasNav = typeof node.props.navigateTo === 'string' && node.props.navigateTo.length > 0;
      const hasActions = (node.actions?.length ?? 0) > 0;
      const hasBehaviors = (node.conditionalBehaviors?.length ?? 0) > 0;
      const hasApiTrigger = pressTriggerNodes.has(node.id);
      if (!hasNav && !hasActions && !hasBehaviors && !hasApiTrigger) {
        const label = String(node.props.title ?? node.type);
        issues.push({
          id: `action-${node.id}`,
          severity: 'warning',
          category: 'Actions',
          message: `${node.type} "${label}" has no tap action or navigation.`,
          screenId,
          screenName,
          nodeId: node.id,
        });
      }
    }

    node.children.forEach((child) => walk(child, screenId, screenName));
  };

  project.screens.forEach((screen) => walk(screen.root, screen.id, screen.name));

  if (project.screens.length > 1) {
    for (const screen of project.screens) {
      if (!reachable.has(screen.id)) {
        issues.push({
          id: `unreachable-${screen.id}`,
          severity: 'warning',
          category: 'Navigation',
          message: `Screen "${screen.name}" is not reachable from any button or action.`,
          screenId: screen.id,
          screenName: screen.name,
          nodeId: screen.root.id,
        });
      }
    }
  }

  for (const req of project.apiRequests ?? []) {
    const trimmed = req.url.trim();
    if (!trimmed || (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('{{'))) {
      issues.push({
        id: `api-${req.id}`,
        severity: 'warning',
        category: 'API',
        message: `API request "${req.name}" should use an http:// or https:// URL.`,
        screenId: req.screenId,
      });
    }
  }

  return issues;
}
