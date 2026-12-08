import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { Operator } from './views/Operator';
import { Output } from './views/Output';
import { Stage } from './views/Stage';

// One bundle, three windows: the hash says which view this window shows.
const view = window.location.hash.replace(/^#\/?/, '') || 'operator';
document.body.dataset.view = view;

const Root = view === 'output' ? Output : view === 'stage' ? Stage : Operator;

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
