import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../src/cli.js';

const CLI = fileURLToPath(new URL('../src/cli.js', import.meta.url));

function runCli(args, input) {
  return execFileSync('node', [CLI, ...args], { input, encoding: 'utf8' });
}

test('parseArgs reads flags, aliases, and a file argument', () => {
  const cfg = parseArgs(['doc.md', '-m', '300', '--overlap', '20', '-f', 'jsonl', '--prepend-headings']);
  assert.equal(cfg.file, 'doc.md');
  assert.equal(cfg.format, 'jsonl');
  assert.equal(cfg.options.maxTokens, 300);
  assert.equal(cfg.options.overlap, 20);
  assert.equal(cfg.options.prependHeadings, true);
});

test('parseArgs toggles the --no-* boolean flags', () => {
  const cfg = parseArgs(['--no-split-headings', '--no-split-oversize']);
  assert.equal(cfg.options.splitOnHeadings, false);
  assert.equal(cfg.options.splitOversize, false);
});

test('parseArgs rejects unknown options', () => {
  assert.throws(() => parseArgs(['--bogus']));
});

test('CLI chunks markdown from stdin and emits valid JSON', () => {
  const out = runCli(['-m', '50'], '# Title\n\nHello world from chunklet.');
  const parsed = JSON.parse(out);
  assert.ok(Array.isArray(parsed));
  assert.equal(parsed[0].headingPath[0], 'Title');
});

test('CLI supports jsonl output', () => {
  const out = runCli(['-f', 'jsonl', '-m', '20'], 'a b c\n\nd e f\n\ng h i');
  const lines = out.split('\n').filter(Boolean);
  assert.ok(lines.length >= 1);
  for (const l of lines) JSON.parse(l); // each line is valid JSON
});

test('CLI --version prints a semver-like string', () => {
  const out = runCli(['--version']);
  assert.match(out.trim(), /^\d+\.\d+\.\d+$/);
});

test('CLI --help mentions usage', () => {
  const out = runCli(['--help']);
  assert.match(out, /Usage:/);
});
