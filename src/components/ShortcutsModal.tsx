import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'Alt + 1', description: 'Switch to Scanner' },
  { keys: 'Alt + 2', description: 'Switch to Diff' },
  { keys: 'Alt + 3', description: 'Switch to Schema' },
  { keys: 'Alt + E', description: 'Generate safe .env.example' },
  { keys: 'Alt + M', description: 'Toggle Mask Values in Diff' },
  { keys: 'Alt + T', description: 'Toggle Dark / Light theme' },
  { keys: '?', description: 'Show keyboard shortcuts' },
  { keys: 'Esc', description: 'Close open dialog' },
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#222B38] dark:bg-[#0F141B]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-[#222B38]">
          <h2
            id="shortcuts-title"
            className="text-sm font-semibold text-slate-900 dark:text-[#E6EDF3]"
          >
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#1A222E] dark:hover:text-[#E6EDF3]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="divide-y divide-slate-200 px-5 py-2 dark:divide-[#1D2532]">
          {SHORTCUTS.map((item) => (
            <li
              key={item.keys}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <span className="text-slate-700 dark:text-slate-300">
                {item.description}
              </span>
              <kbd className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:border-[#2C3748] dark:bg-[#161D27] dark:text-slate-300">
                {item.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
