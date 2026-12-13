import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { parseAuditLogRow } from '@/components/audit/auditLogParser';
import { StatusPill } from '@/components/noc/StatusPill';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useI18n, type Locale } from '@/contexts/I18nContext';
import { ACTION_LABEL_KEYS, type ActionType, type AuditLogItem } from '@/types/netops';

function formatFullTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleTimeString(locale === 'id' ? 'id-ID' : 'en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

interface AuditJsonModalProps {
  log: AuditLogItem | null;
  onClose: () => void;
}

export function AuditJsonModal({ log, onClose }: AuditJsonModalProps) {
  const { locale, t, formatDate } = useI18n();
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCopied(false);
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [log?.id]);

  const handleCopyJson = async () => {
    if (!log) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(log.details, null, 2));
      setCopied(true);
      toast.success(t('audit.toast.copySuccess'));
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      toast.error(t('audit.toast.copyError'));
    }
  };

  const parsed = log
    ? parseAuditLogRow(log, {
        systemFallback: t('audit.systemTarget'),
        globalFallback: t('audit.globalTarget'),
      })
    : null;

  const actionLabel =
    parsed?.actionName && parsed.actionName in ACTION_LABEL_KEYS
      ? t(ACTION_LABEL_KEYS[parsed.actionName as ActionType])
      : parsed?.actionName;

  return (
    <Dialog
      open={Boolean(log)}
      onClose={onClose}
      title={t('audit.modal.title')}
      className="max-w-2xl"
    >
      {log && parsed && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
            <div className="flex items-center gap-2">
              <StatusPill label={parsed.eventLabel} tone={parsed.eventTone} />
              {actionLabel && (
                <span className="rounded border border-white/10 bg-surface-muted px-2 py-0.5 font-mono text-xs text-zinc-200">
                  {actionLabel}
                </span>
              )}
            </div>
            <span className="font-mono tabular-nums">
              {formatDate(log.createdAt)}, {formatFullTime(log.createdAt, locale)}
            </span>
          </div>

          <pre className="max-h-96 overflow-auto rounded-lg border border-white/[0.08] bg-surface-muted p-3.5 font-mono text-xs text-zinc-300">
            {JSON.stringify(log.details, null, 2)}
          </pre>

          <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleCopyJson()}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copied ? t('audit.modal.copied') : t('audit.modal.copy')}
            </Button>

            <Button variant="secondary" size="sm" onClick={onClose}>
              {t('audit.modal.close')}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
