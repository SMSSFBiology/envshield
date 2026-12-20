import { FileCheck2, Keyboard, Moon, ShieldCheck, Sun } from 'lucide-react';

export type ActiveTab = 'scanner' | 'diff' | 'schema';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenExample: () => void;
  onOpenShortcuts: () => void;
  issueCount: number;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; shortcut: string }> = [
  { id: 'scanner', label: 'Scanner', shortcut: '1' },
  { id: 'diff', label: 'Diff', shortcut: '2' },
  { id: 'schema', label: 'Schema', shortcut: '3' },
];

export function Header({
  activeTab,
  onTabChange,
  isDark,
  onToggleTheme,
  onOpenExample,
  onOpenShortcuts,
  issueCount,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-[#222B38] dark:bg-[#090C10]/95">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex shrink-0 items-center gap-2.5">
          <ShieldCheck
            className="h-5 w-5 text-teal-600 dark:text-teal-400"
            aria-hidden="true"
            strokeWidth={2}
          />
          <span className="whitespace-nowrap text-base font-semibold tracking-tight text-slate-900 dark:text-[#E6EDF3]">
            EnvShield
          </span>
        </div>

        {/* Zone 2: Primary Tool Navigation */}
        <nav
          aria-label="Primary tools"
          className="hidden items-center gap-1 sm:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={
                  item.id === 'scanner' && issueCount > 0
                    ? `Scanner, ${issueCount} issues`
                    : item.label
                }
                className={`relative shrink-0 whitespace-nowrap rounded-md px-3.5 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                  isActive
                    ? 'bg-slate-100 text-slate-900 dark:bg-[#151C26] dark:text-[#E6EDF3]'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#121821] dark:hover:text-[#E6EDF3]'
                }`}
              >
                {item.label}
                {item.id === 'scanner' && issueCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="ml-1.5 font-mono text-xs tabular-nums text-amber-600 dark:text-amber-400"
                  >
                    · {issueCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme, Shortcuts & Primary Action */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            className="hidden h-9 w-9 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 md:inline-flex dark:text-slate-400 dark:hover:bg-[#151C26] dark:hover:text-[#E6EDF3]"
          >
            <Keyboard className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode (Alt+T)' : 'Switch to dark mode (Alt+T)'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-slate-400 dark:hover:bg-[#151C26] dark:hover:text-[#E6EDF3]"
          >
            {isDark ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenExample}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-teal-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 sm:px-3.5 sm:text-sm dark:bg-teal-500 dark:text-[#061311] dark:hover:bg-teal-400 dark:focus-visible:ring-offset-[#090C10]"
          >
            <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Generate Safe .env.example</span>
            <span className="sm:hidden">.env.example</span>
          </button>
        </div>
      </div>

      {/* Mobile tool tabs */}
      <nav
        aria-label="Primary tools mobile"
        className="flex items-center gap-1 border-t border-slate-200 px-4 py-1.5 sm:hidden dark:border-[#222B38]"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-center text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-slate-100 text-slate-900 dark:bg-[#151C26] dark:text-[#E6EDF3]'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
              {item.id === 'scanner' && issueCount > 0 && (
                <span className="ml-1 font-mono tabular-nums text-amber-600 dark:text-amber-400">
                  ({issueCount})
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
