export interface NormalizedRequest {
  cleanedText: string;
  originalText: string;
  strippedHeaderCount: number;
}

export interface TextRange {
  start: number;
  end: number;
}

const HEADER_LINE_RE = /^\s*(?:From|Sent|To|Subject):\s*/i;
const ORIGINAL_MESSAGE_RE = /^\s*-{2,}\s*Original Message\s*-{2,}\s*$/i;
const ON_WROTE_RE = /^\s*On\b.+\bwrote:\s*$/i;
const QUOTED_LINE_RE = /^\s*>/;

/**
 * Normalizes CRLF and lone CR line endings to LF so character indices
 * remain predictable across operating systems.
 */
export function normalizeLineEndings(rawText: string): string {
  return rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

/**
 * Replaces curly single quotes / apostrophes (`’`, `‘`) with ASCII `'` in a
 * strictly same-length copy for pattern matching. Never mutate or replace
 * `originalText` with this copy so verbatim quotes and `[start, end]` spans
 * remain unchanged.
 */
export function normalizeApostrophes(text: string): string {
  return text.replace(/[\u2018\u2019]/g, "'");
}

function isBoilerplateLine(line: string): boolean {
  return (
    ORIGINAL_MESSAGE_RE.test(line) ||
    HEADER_LINE_RE.test(line) ||
    ON_WROTE_RE.test(line) ||
    QUOTED_LINE_RE.test(line)
  );
}

/**
 * Identifies character ranges in `originalText` corresponding to forwarded
 * email headers, reply attribution lines, `-----Original Message-----`
 * markers, and quoted (`>`) lines.
 */
export function findStrippedLineRanges(originalText: string): TextRange[] {
  const ranges: TextRange[] = [];
  let cursor = 0;

  while (cursor < originalText.length) {
    const newlineIndex = originalText.indexOf('\n', cursor);
    const lineEnd = newlineIndex === -1 ? originalText.length : newlineIndex;
    const line = originalText.slice(cursor, lineEnd);

    if (isBoilerplateLine(line)) {
      ranges.push({ start: cursor, end: lineEnd });
    }

    if (newlineIndex === -1) {
      break;
    }
    cursor = newlineIndex + 1;
  }

  return ranges;
}

/**
 * Checks whether a span `[start, end)` overlaps any stripped line range.
 */
export function isRangeInStrippedLines(
  start: number,
  end: number,
  strippedRanges: readonly TextRange[],
): boolean {
  return strippedRanges.some(
    (range) => start < range.end && end > range.start,
  );
}

/**
 * Normalizes line endings and strips forwarded email reply headers / quoted
 * threads line-by-line while keeping HTML and `<script>` tags as inert plain
 * text.
 */
export function normalizeRequest(rawText: string): NormalizedRequest {
  const safeInput = typeof rawText === 'string' ? rawText : '';
  const originalText = normalizeLineEndings(safeInput);

  if (originalText.length === 0) {
    return {
      cleanedText: '',
      originalText: '',
      strippedHeaderCount: 0,
    };
  }

  const lines = originalText.split('\n');
  const keptLines: string[] = [];
  let strippedHeaderCount = 0;

  for (const line of lines) {
    if (isBoilerplateLine(line)) {
      strippedHeaderCount += 1;
      continue;
    }
    keptLines.push(line);
  }

  // Collapse runs of more than two blank lines created by stripping and drop
  // blank lines at the outer edges without counting them as stripped headers.
  const compactedLines: string[] = [];
  let consecutiveBlankLines = 0;

  for (const line of keptLines) {
    if (line.trim().length === 0) {
      consecutiveBlankLines += 1;
      if (consecutiveBlankLines <= 1) {
        compactedLines.push('');
      }
      continue;
    }
    consecutiveBlankLines = 0;
    compactedLines.push(line);
  }

  const cleanedText = compactedLines.join('\n').trim();

  return {
    cleanedText,
    originalText,
    strippedHeaderCount,
  };
}
