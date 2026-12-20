import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  generateJsonSchema,
  generatePydanticSchema,
  generateZodSchema,
  inferSchema,
} from '../core/generators';
import type { ParsedEnvFile } from '../core/types';

interface SchemaViewProps {
  parsed: ParsedEnvFile;
}

type SchemaFormat = 'zod' | 'pydantic' | 'json';

const FORMAT_TABS: Array<{
  id: SchemaFormat;
  label: string;
  filename: string;
}> = [
  { id: 'zod', label: 'TypeScript + Zod', filename: 'env.ts' },
  { id: 'pydantic', label: 'Python + Pydantic', filename: 'config.py' },
  { id: 'json', label: 'JSON Schema', filename: 'env.schema.json' },
];

export function SchemaView({ parsed }: SchemaViewProps) {
  const [format, setFormat] = useState<SchemaFormat>('zod');
  const [copied, setCopied] = useState(false);

  const fields = useMemo(() => inferSchema(parsed), [parsed]);

  const codeOutput = useMemo(() => {
    switch (format) {
      case 'zod':
        return generateZodSchema(fields);
      case 'pydantic':
        return generatePydanticSchema(fields);
      case 'json':
        return generateJsonSchema(fields);
    }
  }, [fields, format]);

  const activeMeta = FORMAT_TABS.find((t) => t.id === format)!;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    const mime =
      format === 'json'
        ? 'application/json;charset=utf-8'
        : 'text/plain;charset=utf-8';
    const blob = new Blob([codeOutput], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeMeta.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      {/* Left: Inferred Schema Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-5 dark:border-[#222B38] dark:bg-[#0F141B]">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-[#222B38] dark:bg-[#131922]">
          <h2 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Inferred Variables
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {fields.length} keys
          </span>
        </div>

        <div className="max-h-[560px] overflow-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-[#222B38] dark:text-slate-400">
                <th className="px-4 py-2 font-medium">Key</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Rule</th>
                <th className="px-3 py-2 text-right font-medium">Line</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1D2532]">
              {fields.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    Paste a .env file in the Scanner tab to infer variable types.
                  </td>
                </tr>
              ) : (
                fields.map((field) => (
                  <tr
                    key={field.key}
                    className="hover:bg-slate-50/70 dark:hover:bg-[#131922]"
                  >
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-[#E6EDF3]">
                      <div className="break-all">{field.key}</div>
                      {field.isSecret && (
                        <div className="mt-0.5 font-sans text-[11px] text-amber-600 dark:text-amber-400">
                          Sensitive
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-teal-700 dark:text-teal-400">
                      {field.type}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600 dark:text-slate-400">
                      {field.required ? 'Required' : 'Optional'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-500">
                      {field.line}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right: Code Output Panel */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-7 dark:border-[#222B38] dark:bg-[#0F141B]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#222B38] dark:bg-[#131922]">
          <div
            role="tablist"
            aria-label="Schema output format"
            className="flex items-center gap-1"
          >
            {FORMAT_TABS.map((tab) => {
              const isActive = format === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setFormat(tab.id);
                    setCopied(false);
                  }}
                  className={`shrink-0 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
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

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#2C3748] dark:bg-[#151C26] dark:text-slate-300 dark:hover:bg-[#1D2735]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {activeMeta.filename}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-teal-600 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:text-[#061311] dark:hover:bg-teal-400"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>

        <div className="max-h-[560px] overflow-auto bg-slate-50/70 p-4 dark:bg-[#090C10]">
          <pre className="font-mono text-[13px] leading-[1.65] text-slate-800 whitespace-pre dark:text-[#E6EDF3]">
            <code>{codeOutput}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
