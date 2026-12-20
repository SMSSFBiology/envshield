import type {
  AstNode,
  Finding,
  ParsedEntry,
  ParsedEnvFile,
  ParseError,
  QuoteStyle,
} from './types';

const KEY_REGEX = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

function unescapeDoubleQuoted(input: string): string {
  let result = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\' && i + 1 < input.length) {
      const next = input[i + 1];
      switch (next) {
        case 'n':
          result += '\n';
          i++;
          break;
        case 'r':
          result += '\r';
          i++;
          break;
        case 't':
          result += '\t';
          i++;
          break;
        case '"':
          result += '"';
          i++;
          break;
        case '\\':
          result += '\\';
          i++;
          break;
        default:
          result += ch;
          break;
      }
    } else {
      result += ch;
    }
  }
  return result;
}

function findClosingQuote(
  lines: string[],
  startLineIdx: number,
  contentStart: string,
  quoteChar: string,
  allowEscapes: boolean,
): { rawContent: string; endLineIdx: number; inlineComment: string | null; closed: boolean } {
  let buffer = contentStart;
  let lineIdx = startLineIdx;

  while (true) {
    for (let i = 0; i < buffer.length; i++) {
      const ch = buffer[i];
      if (allowEscapes && ch === '\\') {
        i++; // skip escaped character
        continue;
      }
      if (ch === quoteChar) {
        const rawContent = buffer.slice(0, i);
        const remainder = buffer.slice(i + 1).trim();
        const inlineComment = remainder.startsWith('#') ? remainder : null;
        return { rawContent, endLineIdx: lineIdx, inlineComment, closed: true };
      }
    }

    if (lineIdx + 1 >= lines.length) {
      return {
        rawContent: buffer,
        endLineIdx: lineIdx,
        inlineComment: null,
        closed: false,
      };
    }

    lineIdx++;
    buffer += '\n' + lines[lineIdx];
  }
}

function stripUnquotedInlineComment(rawAfterEq: string): {
  value: string;
  inlineComment: string | null;
} {
  for (let i = 0; i < rawAfterEq.length; i++) {
    if (rawAfterEq[i] === '#' && (i === 0 || /\s/.test(rawAfterEq[i - 1]))) {
      return {
        value: rawAfterEq.slice(0, i).trim(),
        inlineComment: rawAfterEq.slice(i).trim(),
      };
    }
  }
  return { value: rawAfterEq.trim(), inlineComment: null };
}

/**
 * Parse a .env file into a lossless AST, flat entry list, deduplicated map,
 * syntax errors, and duplicate key report. Runs 100% locally with zero side effects.
 */
export function parseEnv(input: string): ParsedEnvFile {
  const normalized = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (normalized.length === 0) {
    return {
      entries: [],
      map: new Map(),
      ast: [],
      errors: [],
      duplicateKeys: [],
      totalLines: 0,
    };
  }

  const lines = normalized.split('\n');
  const entries: ParsedEntry[] = [];
  const map = new Map<string, ParsedEntry>();
  const ast: AstNode[] = [];
  const errors: ParseError[] = [];
  const keyLines = new Map<string, number[]>();

  let i = 0;
  while (i < lines.length) {
    const lineNum = i + 1;
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (trimmed === '') {
      ast.push({ type: 'blank', line: lineNum, endLine: lineNum, raw: rawLine });
      i++;
      continue;
    }

    if (trimmed.startsWith('#')) {
      ast.push({ type: 'comment', line: lineNum, endLine: lineNum, raw: rawLine });
      i++;
      continue;
    }

    let work = trimmed;
    let hasExport = false;
    const exportMatch = work.match(/^export\s+(.*)$/);
    if (exportMatch) {
      hasExport = true;
      work = exportMatch[1];
    }

    const eqIdx = work.indexOf('=');
    if (eqIdx === -1) {
      const error = 'Missing "=" assignment operator';
      errors.push({ line: lineNum, raw: rawLine, message: error });
      ast.push({ type: 'malformed', line: lineNum, endLine: lineNum, raw: rawLine, error });
      i++;
      continue;
    }

    const key = work.slice(0, eqIdx).trim();
    if (!KEY_REGEX.test(key)) {
      const error = `Invalid variable name "${key || '(empty)'}"`;
      errors.push({ line: lineNum, raw: rawLine, message: error });
      ast.push({ type: 'malformed', line: lineNum, endLine: lineNum, raw: rawLine, error });
      i++;
      continue;
    }

    const rawAfterEq = work.slice(eqIdx + 1).trimStart();
    let quoteStyle: QuoteStyle = 'none';
    let value = '';
    let rawValue = '';
    let endLineIdx = i;
    let inlineComment: string | null = null;

    const firstChar = rawAfterEq[0];
    if (firstChar === '"' || firstChar === "'" || firstChar === '`') {
      quoteStyle = firstChar === '"' ? 'double' : firstChar === "'" ? 'single' : 'backtick';
      const allowEscapes = firstChar === '"';
      const closed = findClosingQuote(
        lines,
        i,
        rawAfterEq.slice(1),
        firstChar,
        allowEscapes,
      );
      endLineIdx = closed.endLineIdx;
      inlineComment = closed.inlineComment;
      rawValue = `${firstChar}${closed.rawContent}${closed.closed ? firstChar : ''}`;
      value = allowEscapes ? unescapeDoubleQuoted(closed.rawContent) : closed.rawContent;

      if (!closed.closed) {
        errors.push({
          line: lineNum,
          raw: rawLine,
          message: `Unclosed ${quoteStyle} quote for "${key}"`,
        });
      }
    } else {
      const stripped = stripUnquotedInlineComment(rawAfterEq);
      value = stripped.value;
      rawValue = stripped.value;
      inlineComment = stripped.inlineComment;
    }

    const endLine = endLineIdx + 1;
    const isMultiline = endLine > lineNum;
    const existingLines = keyLines.get(key) ?? [];
    const isDuplicate = existingLines.length > 0;
    const firstOccurrenceLine = isDuplicate ? existingLines[0] : null;
    existingLines.push(lineNum);
    keyLines.set(key, existingLines);

    const entry: ParsedEntry = {
      key,
      value,
      rawValue,
      line: lineNum,
      endLine,
      hasExport,
      quoteStyle,
      inlineComment,
      rawLine: isMultiline ? lines.slice(i, endLineIdx + 1).join('\n') : rawLine,
      isMultiline,
      isDuplicate,
      firstOccurrenceLine,
    };

    entries.push(entry);
    map.set(key, entry);
    ast.push({ type: 'entry', line: lineNum, endLine, raw: entry.rawLine, entry });

    i = endLineIdx + 1;
  }

  const duplicateKeys: Array<{ key: string; lines: number[] }> = [];
  for (const [key, lineNumbers] of keyLines.entries()) {
    if (lineNumbers.length > 1) {
      duplicateKeys.push({ key, lines: lineNumbers });
    }
  }

  return {
    entries,
    map,
    ast,
    errors,
    duplicateKeys,
    totalLines: lines.length,
  };
}

export interface SafeExampleOptions {
  preserveSafeValues: boolean;
  preserveComments: boolean;
  preserveExport: boolean;
  includePlaceholders: boolean;
}

const DEFAULT_EXAMPLE_OPTIONS: SafeExampleOptions = {
  preserveSafeValues: true,
  preserveComments: true,
  preserveExport: true,
  includePlaceholders: true,
};

const SENSITIVE_KEY_NAME =
  /(secret|token|password|passwd|pwd|api[_-]?key|private[_-]?key|auth|credential|webhook|signing|salt|cipher|encrypt|bearer|access[_-]?key|client[_-]?secret|session|jwt|dsn|database[_-]?url|db[_-]?url|redis[_-]?url|mongo(?:db)?[_-]?uri)/i;

const SAFE_KEY_NAME =
  /^(node_env|app_env|env|environment|port|host|hostname|debug|log_level|locale|timezone|tz|region|aws_region|aws_default_region|app_name|next_public_app_name|vite_app_name|cors_origins|enable_|feature_|max_|min_|timeout)/i;

/**
 * Determine if a value should be redacted when generating a safe .env.example.
 */
export function shouldRedactEntry(
  entry: ParsedEntry,
  findingsByLine: Map<number, Finding[]>,
): boolean {
  const lineFindings = findingsByLine.get(entry.line) ?? [];
  if (
    lineFindings.some(
      (f) =>
        f.severity === 'critical' ||
        f.category === 'secret-pattern' ||
        f.category === 'high-entropy' ||
        f.category === 'connection-string' ||
        f.category === 'weak-secret',
    )
  ) {
    return true;
  }

  if (SENSITIVE_KEY_NAME.test(entry.key) && entry.value.length > 0) {
    return true;
  }

  return false;
}

function buildPlaceholderForEntry(
  entry: ParsedEntry,
  lineFindings: Finding[],
  includePlaceholders: boolean,
): string {
  if (!includePlaceholders) return '';
  const withPlaceholder = lineFindings.find((f) => f.placeholder);
  if (withPlaceholder?.placeholder) {
    return withPlaceholder.placeholder;
  }

  const key = entry.key.toUpperCase();
  if (/^postgres(ql)?:\/\//i.test(entry.value)) {
    return 'postgresql://USER:PASSWORD@localhost:5432/dbname';
  }
  if (/^mysql:\/\//i.test(entry.value)) {
    return 'mysql://USER:PASSWORD@localhost:3306/dbname';
  }
  if (/^mongodb(\+srv)?:\/\//i.test(entry.value)) {
    return 'mongodb+srv://USER:PASSWORD@cluster.example.com/dbname';
  }
  if (/^rediss?:\/\//i.test(entry.value)) {
    return /^rediss?:\/\/[^@\s]+@/i.test(entry.value)
      ? 'redis://:PASSWORD@localhost:6379'
      : 'redis://localhost:6379';
  }
  if (key.includes('PRIVATE_KEY')) {
    return '"-----BEGIN PRIVATE KEY-----\\nYOUR_PRIVATE_KEY\\n-----END PRIVATE KEY-----"';
  }
  if (key.includes('EMAIL') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.value)) {
    return 'user@example.com';
  }
  if (key.includes('URL') || /^https?:\/\//i.test(entry.value)) {
    return 'https://example.com';
  }
  return `your_${entry.key.toLowerCase()}_here`;
}

/**
 * Generate a safe .env.example file preserving comments and structure while
 * redacting secrets and high-entropy values.
 */
export function generateEnvExample(
  parsed: ParsedEnvFile,
  findings: Finding[] = [],
  partialOptions: Partial<SafeExampleOptions> = {},
): { content: string; redactedCount: number; preservedCount: number } {
  const options: SafeExampleOptions = { ...DEFAULT_EXAMPLE_OPTIONS, ...partialOptions };
  const findingsByLine = new Map<number, Finding[]>();
  for (const finding of findings) {
    const list = findingsByLine.get(finding.line) ?? [];
    list.push(finding);
    findingsByLine.set(finding.line, list);
  }

  const outputLines: string[] = [];
  let redactedCount = 0;
  let preservedCount = 0;

  for (const node of parsed.ast) {
    if (node.type === 'blank') {
      outputLines.push('');
      continue;
    }

    if (node.type === 'comment') {
      if (options.preserveComments) {
        outputLines.push(node.raw);
      }
      continue;
    }

    if (node.type === 'malformed') {
      if (options.preserveComments) {
        outputLines.push(`# [INVALID LINE] ${node.raw}`);
      }
      continue;
    }

    const entry = node.entry!;
    const lineFindings = findingsByLine.get(entry.line) ?? [];
    const prefix = options.preserveExport && entry.hasExport ? 'export ' : '';
    const commentSuffix =
      options.preserveComments && entry.inlineComment ? ` ${entry.inlineComment}` : '';

    const mustRedact = shouldRedactEntry(entry, findingsByLine);
    const keepSafeValue =
      !mustRedact &&
      options.preserveSafeValues &&
      (SAFE_KEY_NAME.test(entry.key) ||
        /^(true|false|\d+|development|production|staging|test|info|debug|warn|error)$/i.test(
          entry.value,
        ));

    if (mustRedact) {
      redactedCount++;
      const placeholder = buildPlaceholderForEntry(
        entry,
        lineFindings,
        options.includePlaceholders,
      );
      outputLines.push(`${prefix}${entry.key}=${placeholder}${commentSuffix}`);
    } else if (keepSafeValue) {
      preservedCount++;
      outputLines.push(`${prefix}${entry.key}=${entry.rawValue}${commentSuffix}`);
    } else if (entry.value === '') {
      preservedCount++;
      outputLines.push(`${prefix}${entry.key}=${commentSuffix}`);
    } else {
      redactedCount++;
      const placeholder = buildPlaceholderForEntry(
        entry,
        lineFindings,
        options.includePlaceholders,
      );
      outputLines.push(`${prefix}${entry.key}=${placeholder}${commentSuffix}`);
    }
  }

  return {
    content: outputLines.join('\n'),
    redactedCount,
    preservedCount,
  };
}

/**
 * Redact a value for safe display/screen sharing while preserving minimal context.
 */
export function maskValue(value: string): string {
  if (value.length === 0) return '(empty)';
  if (value.length <= 4) return '••••';
  if (value.length <= 8) return `${value.slice(0, 2)}••••`;
  return `${value.slice(0, 4)}••••••••${value.slice(-2)}`;
}
