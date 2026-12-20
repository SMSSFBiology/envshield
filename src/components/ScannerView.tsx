import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { CodeEditor } from './CodeEditor';
import { SAMPLE_PRESETS } from '../core/presets';
import type { Finding, ScanResult, Severity } from '../core/types';

interface ScannerViewProps {
  envContent: string;
  onEnvChange: (value: string) => void;
  scanResult: ScanResult;
  onOpenExample: () => void;
}

type SeverityFilter = 'all' | Severity;

const SEVERITY_META: Record<
  Severity,
  { label: string; textClass: string; Icon: typeof ShieldAlert }
> = {
  critical: {
    label: 'Critical',
    textClass: 'text-red-600 dark:text-red-400',
    Icon: ShieldAlert,
  },
  warning: {
    label: 'Warning',
    textClass: 'text-amber-600 dark:text-amber-400',
    Icon: AlertTriangle,
  },
  info: {
    label: 'Info',
    textClass: 'text-blue-600 dark:text-blue-400',
    Icon: Info,
  },
};

export function ScannerView({
  envContent,
  onEnvChange,
  scanResult,
  onOpenExample,
}: ScannerViewProps) {
  const [filter, setFilter] = useState<SeverityFilter>('all');
  const [query, setQuery] = useState('');
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);

  const lineSeverities = useMemo(() => {
    const map = new Map<number, Severity>();
    const rank: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
    for (const f of scanResult.findings) {
      const existing = map.get(f.line);
      if (!existing || rank[f.severity] < rank[existing]) {
        map.set(f.line, f.severity);
      }
    }
    return map;
  }, [scanResult.findings]);

  const filteredFindings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scanResult.findings.filter((f: Finding) => {
      if (filter !== 'all' && f.severity !== filter) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        (f.key?.toLowerCase().includes(q) ?? false) ||
        f.description.toLowerCase().includes(q) ||
        f.ruleId.toLowerCase().includes(q)
      );
    });
  }, [scanResult.findings, filter, query]);

  const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === e.target.value);
    if (preset) {
      onEnvChange(preset.content);
      setHighlightedLine(null);
    }
  };

  const { summary } = scanResult;

  return (
    <div className="space-y-5">
      {/* Compact Audit Metrics Strip (unboxed, hairline-separated, tabular numerals) */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4 dark:border-[#222B38] dark:bg-[#222B38]">
        <div className="bg-white px-4 py-3.5 dark:bg-[#0F141B]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Critical Leaks</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-red-600 dark:text-red-400">
            {summary.critical}
          </p>
        </div>
        <div className="bg-white px-4 py-3.5 dark:bg-[#0F141B]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Warnings</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {summary.warning}
          </p>
        </div>
        <div className="bg-white px-4 py-3.5 dark:bg-[#0F141B]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Info Notes</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-blue-600 dark:text-blue-400">
            {summary.info}
          </p>
        </div>
        <div className="bg-white px-4 py-3.5 dark:bg-[#0F141B]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Clean Variables</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {summary.passedChecks}
            <span className="ml-1.5 text-sm font-normal text-slate-400 dark:text-slate-500">
              / {summary.variableCount}
            </span>
          </p>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: .env Input Editor */}
        <div className="lg:col-span-6">
          <CodeEditor
            id="scanner-env-input"
            label=".env Input"
            value={envContent}
            onChange={(val) => {
              onEnvChange(val);
              setHighlightedLine(null);
            }}
            lineSeverities={lineSeverities}
            highlightedLine={highlightedLine}
            heightClass="h-[540px]"
            headerRight={
              <select
                aria-label="Load sample preset"
                defaultValue="fullstack-audit"
                onChange={handlePresetChange}
                className="max-w-[180px] rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:max-w-none dark:border-[#2C3748] dark:bg-[#0F141B] dark:text-slate-300"
              >
                <option value="" disabled>
                  Sample presets...
                </option>
                {SAMPLE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            }
          />
        </div>

        {/* Right: Findings Panel */}
        <div className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-6 dark:border-[#222B38] dark:bg-[#0F141B]">
          {/* Findings toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#222B38] dark:bg-[#131922]">
            <div
              role="tablist"
              aria-label="Filter findings by severity"
              className="flex items-center gap-1"
            >
              {(
                [
                  { id: 'all', label: `All (${summary.total})` },
                  { id: 'critical', label: `Critical (${summary.critical})` },
                  { id: 'warning', label: `Warning (${summary.warning})` },
                  { id: 'info', label: `Info (${summary.info})` },
                ] as Array<{ id: SeverityFilter; label: string }>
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

            <div className="relative min-w-[160px] flex-1 sm:max-w-[200px]">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter key or rule..."
                aria-label="Filter findings by key or rule"
                className="w-full rounded border border-slate-300 bg-white py-1 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-[#2C3748] dark:bg-[#0F141B] dark:text-[#E6EDF3] dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Findings list */}
          <div className="h-[536px] divide-y divide-slate-200 overflow-y-auto dark:divide-[#1D2532]">
            {envContent.trim().length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  No environment file loaded
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  Paste or drop a .env file on the left, or load a sample preset to inspect secret patterns and Shannon entropy locally.
                </p>
                <button
                  type="button"
                  onClick={() => onEnvChange(SAMPLE_PRESETS[0].content)}
                  className="mt-4 rounded-md bg-teal-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:text-[#061311] dark:hover:bg-teal-400"
                >
                  Load sample .env
                </button>
              </div>
            ) : filteredFindings.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <CheckCircle2
                  className="h-7 w-7 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                  {summary.total === 0
                    ? 'No security issues detected'
                    : 'No findings match the current filter'}
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                  {summary.total === 0
                    ? `Audited ${summary.variableCount} variables locally. You can still generate a sanitized .env.example or export a typed schema.`
                    : 'Try switching severity tabs or clearing your search query.'}
                </p>
                {summary.total === 0 && (
                  <button
                    type="button"
                    onClick={onOpenExample}
                    className="mt-4 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2C3748] dark:bg-[#151C26] dark:text-slate-200 dark:hover:bg-[#1E2735]"
                  >
                    Preview .env.example
                  </button>
                )}
              </div>
            ) : (
              filteredFindings.map((finding) => {
                const meta = SEVERITY_META[finding.severity];
                const Icon = meta.Icon;
                const isSelected = highlightedLine === finding.line;

                return (
                  <article
                    key={finding.id}
                    className={`p-4 transition-colors ${
                      isSelected
                        ? 'bg-teal-50/70 dark:bg-teal-950/25'
                        : 'hover:bg-slate-50/80 dark:hover:bg-[#131922]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${meta.textClass}`}
                          aria-hidden="true"
                        />
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]">
                          {finding.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setHighlightedLine(finding.line)}
                        aria-label={`Highlight line ${finding.line} for ${finding.title}`}
                        className="shrink-0 whitespace-nowrap font-mono text-xs tabular-nums text-slate-600 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-teal-600 hover:decoration-teal-500 dark:text-slate-400 dark:decoration-slate-700 dark:hover:text-teal-400"
                      >
                        Line {finding.line}
                        {finding.endLine > finding.line ? `–${finding.endLine}` : ''}
                      </button>
                    </div>

                    {/* Unboxed typographic metadata line */}
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className={`font-medium ${meta.textClass}`}>
                        {meta.label}
                      </span>
                      {finding.key && (
                        <>
                          <span aria-hidden="true">·</span>
                          <code className="font-mono text-slate-700 dark:text-slate-300">
                            {finding.key}
                          </code>
                        </>
                      )}
                      {finding.entropy !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Entropy {finding.entropy} bits/char
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-500 dark:text-slate-500">
                        {finding.matchedValuePreview}
                      </span>
                    </div>

                    <p className="mt-2 text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                      {finding.description}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        Fix:{' '}
                      </span>
                      {finding.suggestion}
                    </p>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
