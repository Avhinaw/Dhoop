import type { Project } from './project';
import { defaultProjectIr } from './ir';

/** Hardcoded sample using View, Text and Button. */
export const sampleProject: Project = {
  schemaVersion: 1,
  name: 'Sample App',
  ...defaultProjectIr,
  screens: [
    {
      id: 'screen-home',
      name: 'Home',
      root: {
        id: 'root',
        type: 'View',
        props: {},
        style: {
          flex: 1,
          padding: 24,
          gap: 16,
          justifyContent: 'center',
          backgroundColor: '#ffffff',
        },
        children: [
          {
            id: 'title',
            type: 'Text',
            props: { text: 'Welcome to Dhoop' },
            style: { fontSize: 28, fontWeight: 'bold', color: '#111111', textAlign: 'center' },
            children: [],
          },
          {
            id: 'subtitle',
            type: 'Text',
            props: { text: 'Built from a JSON tree.' },
            style: { fontSize: 16, color: '#555555', textAlign: 'center' },
            children: [],
          },
          {
            id: 'cta',
            type: 'Button',
            props: { title: 'Get started', color: '#6d28d9' },
            style: {},
            children: [],
          },
        ],
      },
    },
  ],
};
