// Recursive, separator-aware splitter for blocks that are individually larger
// than the token budget. Tries the most natural boundaries first (paragraphs),
// then progressively finer ones (lines, sentences, words) and finally a hard
// character split so the function always terminates.

import { makeCounter } from './tokens.js';

const DEFAULT_SEPARATORS = ['\n\n', '\n', '. ', '? ', '! ', '; ', ', ', ' ', ''];

function hardSplit(text, maxTokens, opts) {
  const cpt = opts.charsPerToken ?? 4;
  const size = Math.max(1, Math.floor(maxTokens * cpt));
  const out = [];
  for (let i = 0; i < text.length; i += size) {
    out.push(text.slice(i, i + size));
  }
  return out;
}

function mergeGreedy(pieces, sep, maxTokens, count) {
  const out = [];
  let cur = '';
  for (const p of pieces) {
    const candidate = cur === '' ? p : cur + sep + p;
    if (cur === '' || count(candidate) <= maxTokens) {
      cur = candidate;
    } else {
      out.push(cur);
      cur = p;
    }
  }
  if (cur !== '') out.push(cur);
  return out;
}

function recurse(text, separators, maxTokens, count, opts) {
  if (count(text) <= maxTokens) return [text];

  const idx = separators.findIndex((s) => s !== '' && text.includes(s));
  if (idx === -1) {
    return hardSplit(text, maxTokens, opts);
  }

  const sep = separators[idx];
  const rest = separators.slice(idx + 1);
  const pieces = text.split(sep).filter((p) => p !== '');
  const merged = mergeGreedy(pieces, sep, maxTokens, count);

  const result = [];
  for (const m of merged) {
    if (count(m) <= maxTokens) result.push(m);
    else result.push(...recurse(m, rest, maxTokens, count, opts));
  }
  return result;
}

/**
 * Split a string into pieces that each fit within maxTokens (best effort).
 *
 * @param {string} text
 * @param {number} maxTokens
 * @param {object} [opts]
 * @param {string[]} [opts.separators] ordered boundaries, coarse to fine
 * @param {number} [opts.charsPerToken]
 * @param {(t:string)=>number} [opts.tokenizer]
 * @returns {string[]}
 */
export function splitText(text, maxTokens, opts = {}) {
  if (!(maxTokens > 0)) throw new RangeError('maxTokens must be a positive number');
  const count = makeCounter(opts);
  const separators = opts.separators ?? DEFAULT_SEPARATORS;
  return recurse(text, separators, maxTokens, count, opts);
}
