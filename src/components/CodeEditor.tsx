import { useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import type { Severity } from '../core/types';

interface CodeEditorProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  lineSeverities?: Map<number, Severity>;
  highlightedLine?: number | null;
  heightClass?: string;
  headerRight?: React.ReactNode;
  ariaLabel?: string;
}

const SEVERITY_GUTTER_CLASS: Record<Severity, string> = {
  critical: 'bg-red-500/15 text-red-700 dark:text-red-400 font-semibold',
  warning: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold',
  info: 'bg-blue-500/15 text-blue-700 dark:text-blue-400',
};

export function CodeEditor({
  id,
  label,
  value,
  onChange,
  placeholder = '# Paste your .env contents here or drop a file...',
  lineSeverities,
  highlightedLine,
  heightClass = 'h-[480px]',
  headerRight,
  ariaLabel,
}: CodeEditorProps) {
  const [isDragging, setIsDragging] = useState(false);
  const gutterRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lines = value.length > 0 ? value.split('\n') : [''];

  const handleScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const readDroppedFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      readDroppedFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      readDroppedFile(file);
      e.target.value = '';
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-lg border bg-white transition-colors dark:bg-[#0F141B] ${
        isDragging
          ? 'border-teal-500 ring-2 ring-teal-500/30'
          : 'border-slate-200 dark:border-[#222B38]'
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#222B38] dark:bg-[#131922]">
        <div className="flex items-center gap-2 min-w-0">
          <label
            htmlFor={id}
            className="truncate text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {label}
          </label>
          <span className="shrink-0 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-500">
            · {lines.length} {lines.length === 1 ? 'line' : 'lines'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {headerRight}
          <input
            ref={fileInputRef}
            type="file"
            accept=".env,.env.local,.env.production,.env.staging,.env.development,.env.example,.txt,text/plain"
            onChange={handleFileChange}
            className="hidden"
            tabIndex={-1}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-slate-400 dark:hover:bg-[#1C2533] dark:hover:text-[#E6EDF3]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Load file
          </button>
          <button
            type="button"
            onClick={() => onChange('')}
            disabled={value.length === 0}
            aria-label={`Clear ${label}`}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-[#1C2533] dark:hover:text-[#E6EDF3]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>
      </div>

      {/* Editor Surface */}
      <div className={`relative flex ${heightClass} font-mono text-[13px] leading-[1.65]`}>
        {/* Line number gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-12 shrink-0 select-none overflow-hidden border-r border-slate-200 bg-slate-50/70 py-3 text-right dark:border-[#1E2633] dark:bg-[#0C1016]"
        >
          {lines.map((_, idx) => {
            const lineNum = idx + 1;
            const sev = lineSeverities?.get(lineNum);
            const isHighlighted = highlightedLine === lineNum;
            return (
              <div
                key={lineNum}
                className={`px-2 tabular-nums transition-colors ${
                  isHighlighted
                    ? 'bg-teal-500/20 text-teal-700 dark:text-teal-300 font-semibold'
                    : sev
                      ? SEVERITY_GUTTER_CLASS[sev]
                      : 'text-slate-400 dark:text-slate-600'
                }`}
              >
                {lineNum}
              </div>
            );
          })}
        </div>

        {/* Editable textarea */}
        <textarea
          ref={textareaRef}
          id={id}
          aria-label={ariaLabel ?? label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={handleScroll}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          wrap="off"
          placeholder={placeholder}
          className="font-mono h-full w-full resize-none overflow-auto bg-transparent px-3.5 py-3 text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#E6EDF3] dark:placeholder:text-slate-600"
        />

        {/* Drag overlay */}
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-teal-500/10 backdrop-blur-[1px]">
            <div className="rounded-md border border-teal-500 bg-white px-4 py-2 text-sm font-medium text-teal-700 dark:bg-[#0F141B] dark:text-teal-300">
              Drop .env file to inspect locally
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
