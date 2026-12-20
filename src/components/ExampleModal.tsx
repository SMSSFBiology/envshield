import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { generateEnvExample } from '../core/parser';
import type { Finding, ParsedEnvFile } from '../core/types';

interface ExampleModalProps {
  isOpen: boolean;
  onClose: () => void;
  parsed: ParsedEnvFile;
  findings: Finding[];
}

export function ExampleModal({ isOpen, onClose, parsed, findings }: ExampleModalProps) {
  const [preserveComments, setPreserveComments] = useState(true);
  const [preserveSafeValues, setPreserveSafeValues] = useState(true);
  const [includePlaceholders, setIncludePlaceholders] = useState(true);
  const [copied, setCopied] = useState(false);

  const generated = useMemo(
    () =>
      generateEnvExample(parsed, findings, {
        preserveComments,
        preserveSafeValues,
        includePlaceholders,
        preserveExport: true,
      }),
    [parsed, findings, preserveComments, preserveSafeValues, includePlaceholders],
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generated.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const handleDownload = () => {
    const blob = new Blob([generated.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '.env.example';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="example-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#222B38] dark:bg-[#0F141B]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-[#222B38]">
          <div>
            <h2
              id="example-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-[#E6EDF3]"
            >
              Safe .env.example Generator
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              {generated.redactedCount} values redacted · {generated.preservedCount} safe entries preserved · generated locally
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#1A222E] dark:hover:text-[#E6EDF3]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Options */}
        <div className="flex flex-wrap items-center gap-5 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-700 dark:border-[#222B38] dark:bg-[#131922] dark:text-slate-300">
          <label className="flex cursor-pointer items-center gap-2 select-none">
            <input
              type="checkbox"
              checked={preserveComments}
              onChange={(e) => setPreserveComments(e.target.checked)}
              className="h-3.5 w-3.5 accent-teal-600"
            />
            Preserve comments
          </label>
          <label className="flex cursor-pointer items-center gap-2 select-none">
            <input
              type="checkbox"
              checked={preserveSafeValues}
              onChange={(e) => setPreserveSafeValues(e.target.checked)}
              className="h-3.5 w-3.5 accent-teal-600"
            />
            Keep safe defaults
          </label>
          <label className="flex cursor-pointer items-center gap-2 select-none">
            <input
              type="checkbox"
              checked={includePlaceholders}
              onChange={(e) => setIncludePlaceholders(e.target.checked)}
              className="h-3.5 w-3.5 accent-teal-600"
            />
            Include placeholders
          </label>
        </div>

        {/* Output Preview */}
        <div className="min-h-[260px] flex-1 overflow-auto bg-slate-50/70 p-4 dark:bg-[#090C10]">
          <pre className="font-mono text-[13px] leading-relaxed text-slate-800 whitespace-pre dark:text-[#E6EDF3]">
            {generated.content || '# No variables detected yet.'}
          </pre>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-5 py-3.5 dark:border-[#222B38]">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!generated.content}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-[#2C3748] dark:bg-[#151C26] dark:text-slate-200 dark:hover:bg-[#1D2735]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download .env.example
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!generated.content}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-700 disabled:opacity-40 dark:bg-teal-500 dark:text-[#061311] dark:hover:bg-teal-400"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy to clipboard
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
