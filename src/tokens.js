// Lightweight, dependency-free token estimation.
//
// Real BPE tokenizers need large vocab tables. For chunking, an accurate
// *budget* matters more than exact counts, so chunklet uses the widely-used
// "~4 characters per token" heuristic by default and lets callers plug in a
// custom tokenizer (e.g. a real `tiktoken` counter) when precision is needed.

const DEFAULT_CHARS_PER_TOKEN = 4;

/**
 * Estimate the number of tokens in a string.
 *
 * @param {string} text
 * @param {object} [opts]
 * @param {number} [opts.charsPerToken=4] average characters per token
 * @param {(text: string) => number} [opts.tokenizer] custom counter (wins over charsPerToken)
 * @returns {number}
 */
export function estimateTokens(text, opts = {}) {
  if (typeof text !== 'string') {
    throw new TypeError(`estimateTokens expects a string, received ${typeof text}`);
  }
  if (typeof opts.tokenizer === 'function') {
    return opts.tokenizer(text);
  }
  if (text.length === 0) return 0;
  const cpt = opts.charsPerToken ?? DEFAULT_CHARS_PER_TOKEN;
  if (!(cpt > 0)) {
    throw new RangeError('charsPerToken must be a positive number');
  }
  return Math.ceil(text.length / cpt);
}

/**
 * Build a reusable counting function bound to the given options.
 *
 * @param {object} [opts] same shape as estimateTokens options
 * @returns {(text: string) => number}
 */
export function makeCounter(opts = {}) {
  return (text) => estimateTokens(text, opts);
}
