import { test } from 'node:test';
import assert from 'node:assert/strict';
import { segment } from '../src/segment.js';

test('splits paragraphs separated by blank lines', () => {
  const blocks = segment('First para.\n\nSecond para.');
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].type, 'text');
  assert.equal(blocks[0].text, 'First para.');
  assert.equal(blocks[1].text, 'Second para.');
  assert.deepEqual(blocks[0].headingPath, []);
});

test('offsets slice back to the original text', () => {
  const src = 'First para.\n\nSecond para.';
  const blocks = segment(src);
  for (const b of blocks) {
    assert.equal(src.slice(b.start, b.end), b.text);
  }
});

test('tracks heading hierarchy as a breadcrumb path', () => {
  const src = '# Guide\n\nIntro text.\n\n## Setup\n\nDo this.';
  const blocks = segment(src);
  const heading = blocks.find((b) => b.text === '# Guide');
  assert.equal(heading.type, 'heading');
  assert.equal(heading.level, 1);
  assert.deepEqual(heading.headingPath, ['Guide']);

  const intro = blocks.find((b) => b.text === 'Intro text.');
  assert.deepEqual(intro.headingPath, ['Guide']);

  const setupBody = blocks.find((b) => b.text === 'Do this.');
  assert.deepEqual(setupBody.headingPath, ['Guide', 'Setup']);
});

test('pops the heading stack when a shallower heading appears', () => {
  const src = '# A\n\n## B\n\ntext b\n\n# C\n\ntext c';
  const blocks = segment(src);
  const tb = blocks.find((b) => b.text === 'text b');
  const tc = blocks.find((b) => b.text === 'text c');
  assert.deepEqual(tb.headingPath, ['A', 'B']);
  assert.deepEqual(tc.headingPath, ['C']);
});

test('keeps fenced code blocks intact, never split on inner blank lines or hashes', () => {
  const src = '# Code\n\n```js\nconst a = 1;\n\n// # not a heading\nconst b = 2;\n```\n\nAfter.';
  const blocks = segment(src);
  const code = blocks.find((b) => b.type === 'code');
  assert.ok(code, 'expected a code block');
  assert.ok(code.text.startsWith('```js'));
  assert.ok(code.text.includes('const b = 2;'));
  assert.ok(code.text.trimEnd().endsWith('```'));
  assert.deepEqual(code.headingPath, ['Code']);
  // The "# not a heading" line inside code must not create a heading block.
  assert.equal(blocks.filter((b) => b.type === 'heading').length, 1);
});

test('handles tilde fences and unclosed fences gracefully', () => {
  const src = '~~~\nraw\n~~~';
  const blocks = segment(src);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, 'code');
});

test('empty input yields no blocks', () => {
  assert.deepEqual(segment(''), []);
  assert.deepEqual(segment('   \n\n  '), []);
});
