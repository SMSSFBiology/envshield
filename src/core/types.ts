export type QuoteStyle = 'none' | 'single' | 'double' | 'backtick';

export interface ParsedEntry {
  key: string;
  value: string;
  rawValue: string;
  line: number;
  endLine: number;
  hasExport: boolean;
  quoteStyle: QuoteStyle;
  inlineComment: string | null;
  rawLine: string;
  isMultiline: boolean;
  isDuplicate: boolean;
  firstOccurrenceLine: number | null;
}

export type AstNodeType = 'comment' | 'blank' | 'entry' | 'malformed';

export interface AstNode {
  type: AstNodeType;
  line: number;
  endLine: number;
  raw: string;
  entry?: ParsedEntry;
  error?: string;
}

export interface ParseError {
  line: number;
  raw: string;
  message: string;
}

export interface ParsedEnvFile {
  entries: ParsedEntry[];
  /** Deduplicated map holding the last value declared for each key */
  map: Map<string, ParsedEntry>;
  ast: AstNode[];
  errors: ParseError[];
  duplicateKeys: Array<{ key: string; lines: number[] }>;
  totalLines: number;
}

export type Severity = 'critical' | 'warning' | 'info';

export type FindingCategory =
  | 'secret-pattern'
  | 'high-entropy'
  | 'connection-string'
  | 'weak-secret'
  | 'misconfiguration'
  | 'duplicate-key'
  | 'syntax';

export interface Finding {
  id: string;
  key: string | null;
  ruleId: string;
  title: string;
  severity: Severity;
  category: FindingCategory;
  line: number;
  endLine: number;
  matchedValuePreview: string;
  entropy?: number;
  description: string;
  suggestion: string;
  placeholder?: string;
}

export interface ScanSummary {
  total: number;
  critical: number;
  warning: number;
  info: number;
  passedChecks: number;
  variableCount: number;
}

export interface ScanResult {
  findings: Finding[];
  summary: ScanSummary;
}

export type InferredType =
  | 'port'
  | 'url'
  | 'email'
  | 'boolean'
  | 'number'
  | 'enum'
  | 'string';

export interface InferredField {
  key: string;
  sampleValue: string;
  type: InferredType;
  required: boolean;
  isSecret: boolean;
  defaultValue: string | null;
  enumValues?: string[];
  line: number;
  description: string;
}

export type DiffStatus =
  | 'missing'
  | 'extra'
  | 'changed'
  | 'type-mismatch'
  | 'identical';

export interface DiffItem {
  key: string;
  status: DiffStatus;
  leftValue: string | null;
  rightValue: string | null;
  leftLine: number | null;
  rightLine: number | null;
  leftType: InferredType | null;
  rightType: InferredType | null;
  isSensitive: boolean;
}

export interface DiffSummary {
  total: number;
  missing: number;
  extra: number;
  changed: number;
  typeMismatch: number;
  identical: number;
}

export interface DiffResult {
  items: DiffItem[];
  summary: DiffSummary;
}
