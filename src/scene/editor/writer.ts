import { highlight, sourceFiles, type SourceLine, type SourceToken } from './corpus';

const initialLines = 12;
const retainedRows = 88;
const closingBrackets = new Map([['(', ')'], ['[', ']'], ['{', '}']]);

type WritingStep = { delay: number } & (
  | { kind: 'file'; name: string }
  | { kind: 'line'; indent: string; number: number }
  | { kind: 'write'; token: SourceToken; character: string; preview: string }
  | { kind: 'erase' }
  | { kind: 'wait' }
);

function pairedOpenings(tokens: SourceToken[]) {
  const stack: { index: number; closing: string }[] = [];
  const matches = new Map<number, string>();
  tokens.forEach(({ text }, index) => {
    const closing = closingBrackets.get(text);
    if (closing) stack.push({ index, closing });
    else if (stack.at(-1)?.closing === text) {
      const open = stack.pop()!;
      matches.set(open.index, open.closing);
    }
  });
  return matches;
}

function* writeFiles(files: readonly (typeof sourceFiles[number] & { lines: SourceLine[] })[]): Generator<WritingStep, never> {
  let seed = 42;
  let fileIndex = 0;
  let start = initialLines;
  while (true) {
    const file = files[fileIndex]!;
    if (!start) yield { kind: 'file', name: file.name, delay: 450 };
    let revised = false;

    for (let n = start; n < file.lines.length; n++) {
      const { indent, tokens } = file.lines[n]!;
      const openings = pairedOpenings(tokens);
      const preview: string[] = [];
      yield { kind: 'line', indent, number: n + 1, delay: 50 };

      for (const [index, token] of tokens.entries()) {
        const closing = openings.get(index);
        const completed = preview[0] === token.text;
        if (closing) preview.unshift(closing);
        else if (completed) preview.shift();

        for (const character of token.text) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          const delay = completed || character === ' ' ? 13 : 19 + seed % 27;
          yield { kind: 'write', token, character, preview: preview.join(''), delay };
        }

        if (!revised && token.text === file.correction) {
          revised = true;
          yield { kind: 'write', token, character: 's', preview: preview.join(''), delay: 340 };
          yield { kind: 'erase', delay: 125 };
        }
      }

      const tail = tokens.at(-1)?.text;
      yield { kind: 'wait', delay: !tail || tail === '}' ? 240 : 68 };
    }

    yield { kind: 'wait', delay: 1450 };
    start = 0;
    fileIndex = (fileIndex + 1) % files.length;
  }
}

function span(className: string, value = '') {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = value;
  return element;
}

export function mountSourceEditor(root: HTMLElement) {
  const filename = root.querySelector<HTMLElement>('[data-editor-file]');
  const control = root.querySelector<HTMLButtonElement>('[data-editor-pause]');
  const transcript = root.querySelector<HTMLElement>('[data-editor-transcript]');
  const viewport = root.querySelector<HTMLElement>('[data-editor-live]');
  const content = viewport?.querySelector<HTMLElement>('[data-editor-content]');
  if (!filename || !control || !transcript || !viewport || !content) return;

  const cinema = root.closest<HTMLElement>('[data-cinema]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const { signal } = events;
  const cursor = span('editor-caret');
  const brackets = span('editor-completion');
  let currentLine: HTMLElement | undefined;
  let currentToken: SourceToken | undefined;
  let currentText: Text | undefined;
  let writer: Generator<WritingStep, never> | undefined;
  let activeFile: string = sourceFiles[0].name;
  let onscreen = false;
  let paused = false;
  let timer: number | undefined;
  let remaining = 350;
  let nextTick = 0;

  function retainRow(row: HTMLElement) {
    content!.append(row);
    while (content!.childElementCount > retainedRows) content!.firstElementChild?.remove();
  }

  function startLine(number: number, indent: string) {
    const row = span('editor-line');
    const line = span('editor-source');
    if (indent) line.append(span('editor-indent', indent));
    row.append(span('editor-number', String(number)), line);
    retainRow(row);
    return line;
  }

  function followCursor() {
    viewport!.scrollTop = viewport!.scrollHeight;
  }

  function apply(step: WritingStep) {
    if (step.kind === 'file') {
      activeFile = step.name;
      filename!.textContent = activeFile;
      cursor.remove();
      brackets.remove();
      retainRow(span('editor-file-break', step.name));
      followCursor();
    } else if (step.kind === 'line') {
      currentLine = startLine(step.number, step.indent);
      currentToken = undefined;
      currentText = undefined;
      brackets.textContent = '';
      currentLine.append(cursor, brackets);
      followCursor();
    } else if (step.kind === 'write' && currentLine) {
      if (currentToken !== step.token || !currentText) {
        currentToken = step.token;
        const segment = span(`editor-${step.token.syntax}`);
        currentText = document.createTextNode('');
        segment.append(currentText);
        currentLine.insertBefore(segment, cursor);
      }
      currentText.appendData(step.character);
      if (brackets.textContent !== step.preview) brackets.textContent = step.preview;
    } else if (step.kind === 'erase' && currentText?.length) {
      currentText.deleteData(currentText.length - 1, 1);
    }
  }

  function eligible() {
    return onscreen && !document.hidden && !reduced.matches &&
      (cinema?.dataset.cinematic !== 'on' || root.hasAttribute('data-editor-revealed'));
  }

  function stop() {
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
      remaining = Math.max(0, nextTick - performance.now());
    }
    root.removeAttribute('data-editor-playing');
  }

  function schedule() {
    if (timer !== undefined || !writer || paused || !eligible()) return;
    root.setAttribute('data-editor-playing', '');
    nextTick = performance.now() + remaining;
    timer = window.setTimeout(() => {
      timer = undefined;
      if (!eligible() || paused) { stop(); return; }
      const step = writer!.next().value;
      apply(step);
      remaining = step.delay;
      schedule();
    }, remaining);
  }

  function sync() {
    if (!writer && eligible()) {
      const files = sourceFiles.map(file => ({ ...file, lines: highlight(file.source) }));
      for (const [index, { indent, tokens }] of files[0]!.lines.slice(0, initialLines).entries()) {
        const line = startLine(index + 1, indent);
        line.append(...tokens.map(token => span(`editor-${token.syntax}`, token.text)));
      }
      writer = writeFiles(files);
    }

    const enhanced = !!writer && !reduced.matches;
    root.toggleAttribute('data-editor-enhanced', enhanced);
    viewport!.hidden = !enhanced;
    control!.hidden = !enhanced;
    transcript!.tabIndex = enhanced ? -1 : 0;
    const name = enhanced ? activeFile : sourceFiles[0].name;
    if (filename!.textContent !== name) filename!.textContent = name;

    if (eligible() && !paused) schedule();
    else stop();
  }

  const viewportObserver = new IntersectionObserver(([entry]) => {
    onscreen = (entry?.intersectionRatio ?? 0) >= 0.4;
    sync();
  }, { threshold: 0.4 });
  const sceneObserver = new MutationObserver(sync);
  viewportObserver.observe(root);
  sceneObserver.observe(root, { attributes: true, attributeFilter: ['data-editor-revealed'] });
  if (cinema) sceneObserver.observe(cinema, { attributes: true, attributeFilter: ['data-cinematic'] });

  control.addEventListener('click', () => {
    paused = !paused;
    control.textContent = paused ? 'Resume' : 'Pause';
    control.setAttribute('aria-label', paused ? 'Resume code writing' : 'Pause code writing');
    sync();
  }, { signal });
  reduced.addEventListener('change', sync, { signal });
  document.addEventListener('visibilitychange', sync, { signal });
  window.addEventListener('pageshow', sync, { signal });
  window.addEventListener('pagehide', event => {
    stop();
    if (event.persisted) return;
    events.abort();
    viewportObserver.disconnect();
    sceneObserver.disconnect();
  }, { signal });
}
