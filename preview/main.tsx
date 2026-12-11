import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import MatrixClock from '../src';

const query = new URLSearchParams(window.location.search);
const story = query.get('path') ?? query.get('id') ?? '';
const selected = query.get('direction') ?? (story.endsWith('--horizontal')
  ? 'horizontal' : story.endsWith('--vertical') ? 'vertical' : undefined);
const direction = selected === 'horizontal' || selected === 'vertical' ? selected : undefined;
const darkMode = query.get('dark') === '1' || story.endsWith('--dark-mode');
document.body.style.background = darkMode ? '#252525' : '#fff';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main className="preview">
      <MatrixClock direction={direction} darkMode={darkMode} />
    </main>
  </StrictMode>,
);
