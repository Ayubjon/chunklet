import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatChunks } from '../src/format.js';

const sample = [
  { index: 0, text: 'hello', tokens: 2, chars: 5, start: 0, end: 5, headingPath: ['A'], type: 'text' },
  { index: 1, text: 'world', tokens: 2, chars: 5, start: 7, end: 12, headingPath: ['A', 'B'], type: 'text' },
];

test('json format round-trips', () => {
  const out = formatChunks(sample, 'json');
  assert.deepEqual(JSON.parse(out), sample);
});

test('jsonl format emits one JSON object per line', () => {
  const out = formatChunks(sample, 'jsonl');
  const lines = out.split('\n').filter(Boolean);
  assert.equal(lines.length, 2);
  assert.equal(JSON.parse(lines[1]).index, 1);
});

test('text format includes breadcrumb, token count, and content', () => {
  const out = formatChunks(sample, 'text');
  assert.ok(out.includes('A > B'));
  assert.ok(out.includes('world'));
  assert.ok(/2 tokens/.test(out));
});

test('unknown format throws', () => {
  assert.throws(() => formatChunks(sample, 'yaml'));
});
