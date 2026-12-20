import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  EyeOff,
  MinusCircle,
  PlusCircle,
  Repeat2,
  TriangleAlert,
} from 'lucide-react';
import { CodeEditor } from './CodeEditor';
import { diffEnv } from '../core/diff';
import { maskValue, parseEnv } from '../core/parser';
import { DIFF_PRESET_LOCAL, DIFF_PRESET_PRODUCTION } from '../core/presets';
import type { DiffStatus } from '../core/types';

interface DiffViewProps {
  leftEnv: string;
  rightEnv: string;
  onLeftChange: (val: string) => void;
  onRightChange: (val: string) => void;
  maskValues: boolean;
  onToggleMask: () => void;
}

type DiffFilter = 'all' | 'diffs' | DiffStatus;

const STATUS_META: Record<
  DiffStatus,
  { label: string; textClass: string; Icon: typeof MinusCircle }
> = {
  missing: {
    label: 'Missing in target',
    textClass: 'text-red-600 dark:text-red-400',
    Icon: MinusCircle,
  },
  extra: {
    label: 'Extra in target',
    textClass: 'text-blue-600 dark:text-blue-400',
    Icon: PlusCircle,
  },
  'type-mismatch': {
    label: 'Type mismatch',
    textClass: 'text-amber-600 dark:text-amber-400',
    Icon: TriangleAlert,
  },
  changed: {
    label: 'Changed',
    textClass: 'text-slate-700 dark:text-slate-300',
    Icon: Repeat2,
  },
  identical: {
    label: 'Identical',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    Icon: CheckCircle2,
  },
};

export function DiffView({
  leftEnv,
  rightEnv,
  onLeftChange,
  onRightChange,
  maskValues,
  onToggleMask,
}: DiffViewProps) {
  const [filter, setFilter] = useState<DiffFilter>('all');

  const diff = useMemo(() => {
    const leftParsed = parseEnv(leftEnv);
    const rightParsed = parseEnv(rightEnv);
    return diffEnv(leftParsed, rightParsed);
  }, [leftEnv, rightEnv]);

  const filteredItems = useMemo(() => {
    return diff.items.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'diffs') return item.status !== 'identical';
      return item.status === filter;
    });
  }, [diff.items, filter]);

  const formatCell = (value: string | null) => {
    if (value === null) return '—';
    if (value === '') return '(empty)';
    return maskValues ? maskValue(value) : value;
  };

  const handleSwap = () => {
    const prevLeft = leftEnv;
    onLeftChange(rightEnv);
    onRightChange(prevLeft);
  };

  const handleResetSamples = () => {
    onLeftChange(DIFF_PRESET_LOCAL);
    onRightChange(DIFF_PRESET_PRODUCTION);
  };

  const { summary } = diff;
  const diffCount = summary.missing + summary.extra + summary.changed + summary.typeMismatch;

  return (
    <div className="space-y-5">
      {/* Side-by-side Editors */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <CodeEditor
          id="diff-left-env"
          label="Baseline (.env.local)"
          value={leftEnv}
          onChange={onLeftChange}
          heightClass="h-[240px]"
        />
        <CodeEditor
          id="diff-right-env"
          label="Target (.env.production)"
          value={rightEnv}
          onChange={onRightChange}
          heightClass="h-[240px]"
        />
      </div>

      {/* Controls & Diff Summary */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#222B38] dark:bg-[#0F141B]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-[#222B38] dark:bg-[#131922]">
          <div
            role="tablist"
            aria-label="Filter diff entries"
            className="flex flex-wrap items-center gap-1"
          >
            {(
              [
                { id: 'all', label: `All (${summary.total})` },
                { id: 'diffs', label: `Differences (${diffCount})` },
                { id: 'missing', label: `Missing (${summary.missing})` },
                { id: 'type-mismatch', label: `Type Mismatch (${summary.typeMismatch})` },
                { id: 'extra', label: `Extra (${summary.extra})` },
                { id: 'changed', label: `Changed (${summary.changed})` },
                { id: 'identical', label: `Identical (${summary.identical})` },
              ] as Array<{ id: DiffFilter; label: string }>
            ).map((tab) => {
              const isActive = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFilter(tab.id)}
                  className={`shrink-0 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1E2736] dark:text-[#E6EDF3]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-[#E6EDF3]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSwap}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#2C3748] dark:bg-[#151C26] dark:text-slate-300 dark:hover:bg-[#1D2735]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              Swap
            </button>
            <button
              type="button"
              onClick={handleResetSamples}
              className="inline-flex shrink-0 items-center whitespace-nowrap rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#2C3748] dark:bg-[#151C26] dark:text-slate-300 dark:hover:bg-[#1D2735]"
            >
              Reset sample pair
            </button>
            <button
              type="button"
              onClick={onToggleMask}
              aria-pressed={maskValues}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                maskValues
                  ? 'bg-teal-600 text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-[#061311] dark:hover:bg-teal-400'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-[#2C3748] dark:bg-[#151C26] dark:text-slate-300 dark:hover:bg-[#1D2735]'
              }`}
            >
              {maskValues ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Values Masked
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Mask Values
                </>
              )}
            </button>
          </div>
        </div>

        {/* Comparison Matrix */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-[#222B38] dark:text-slate-400">
                <th className="px-4 py-2.5 font-medium">Variable</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Baseline (.env.local)</th>
                <th className="px-4 py-2.5 font-medium">Target (.env.production)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1D2532]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    {summary.total === 0
                      ? 'Paste or drop two .env files above to compare them side by side.'
                      : 'No variables match this filter.'}
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const meta = STATUS_META[item.status];
                  const Icon = meta.Icon;

                  const rowTint =
                    item.status === 'missing'
                      ? 'bg-red-50/40 dark:bg-red-950/15'
                      : item.status === 'type-mismatch'
                        ? 'bg-amber-50/40 dark:bg-amber-950/15'
                        : item.status === 'extra'
                          ? 'bg-blue-50/40 dark:bg-blue-950/15'
                          : '';

                  return (
                    <tr key={item.key} className={`${rowTint} transition-colors`}>
                      <td className="px-4 py-2.5 align-top font-mono font-medium text-slate-900 dark:text-[#E6EDF3]">
                        {item.key}
                      </td>
                      <td className="px-4 py-2.5 align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap font-medium ${meta.textClass}`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="max-w-[280px] px-4 py-2.5 align-top font-mono text-slate-700 dark:text-slate-300">
                        <div className="break-all">{formatCell(item.leftValue)}</div>
                        {item.leftType && (
                          <div className="mt-0.5 font-sans text-[11px] text-slate-500 dark:text-slate-500">
                            {item.leftType}
                            {item.leftLine !== null ? ` · line ${item.leftLine}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="max-w-[280px] px-4 py-2.5 align-top font-mono text-slate-700 dark:text-slate-300">
                        <div className="break-all">{formatCell(item.rightValue)}</div>
                        {item.rightType && (
                          <div className="mt-0.5 font-sans text-[11px] text-slate-500 dark:text-slate-500">
                            {item.rightType}
                            {item.rightLine !== null ? ` · line ${item.rightLine}` : ''}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
