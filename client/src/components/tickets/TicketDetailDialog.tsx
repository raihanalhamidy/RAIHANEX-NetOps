import { Bot, User } from 'lucide-react';
import { StatusPill } from '@/components/noc/StatusPill';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Select';
import type { TicketItem, TicketStatus } from '@/types/netops';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface TicketDetailDialogProps {
  ticket: TicketItem | null;
  onClose: () => void;
  isUpdating: boolean;
  onStatusChange: (ticketId: string, status: TicketStatus) => void;
}

export function TicketDetailDialog({
  ticket,
  onClose,
  isUpdating,
  onStatusChange,
}: TicketDetailDialogProps) {
  return (
    <Dialog
      open={Boolean(ticket)}
      onClose={onClose}
      title="Detail Tiket Gangguan"
      className="max-w-2xl"
    >
      {ticket && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs tabular-nums text-zinc-400">
                #{ticket.id.slice(0, 8)}
              </span>
              <StatusPill ticketPriority={ticket.priority} />
              {ticket.createdBy === 'ai' ? (
                <Badge variant="crimson" className="px-2 py-0 text-[11px]">
                  <Bot className="h-3 w-3" aria-hidden="true" />
                  AI Copilot
                </Badge>
              ) : (
                <Badge variant="slate" className="px-2 py-0 text-[11px]">
                  <User className="h-3 w-3" aria-hidden="true" />
                  Manual
                </Badge>
              )}
            </div>

            <h2 className="text-base font-bold text-zinc-100">{ticket.title}</h2>
          </div>

          <div className="rounded-lg border border-white/[0.07] bg-surface-muted/80 p-3.5">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Deskripsi
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-200">
              {ticket.description}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-white/[0.07] bg-surface-muted/80 p-3.5 sm:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Pelanggan
              </div>
              <div className="mt-1 font-semibold text-zinc-100">{ticket.customer.fullName}</div>
              <div className="mt-1 font-mono text-xs text-zinc-300">
                {ticket.customer.pppoeUsername}
              </div>
              <div className="mt-0.5 font-mono text-xs tabular-nums text-zinc-400">
                {ticket.customer.ontSn}
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <label
                  htmlFor="detail-ticket-status"
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                >
                  Status Tiket
                </label>
                <Select
                  id="detail-ticket-status"
                  value={ticket.status}
                  disabled={isUpdating}
                  onChange={(e) => onStatusChange(ticket.id, e.target.value as TicketStatus)}
                  className="h-8 text-xs"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </Select>
              </div>

              <div className="space-y-1 text-xs text-zinc-400">
                <div className="flex justify-between gap-2">
                  <span>Dibuat</span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {formatDateTime(ticket.createdAt)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Update</span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    {formatDateTime(ticket.updatedAt)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-white/[0.08] pt-3">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
