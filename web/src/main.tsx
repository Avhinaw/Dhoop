import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'locomotive-scroll/locomotive-scroll.css';
import './index.css';
import { App } from './App';
import { ThemeCaptureView } from './editor/Templates';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root element');

const isThemeCapture = new URLSearchParams(window.location.search).get('themeCapture') === '1';

createRoot(rootEl).render(
  <StrictMode>
    {isThemeCapture ? <ThemeCaptureView /> : <App />}
  </StrictMode>,
);
