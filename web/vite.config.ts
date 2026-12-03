import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // The renderer imports `react-native`; in the browser that is react-native-web.
    alias: { 'react-native': 'react-native-web' },
    dedupe: ['react', 'react-dom'],
  },
});
