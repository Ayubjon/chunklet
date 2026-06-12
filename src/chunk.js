// The main chunker: turn markdown into retrieval-ready chunks that respect
// document structure, stay within a token budget, optionally overlap for
// context continuity, and carry a heading breadcrumb.

import { segment } from './segment.js';
import { splitText } from './split.js';
import { makeCounter } from './tokens.js';

const CODE_SEPARATORS = ['\n', ' ', ''];

function chunkType(blocks) {
  const hasCode = blocks.some((b) => b.type === 'code');
  const hasOther = blocks.some((b) => b.type !== 'code');
  if (hasCode && hasOther) return 'mixed';
  if (hasCode) return 'code';
  return 'text';
}

function breadcrumb(path) {
  return path.length ? path.join(' > ') : '';
}

// Take the trailing words of `text` whose combined size stays under `overlap`.
function tailByTokens(text, overlap, count) {
  if (overlap <= 0 || !text) return '';
  const parts = text.split(/\s+/).filter(Boolean);
  const acc = [];
  for (let i = parts.length - 1; i >= 0; i--) {
    const candidate = [parts[i], ...acc].join(' ');
    if (acc.length && count(candidate) > overlap) break;
    acc.unshift(parts[i]);
  }
  return acc.join(' ');
}

/**
 * Chunk markdown text for RAG / LLM context windows.
 *
 * @param {string} text
 * @param {object} [opts]
 * @param {number} [opts.maxTokens=512] target maximum tokens per chunk
 * @param {number} [opts.overlap=0] tokens of trailing context to repeat
 * @param {boolean} [opts.splitOnHeadings=true] start a new chunk at each heading
 * @param {boolean} [opts.splitOversize=true] split blocks larger than maxTokens
 * @param {boolean} [opts.prependHeadings=false] prepend the breadcrumb to chunk text
 * @param {number} [opts.charsPerToken=4]
 * @param {(t:string)=>number} [opts.tokenizer]
 * @returns {Array<{index:number,text:string,tokens:number,chars:number,start:number,end:number,headingPath:string[],type:string}>}
 */
export function chunk(text, opts = {}) {
  const maxTokens = opts.maxTokens ?? 512;
  const overlap = opts.overlap ?? 0;
  const splitOnHeadings = opts.splitOnHeadings ?? true;
  const splitOversize = opts.splitOversize ?? true;
  const prependHeadings = opts.prependHeadings ?? false;

  if (!(maxTokens > 0)) throw new RangeError('maxTokens must be a positive number');
  if (overlap < 0) throw new RangeError('overlap must be >= 0');
  if (overlap >= maxTokens) throw new RangeError('overlap must be smaller than maxTokens');

  const count = makeCounter(opts);
  const blocks = segment(text);
  if (blocks.length === 0) return [];

  // Phase 1: group blocks into chunk-sized buckets.
  const groups = [];
  let cur = [];
  const flush = () => {
    if (cur.length) {
      groups.push(cur);
      cur = [];
    }
  };

  for (const b of blocks) {
    if (count(b.text) > maxTokens) {
      flush();
      if (splitOversize) {
        const separators = b.type === 'code' ? CODE_SEPARATORS : undefined;
        const pieces = splitText(b.text, maxTokens, { ...opts, separators });
        for (const p of pieces) groups.push([{ ...b, text: p }]);
      } else {
        groups.push([b]);
      }
      continue;
    }
    if (splitOnHeadings && b.type === 'heading' && cur.length) flush();
    if (cur.length) {
      const candidate = [...cur.map((x) => x.text), b.text].join('\n\n');
      if (count(candidate) > maxTokens) flush();
    }
    cur.push(b);
  }
  flush();

  // Phase 2: render chunk objects, applying overlap and optional breadcrumbs.
  const chunks = [];
  let prevBase = '';
  groups.forEach((blocksArr, index) => {
    const base = blocksArr.map((b) => b.text).join('\n\n');
    const path = blocksArr[0].headingPath;
    const parts = [];
    if (prependHeadings && path.length) parts.push(breadcrumb(path));
    if (overlap > 0 && index > 0) {
      const tail = tailByTokens(prevBase, overlap, count);
      if (tail) parts.push(tail);
    }
    parts.push(base);
    const finalText = parts.join('\n\n');
    chunks.push({
      index,
      text: finalText,
      tokens: count(finalText),
      chars: finalText.length,
      start: blocksArr[0].start,
      end: blocksArr[blocksArr.length - 1].end,
      headingPath: path,
      type: chunkType(blocksArr),
    });
    prevBase = base;
  });

  return chunks;
}
