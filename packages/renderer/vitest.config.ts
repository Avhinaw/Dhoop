import { defineConfig } from 'vitest/config';

// Same alias the web app uses, so tests render with react-native-web.
export default defineConfig({
  resolve: { alias: { 'react-native': 'react-native-web' } },
  test: { include: ['test/**/*.test.tsx'] },
});
