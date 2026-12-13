import { MessageSquare, Plus, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useI18n, type Locale } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';
import type { ChatSessionItem } from '@/types/netops';

interface CopilotHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  sessions: ChatSessionItem[];
  isLoading: boolean;
  activeSessionId: string | null;
  disabled: boolean;
  onSelectSession: (sessionId: string) => void;
  onNewChat: () => void;
  onDeleteSession: (sessionId: string) => void;
}

function formatShortTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(locale === 'id' ? 'id-ID' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CopilotHistoryDrawer({
  open,
  onClose,
  sessions,
  isLoading,
  activeSessionId,
  disabled,
  onSelectSession,
  onNewChat,
  onDeleteSession,
}: CopilotHistoryDrawerProps) {
  const { locale, t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && window.innerWidth < 1024) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const drawerBody = (
    <div className="glass-panel-strong flex h-full w-72 flex-col border-y-0 border-l-0 border-r border-white/[0.08]">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-2.5">
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => {
            onNewChat();
            if (window.innerWidth < 1024) onClose();
          }}
          className="flex-1 justify-start bg-surface-muted/70 border-white/10"
        >
          <Plus className="h-3.5 w-3.5 text-accent-soft" aria-hidden="true" />
          {t('copilot.history.newSession')}
        </Button>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('copilot.history.closeAria')}
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-accent-soft cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, idx) => <Skeleton key={idx} className="h-12 w-full" />)
        ) : sessions.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-zinc-500">
            {t('copilot.history.empty')}
          </div>
        ) : (
          sessions.map((session) => {
            const isActive = session.id === activeSessionId;
            return (
              <div
                key={session.id}
                className={cn(
                  'group relative flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors',
                  isActive
                    ? 'border-accent/35 bg-accent/15 text-zinc-100'
                    : 'border-transparent text-zinc-300 hover:bg-white/[0.05] hover:text-zinc-100'
                )}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSelectSession(session.id);
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className="flex min-w-0 flex-1 items-start gap-2 text-left cursor-pointer disabled:cursor-not-allowed"
                >
                  <MessageSquare
                    className={cn(
                      'mt-0.5 h-3.5 w-3.5 shrink-0',
                      isActive ? 'text-accent-soft' : 'text-zinc-500'
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium">{session.title}</div>
                    <div className="mt-0.5 font-mono text-[10px] tabular-nums text-zinc-500">
                      {formatShortTime(session.updatedAt, locale)}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  aria-label={t('copilot.history.deleteAria', { title: session.title })}
                  disabled={disabled}
                  onClick={() => onDeleteSession(session.id)}
                  className="shrink-0 rounded p-1 text-zinc-500 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Side Rail */}
      <aside aria-label={t('copilot.history.drawerAria')} className="hidden lg:flex lg:shrink-0">
        {drawerBody}
      </aside>

      {/* Mobile / Tablet Overlay Drawer */}
      <div className="fixed inset-0 z-40 flex lg:hidden">
        {drawerBody}
        <div
          className="flex-1 bg-canvas/75 backdrop-blur-xs"
          onClick={onClose}
          aria-hidden="true"
        />
      </div>
    </>
  );
}
