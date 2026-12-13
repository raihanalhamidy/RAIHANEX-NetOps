import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { parseAuditLogRow } from '@/components/audit/auditLogParser';
import { StatusPill } from '@/components/noc/StatusPill';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import type { AuditLogItem } from '@/types/netops';

function formatFullDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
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
      toast.success('Payload JSON disalin ke clipboard.');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      toast.error('Gagal menyalin JSON.');
    }
  };

  const parsed = log ? parseAuditLogRow(log) : null;

  return (
    <Dialog
      open={Boolean(log)}
      onClose={onClose}
      title="Payload JSON Audit Log"
      className="max-w-2xl"
    >
      {log && parsed && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
            <div className="flex items-center gap-2">
              <StatusPill label={parsed.eventLabel} tone={parsed.eventTone} />
              {parsed.actionName && (
                <span className="rounded border border-white/10 bg-surface-muted px-2 py-0.5 font-mono text-xs text-zinc-200">
                  {parsed.actionName}
                </span>
              )}
            </div>
            <span className="font-mono tabular-nums">
              {formatFullDateTime(log.createdAt)}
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
              {copied ? 'Tersalin' : 'Copy JSON'}
            </Button>

            <Button variant="secondary" size="sm" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
