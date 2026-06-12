// Parse markdown into ordered structural blocks while tracking the heading
// hierarchy in scope for each block. This is what makes chunklet "aware":
// downstream chunking can keep code blocks intact and attach a heading
// breadcrumb to every chunk.

const HEADING_RE = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE_OPEN_RE = /^(\s*)(`{3,}|~{3,})(.*)$/;

function toLines(text) {
  const raw = text.split('\n');
  let offset = 0;
  return raw.map((content) => {
    const start = offset;
    offset += content.length + 1; // account for the consumed '\n'
    return { content, start, end: start + content.length };
  });
}

function isBlank(line) {
  return line.content.trim() === '';
}

function fenceMarker(content) {
  const m = content.match(FENCE_OPEN_RE);
  if (!m) return null;
  return { char: m[2][0], len: m[2].length };
}

function isClosingFence(content, open) {
  const m = content.match(/^(\s*)(`{3,}|~{3,})\s*$/);
  if (!m) return false;
  return m[2][0] === open.char && m[2].length >= open.len;
}

/**
 * Segment markdown text into structural blocks.
 *
 * @param {string} text
 * @returns {Array<{type:'heading'|'text'|'code', text:string, start:number, end:number, level?:number, headingPath:string[]}>}
 */
export function segment(text) {
  if (typeof text !== 'string') {
    throw new TypeError(`segment expects a string, received ${typeof text}`);
  }
  const lines = toLines(text);
  const blocks = [];
  const headingStack = []; // { level, title }
  let buffer = []; // pending text lines

  const path = () => headingStack.map((h) => h.title);

  const flushText = () => {
    if (buffer.length === 0) return;
    const start = buffer[0].start;
    const end = buffer[buffer.length - 1].end;
    blocks.push({
      type: 'text',
      text: text.slice(start, end),
      start,
      end,
      headingPath: path(),
    });
    buffer = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Fenced code block: consume until a matching close (or EOF).
    const open = fenceMarker(line.content);
    if (open) {
      flushText();
      const start = line.start;
      let end = line.end;
      let j = i + 1;
      for (; j < lines.length; j++) {
        end = lines[j].end;
        if (isClosingFence(lines[j].content, open)) break;
      }
      blocks.push({
        type: 'code',
        text: text.slice(start, end),
        start,
        end,
        headingPath: path(),
      });
      i = j; // skip past the closing fence (or EOF)
      continue;
    }

    const heading = line.content.match(HEADING_RE);
    if (heading) {
      flushText();
      const level = heading[1].length;
      const title = heading[2];
      while (headingStack.length && headingStack[headingStack.length - 1].level >= level) {
        headingStack.pop();
      }
      headingStack.push({ level, title });
      blocks.push({
        type: 'heading',
        text: line.content,
        start: line.start,
        end: line.end,
        level,
        headingPath: path(),
      });
      continue;
    }

    if (isBlank(line)) {
      flushText();
      continue;
    }

    buffer.push(line);
  }

  flushText();
  return blocks;
}
