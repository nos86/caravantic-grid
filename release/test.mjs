// Usage: node release/test.mjs
import assert from 'node:assert/strict';
import { next, notes, parse } from './version.mjs';

const cases = [
  ['', ['feat!: a'], '0.1.0'],
  ['', ['docs: a'], ''],
  ['0.1.0', [], ''],
  ['0.1.0', ['docs: a', 'ci: b', 'refactor: c', 'Free title'], ''],
  ['0.1.0', ['fix: a', 'docs: b'], '0.1.1'],
  ['0.1.9', ['fix: a', 'feat(card): b'], '0.2.0'],
  ['0.2.3', ['refactor!: a'], '0.3.0'],
  ['0.2.3', ['fix: a\n\nBREAKING CHANGE: b'], '0.3.0'],
  ['0.9.0', ['feat!: a'], '0.10.0'],
  ['1.2.3', ['feat!: a'], '2.0.0'],
];
for (const [last, titles, want] of cases) assert.equal(next(last, titles.map(parse)), want, `${last} + ${titles}`);
for (const t of ['feat: a', 'fix(card)!: a']) assert(parse(t).type, t);
for (const t of ['Add a', 'feat:a', 'feat : a', 'feature: a', 'feat(): a', 'feat: ']) assert(!parse(t).type, t);
assert.equal(notes(['feat: a', 'fix!: b', 'Free'].map(parse)), '### Breaking changes\n\n- b\n\n### New\n\n- a\n\n### Other\n\n- Free\n');
console.log('ok  versions, titles and notes');
