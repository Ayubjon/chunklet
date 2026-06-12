#!/usr/bin/env node
// chunklet command-line interface.

import { readFileSync } from 'node:fs';
import { chunk } from './chunk.js';
import { formatChunks } from './format.js';

const HELP = `chunklet — markdown- and code-aware text chunker for RAG/LLM

Usage:
  chunklet [file] [options]
  cat doc.md | chunklet [options]

Options:
  -m, --max-tokens <n>     target max tokens per chunk (default 512)
  -o, --overlap <n>        tokens of trailing context to repeat (default 0)
  -f, --format <fmt>       json | jsonl | text (default json)
      --chars-per-token <n> token estimation ratio (default 4)
      --prepend-headings   prepend the heading breadcrumb into chunk text
      --no-split-headings  do not start a new chunk at each heading
      --no-split-oversize  emit oversize blocks as-is instead of splitting
      --stats              print a summary to stderr
  -h, --help               show this help
  -v, --version            show version

Examples:
  chunklet README.md -m 400 -o 40 -f jsonl > chunks.jsonl
  cat docs/*.md | chunklet --prepend-headings -f text
`;

/**
 * Parse CLI arguments into a config object. Pure and testable.
 * @param {string[]} argv arguments after `node cli.js`
 */
export function parseArgs(argv) {
  const cfg = {
    file: null,
    format: 'json',
    stats: false,
    help: false,
    version: false,
    options: {
      maxTokens: 512,
      overlap: 0,
      charsPerToken: 4,
      splitOnHeadings: true,
      splitOversize: true,
      prependHeadings: false,
    },
  };

  const num = (v, name) => {
    const n = Number(v);
    if (!Number.isFinite(n)) throw new Error(`Invalid value for ${name}: ${v}`);
    return n;
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '-h':
      case '--help':
        cfg.help = true;
        break;
      case '-v':
      case '--version':
        cfg.version = true;
        break;
      case '-m':
      case '--max-tokens':
        cfg.options.maxTokens = num(argv[++i], a);
        break;
      case '-o':
      case '--overlap':
        cfg.options.overlap = num(argv[++i], a);
        break;
      case '-f':
      case '--format':
        cfg.format = argv[++i];
        break;
      case '--chars-per-token':
        cfg.options.charsPerToken = num(argv[++i], a);
        break;
      case '--prepend-headings':
        cfg.options.prependHeadings = true;
        break;
      case '--no-split-headings':
        cfg.options.splitOnHeadings = false;
        break;
      case '--no-split-oversize':
        cfg.options.splitOversize = false;
        break;
      case '--stats':
        cfg.stats = true;
        break;
      default:
        if (a.startsWith('-')) throw new Error(`Unknown option: ${a}`);
        cfg.file = a;
    }
  }
  return cfg;
}

function readStdin() {
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function statsLine(chunks) {
  if (chunks.length === 0) return 'chunklet: 0 chunks';
  const tokens = chunks.map((c) => c.tokens);
  const total = tokens.reduce((a, b) => a + b, 0);
  const max = Math.max(...tokens);
  const avg = Math.round(total / chunks.length);
  return `chunklet: ${chunks.length} chunks · ${total} tokens total · avg ${avg} · max ${max}`;
}

export async function main(argv, io = {}) {
  const out = io.stdout ?? process.stdout;
  const err = io.stderr ?? process.stderr;
  let cfg;
  try {
    cfg = parseArgs(argv);
  } catch (e) {
    err.write(`${e.message}\n`);
    return 2;
  }

  if (cfg.help) {
    out.write(HELP);
    return 0;
  }
  if (cfg.version) {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    out.write(`${pkg.version}\n`);
    return 0;
  }

  const text = cfg.file ? readFileSync(cfg.file, 'utf8') : readStdin();

  let chunks;
  try {
    chunks = chunk(text, cfg.options);
    const rendered = formatChunks(chunks, cfg.format);
    out.write(rendered + (rendered.endsWith('\n') ? '' : '\n'));
  } catch (e) {
    err.write(`${e.message}\n`);
    return 1;
  }

  if (cfg.stats) err.write(`${statsLine(chunks)}\n`);
  return 0;
}

const invokedDirectly = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (invokedDirectly) {
  main(process.argv.slice(2)).then((code) => {
    if (code) process.exitCode = code;
  });
}
