import reconcile from './examples/reconcile.ts?raw';
import workflow from './examples/workflow.ts?raw';
import retry from './examples/retry.ts?raw';
import ledger from './examples/execution-ledger.ts?raw';
import events from './examples/events.ts?raw';

export const sourceFiles = [
  { name: 'reconcile.ts', source: reconcile, correction: 'byKey' },
  { name: 'workflow.ts', source: workflow, correction: 'scheduled' },
  { name: 'retry.ts', source: retry, correction: 'delayMs' },
  { name: 'execution-ledger.ts', source: ledger, correction: 'totals' },
  { name: 'events.ts', source: events, correction: 'groups' },
] as const;

const keywords = new Set([
  'async', 'await', 'break', 'case', 'catch', 'const', 'continue', 'else', 'export', 'for',
  'function', 'if', 'import', 'let', 'new', 'readonly', 'return', 'satisfies', 'throw',
  'try', 'type', 'while',
]);
const primitiveTypes = new Set(['boolean', 'number', 'string', 'unknown', 'void']);
const literals = new Set(['false', 'null', 'true', 'undefined']);

type Syntax = 'plain' | 'comment' | 'constant' | 'keyword' | 'type' | 'function' | 'variable';
export type SourceToken = { text: string; syntax: Syntax };
export type SourceLine = { indent: string; tokens: SourceToken[] };

export function highlight(source: string): SourceLine[] {
  return source.trimEnd().split(/\r?\n/).map(line => {
    const indent = /^ */.exec(line)![0];
    const body = line.slice(indent.length);
    const tokens = [...body.matchAll(/\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\d[\d_]*|[A-Za-z_$][\w$]*|\s+|./g)]
      .map(([text], index, matches): SourceToken => {
        if (text.startsWith('//')) return { text, syntax: 'comment' };
        if (/^["'\d]/.test(text) || literals.has(text)) return { text, syntax: 'constant' };
        if (keywords.has(text)) return { text, syntax: 'keyword' };
        if (primitiveTypes.has(text) || /^[A-Z]/.test(text)) return { text, syntax: 'type' };
        if (/^[A-Za-z_$]/.test(text)) return { text, syntax: matches[index + 1]?.[0] === '(' ? 'function' : 'variable' };
        return { text, syntax: 'plain' };
      });
    return { indent, tokens };
  });
}
