import { test } from 'node:test';
import assert from 'node:assert/strict';

// The file panel with the least of a browser it needs to load a folder: what it
// drew is read from what it hands its own _renderEntries.

type Panel = { _path: string; _entries: { name: string }[] | null; _navigate: (path: string) => Promise<void>; _renderEntries: () => void; _handleSort: (column: string) => void; querySelector: unknown };

test('a folder that answers after a later one was opened is not shown in its place', async () => {
  const answers = new Map<string, (body: unknown, ok?: boolean) => void>();
  let Files: (new () => Panel) | undefined;
  Object.assign(globalThis, {
    HTMLElement: class {},
    customElements: { define: (_name: string, element: new () => Panel) => { Files = element; } },
    fetch: (url: string) => new Promise((resolve) => {
      answers.set(new URLSearchParams(url.split('?')[1]).get('path') as string, (body, ok = true) =>
        resolve({ ok, status: ok ? 200 : 400, headers: new Headers(), json: async () => body }));
    }),
  });
  Object.defineProperty(globalThis, 'localStorage', { value: { setItem() {}, getItem: () => null }, configurable: true });
  const module = './client/files-panel.js';
  await import(module);
  assert.ok(Files !== undefined);
  const panel = new Files();
  const shown = { innerHTML: '', textContent: '' };
  const drawn: string[] = [];
  Object.assign(panel, {
    dataset: {},
    querySelector: () => shown,
    _renderEntries: () => drawn.push(`${panel._path}: ${panel._entries?.map((entry) => entry.name)}`),
  });

  let [slow, quick] = [panel._navigate('/slow'), panel._navigate('/quick')];
  answers.get('/quick')?.({ entries: [{ name: 'quick.txt' }] });
  await quick;
  answers.get('/slow')?.({ entries: [{ name: 'slow.txt' }] });
  await slow;
  assert.deepEqual(drawn, ['/quick: quick.txt']);

  [slow, quick] = [panel._navigate('/slow'), panel._navigate('/quick')];
  answers.get('/quick')?.({ entries: [{ name: 'quick.txt' }] });
  await quick;
  shown.innerHTML = 'the rows';
  answers.get('/slow')?.({ error: 'gone' }, false);
  await slow;
  assert.equal(shown.innerHTML, 'the rows');

  // Nor is it by a click on a column, while the next loads or once that has failed.
  const count = drawn.length;
  const failing = panel._navigate('/failing');
  panel._handleSort('size');
  answers.get('/failing')?.({ error: 'gone' }, false);
  await failing;
  panel._handleSort('size');
  assert.equal(drawn.length, count);

  const again = panel._navigate('/quick');
  answers.get('/quick')?.({ entries: [] });
  await again;
  assert.equal(drawn.at(-1), '/quick: ');
});
