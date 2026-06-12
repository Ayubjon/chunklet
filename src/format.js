// Render chunks in the format requested on the CLI.

function asText(chunks) {
  return chunks
    .map((c) => {
      const crumb = c.headingPath.length ? c.headingPath.join(' > ') : '(no heading)';
      const header = `── chunk ${c.index} · ${c.tokens} tokens · ${c.type} · ${crumb}`;
      return `${header}\n${c.text}`;
    })
    .join('\n\n');
}

/**
 * Serialize chunks for output.
 *
 * @param {Array<object>} chunks
 * @param {'json'|'jsonl'|'text'} [format='json']
 * @returns {string}
 */
export function formatChunks(chunks, format = 'json') {
  switch (format) {
    case 'json':
      return JSON.stringify(chunks, null, 2);
    case 'jsonl':
      return chunks.map((c) => JSON.stringify(c)).join('\n');
    case 'text':
      return asText(chunks);
    default:
      throw new Error(`Unknown format: ${format} (expected json, jsonl, or text)`);
  }
}
