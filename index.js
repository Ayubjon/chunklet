// chunklet — zero-dependency, markdown- and code-aware text chunker
// for RAG and LLM context windows.

export { chunk } from './src/chunk.js';
export { segment } from './src/segment.js';
export { splitText } from './src/split.js';
export { estimateTokens, makeCounter } from './src/tokens.js';
export { formatChunks } from './src/format.js';
