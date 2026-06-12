import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunk } from '../src/chunk.js';

test('empty input yields no chunks', () => {
  assert.deepEqual(chunk(''), []);
});

test('small document fits in a single chunk with sequential index', () => {
  const out = chunk('# Title\n\nHello world.', { maxTokens: 100 });
  assert.equal(out.length, 1);
  assert.equal(out[0].index, 0);
  assert.deepEqual(out[0].headingPath, ['Title']);
  assert.equal(out[0].type, 'text');
  assert.ok(out[0].tokens > 0);
  assert.equal(out[0].chars, out[0].text.length);
});

test('splits on headings so each section gets its own breadcrumb', () => {
  const src = '# Guide\n\n## A\n\nalpha body\n\n## B\n\nbeta body';
  const out = chunk(src, { maxTokens: 100, splitOnHeadings: true });
  assert.ok(out.length >= 2);
  const a = out.find((c) => c.text.includes('alpha body'));
  const b = out.find((c) => c.text.includes('beta body'));
  assert.deepEqual(a.headingPath, ['Guide', 'A']);
  assert.deepEqual(b.headingPath, ['Guide', 'B']);
});

test('keeps every chunk within the token budget when blocks are small', () => {
  const para = 'word '.repeat(40).trim();
  const src = Array.from({ length: 6 }, (_, i) => `Para ${i} ${para}`).join('\n\n');
  const out = chunk(src, { maxTokens: 40, charsPerToken: 4, splitOnHeadings: false });
  assert.ok(out.length > 1);
  for (const c of out) assert.ok(c.tokens <= 40, `chunk too big: ${c.tokens}`);
});

test('overlap carries trailing context into the next chunk', () => {
  const src = 'aaaa bbbb cccc dddd\n\neeee ffff gggg hhhh';
  const out = chunk(src, { maxTokens: 8, charsPerToken: 4, overlap: 3, splitOnHeadings: false });
  assert.ok(out.length >= 2);
  // The second chunk should begin with some trailing words from the first.
  assert.ok(/dddd/.test(out[1].text));
});

test('prependHeadings injects the breadcrumb into chunk text', () => {
  const src = '# Guide\n\n## Setup\n\ninstall it';
  const out = chunk(src, { maxTokens: 100, prependHeadings: true });
  const c = out.find((x) => x.text.includes('install it'));
  assert.ok(c.text.includes('Guide > Setup'));
});

test('splits an oversize single paragraph into multiple chunks', () => {
  const huge = 'sentence here. '.repeat(200).trim();
  const out = chunk(huge, { maxTokens: 30, charsPerToken: 4 });
  assert.ok(out.length > 3);
  for (const c of out) assert.ok(c.tokens <= 31);
});

test('marks chunks containing a code block, keeping the block intact', () => {
  const src = '# Demo\n\nIntro line.\n\n```js\nconst x = 1;\nconst y = 2;\n```';
  const out = chunk(src, { maxTokens: 200, splitOnHeadings: false });
  const withCode = out.find((c) => c.text.includes('const x = 1;'));
  assert.ok(withCode.text.includes('const y = 2;'));
  assert.ok(withCode.type === 'code' || withCode.type === 'mixed');
});

test('throws when overlap is not smaller than maxTokens', () => {
  assert.throws(() => chunk('hi', { maxTokens: 10, overlap: 10 }));
});
