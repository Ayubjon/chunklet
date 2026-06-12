import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateTokens, makeCounter } from '../src/tokens.js';

test('estimateTokens: empty string is zero', () => {
  assert.equal(estimateTokens(''), 0);
});

test('estimateTokens: default heuristic is ceil(chars / 4)', () => {
  assert.equal(estimateTokens('abcd'), 1);
  assert.equal(estimateTokens('abcde'), 2);
  assert.equal(estimateTokens('a'.repeat(40)), 10);
});

test('estimateTokens: respects custom charsPerToken', () => {
  assert.equal(estimateTokens('a'.repeat(30), { charsPerToken: 3 }), 10);
});

test('estimateTokens: accepts a custom tokenizer function', () => {
  const wordCount = (t) => t.trim().split(/\s+/).filter(Boolean).length;
  assert.equal(estimateTokens('one two three', { tokenizer: wordCount }), 3);
});

test('makeCounter: returns a reusable counting function', () => {
  const count = makeCounter({ charsPerToken: 2 });
  assert.equal(typeof count, 'function');
  assert.equal(count('abcd'), 2);
});

test('estimateTokens: throws on non-string input', () => {
  assert.throws(() => estimateTokens(42));
});
