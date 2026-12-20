import { useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { DiffView } from './components/DiffView';
import { ExampleModal } from './components/ExampleModal';
import { Header, type ActiveTab } from './components/Header';
import { ScannerView } from './components/ScannerView';
import { SchemaView } from './components/SchemaView';
import { ShortcutsModal } from './components/ShortcutsModal';
import { parseEnv } from './core/parser';
import {
  DIFF_PRESET_LOCAL,
  DIFF_PRESET_PRODUCTION,
  SAMPLE_PRESETS,
} from './core/presets';
import { scanEnv } from './core/scanner';

const TAB_COPY: Record<ActiveTab, { title: string; subtitle: string }> = {
  scanner: {
    title: 'Secret Leak & Misconfiguration Scanner',
    subtitle:
      'Audit .env files for leaked tokens, high-entropy strings, embedded DB credentials, and duplicate keys.',
  },
  diff: {
    title: 'Visual Environment Diff',
    subtitle:
      'Compare two environment files side by side to catch missing keys, drift, and type mismatches.',
  },
  schema: {
    title: 'Typed Config Schema Generator',
    subtitle:
      'Infer variable types from your .env file and export Zod, Pydantic, or JSON Schema validation code.',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [isDark, setIsDark] = useState(true);
  const [envContent, setEnvContent] = useState<string>(SAMPLE_PRESETS[0].content);
  const [diffLeft, setDiffLeft] = useState<string>(DIFF_PRESET_LOCAL);
  const [diffRight, setDiffRight] = useState<string>(DIFF_PRESET_PRODUCTION);
  const [maskValues, setMaskValues] = useState<boolean>(false);
  const [isExampleOpen, setIsExampleOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === '1') {
          e.preventDefault();
          setActiveTab('scanner');
        } else if (key === '2') {
          e.preventDefault();
          setActiveTab('diff');
        } else if (key === '3') {
          e.preventDefault();
          setActiveTab('schema');
        } else if (key === 'e') {
          e.preventDefault();
          setIsExampleOpen(true);
        } else if (key === 'm') {
          e.preventDefault();
          setMaskValues((prev) => !prev);
        } else if (key === 't') {
          e.preventDefault();
          setIsDark((prev) => !prev);
        }
        return;
      }

      if (!isEditing && e.key === '?') {
        e.preventDefault();
        setIsShortcutsOpen(true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const parsedEnv = useMemo(() => parseEnv(envContent), [envContent]);
  const scanResult = useMemo(() => scanEnv(parsedEnv), [parsedEnv]);
  const copy = TAB_COPY[activeTab];

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-slate-900 dark:bg-[#090C10] dark:text-[#E6EDF3]">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onOpenExample={() => setIsExampleOpen(true)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        issueCount={scanResult.summary.total}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
        {/* Contextual Workspace Header + Privacy Indicator */}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-[#E6EDF3]">
              {copy.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {copy.subtitle}
            </p>
          </div>

          <div
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-emerald-700 dark:text-emerald-400"
            data-testid="privacy-indicator"
          >
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>100% Local-First</span>
            <span aria-hidden="true">·</span>
            <span>Zero Network Requests</span>
          </div>
        </div>

        {/* Active Tool View */}
        {activeTab === 'scanner' && (
          <ScannerView
            envContent={envContent}
            onEnvChange={setEnvContent}
            scanResult={scanResult}
            onOpenExample={() => setIsExampleOpen(true)}
          />
        )}

        {activeTab === 'diff' && (
          <DiffView
            leftEnv={diffLeft}
            rightEnv={diffRight}
            onLeftChange={setDiffLeft}
            onRightChange={setDiffRight}
            maskValues={maskValues}
            onToggleMask={() => setMaskValues((prev) => !prev)}
          />
        )}

        {activeTab === 'schema' && <SchemaView parsed={parsedEnv} />}
      </main>

      <footer className="border-t border-slate-200 bg-white/60 py-4 dark:border-[#1D2532] dark:bg-[#090C10]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:px-6 dark:text-slate-400">
          <span>EnvShield · Open-source MIT License · Runs entirely in browser memory</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsShortcutsOpen(true)}
              className="hover:text-slate-900 dark:hover:text-[#E6EDF3]"
            >
              Shortcuts (?)
            </button>
          </div>
        </div>
      </footer>

      <ExampleModal
        isOpen={isExampleOpen}
        onClose={() => setIsExampleOpen(false)}
        parsed={parsedEnv}
        findings={scanResult.findings}
      />
      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
}
