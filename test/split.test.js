import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitText } from '../src/split.js';

const words = (s) => s.split(/\s+/).filter(Boolean);

test('returns the text unchanged when already within budget', () => {
  assert.deepEqual(splitText('short text', 100), ['short text']);
});

test('splits long text into pieces that each fit the budget', () => {
  const para = 'Sentence number x is here. '.repeat(20).trim();
  const text = `${para}\n\n${para}\n\n${para}`;
  const max = 30; // tokens, with charsPerToken=4 => ~120 chars
  const pieces = splitText(text, max, { charsPerToken: 4 });
  assert.ok(pieces.length > 1, 'should produce multiple pieces');
  for (const p of pieces) {
    assert.ok(p.length / 4 <= max + 1, `piece too large: ${p.length} chars`);
  }
});

test('preserves all words across the split', () => {
  const text = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda';
  const pieces = splitText(text, 3, { charsPerToken: 4 });
  assert.deepEqual(words(pieces.join(' ')).sort(), words(text).sort());
});

test('hard-splits a single token-less blob without looping forever', () => {
  const blob = 'x'.repeat(500);
  const pieces = splitText(blob, 10, { charsPerToken: 4 });
  assert.ok(pieces.length >= 10);
  for (const p of pieces) assert.ok(p.length <= 40 + 1);
  assert.equal(pieces.join(''), blob);
});

test('respects a custom separators list', () => {
  const pieces = splitText('a|b|c|d|e|f', 1, { charsPerToken: 1, separators: ['|', ''] });
  assert.ok(pieces.length > 1);
});
