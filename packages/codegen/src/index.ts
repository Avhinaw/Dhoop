import {
  ButtonComponent,
  TextComponent,
  ViewComponent,
  parseProject,
  type Node,
  type Project,
} from '@dhoop/schema';

function renderNode(node: Node, depth: number): string {
  const indent = '  '.repeat(depth);
  const style = `style={${JSON.stringify(node.style)}}`;

  switch (node.type) {
    case 'View': {
      ViewComponent.propsSchema.parse(node.props);
      if (node.children.length === 0) return `${indent}<RNView ${style} />`;
      const children = node.children.map((child) => renderNode(child, depth + 1)).join('\n');
      return `${indent}<RNView ${style}>\n${children}\n${indent}</RNView>`;
    }
    case 'Text': {
      const props = TextComponent.propsSchema.parse(node.props);
      const numberOfLines =
        props.numberOfLines === undefined ? '' : ` numberOfLines={${props.numberOfLines}}`;
      return `${indent}<RNText ${style}${numberOfLines}>{${JSON.stringify(props.text)}}</RNText>`;
    }
    case 'Button': {
      const props = ButtonComponent.propsSchema.parse(node.props);
      const color = props.color === undefined ? '' : ` color={${JSON.stringify(props.color)}}`;
      const disabled = props.disabled === undefined ? '' : ` disabled={${props.disabled}}`;
      return [
        `${indent}<RNView ${style}>`,
        `${indent}  <RNButton title={${JSON.stringify(props.title)}}${color}${disabled} onPress={() => {}} />`,
        `${indent}</RNView>`,
      ].join('\n');
    }
    default:
      throw new Error(`Unsupported component type "${node.type}"`);
  }
}

/** Generates the App.tsx source for the project's first screen. */
export function generateExpoApp(input: Project): string {
  const project = parseProject(input);
  const screen = project.screens[0];
  if (!screen) throw new Error('Cannot generate an Expo app without at least one screen');

  return [
    "import { Button as RNButton, Text as RNText, View as RNView } from 'react-native';",
    '',
    'export default function App() {',
    '  return (',
    renderNode(screen.root, 3),
    '  );',
    '}',
    '',
  ].join('\n');
}
