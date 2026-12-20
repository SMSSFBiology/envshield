import { inferValueType } from './generators';
import type { DiffItem, DiffResult, DiffStatus, ParsedEnvFile } from './types';

const SENSITIVE_KEY_REGEX =
  /(secret|token|password|passwd|pwd|api[_-]?key|private[_-]?key|auth|credential|webhook|signing|salt|cipher|access[_-]?key|client[_-]?secret|jwt|database[_-]?url|db[_-]?url|redis[_-]?url|mongo(?:db)?[_-]?uri)/i;

const STATUS_ORDER: Record<DiffStatus, number> = {
  missing: 0,
  'type-mismatch': 1,
  extra: 2,
  changed: 3,
  identical: 4,
};

/**
 * Compare two parsed .env files (left = baseline/local, right = target/production)
 * and classify every variable as missing, extra, type-mismatch, changed, or identical.
 */
export function diffEnv(left: ParsedEnvFile, right: ParsedEnvFile): DiffResult {
  const allKeys = new Set<string>([...left.map.keys(), ...right.map.keys()]);
  const items: DiffItem[] = [];

  for (const key of allKeys) {
    const l = left.map.get(key);
    const r = right.map.get(key);
    const leftType = l ? inferValueType(key, l.value).type : null;
    const rightType = r ? inferValueType(key, r.value).type : null;
    const isSensitive = SENSITIVE_KEY_REGEX.test(key);

    let status: DiffStatus;
    if (l && !r) {
      status = 'missing';
    } else if (!l && r) {
      status = 'extra';
    } else if (l && r) {
      if (l.value === r.value) {
        status = 'identical';
      } else if (
        leftType !== rightType &&
        l.value.trim() !== '' &&
        r.value.trim() !== ''
      ) {
        status = 'type-mismatch';
      } else {
        status = 'changed';
      }
    } else {
      continue;
    }

    items.push({
      key,
      status,
      leftValue: l ? l.value : null,
      rightValue: r ? r.value : null,
      leftLine: l ? l.line : null,
      rightLine: r ? r.line : null,
      leftType,
      rightType,
      isSensitive,
    });
  }

  items.sort((a, b) => {
    const rankDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (rankDiff !== 0) return rankDiff;
    return a.key.localeCompare(b.key);
  });

  const missing = items.filter((i) => i.status === 'missing').length;
  const extra = items.filter((i) => i.status === 'extra').length;
  const changed = items.filter((i) => i.status === 'changed').length;
  const typeMismatch = items.filter((i) => i.status === 'type-mismatch').length;
  const identical = items.filter((i) => i.status === 'identical').length;

  return {
    items,
    summary: {
      total: items.length,
      missing,
      extra,
      changed,
      typeMismatch,
      identical,
    },
  };
}
