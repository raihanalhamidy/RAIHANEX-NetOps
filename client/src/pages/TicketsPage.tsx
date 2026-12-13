import { AlertCircle, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { CreateTicketDialog } from '@/components/tickets/CreateTicketDialog';
import { TicketDetailDialog } from '@/components/tickets/TicketDetailDialog';
import { TicketsTable } from '@/components/tickets/TicketsTable';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { useTicketsData } from '@/hooks/useTicketsData';
import type { TicketPriority, TicketStatus } from '@/types/netops';

export function TicketsPage() {
  const tableTitleId = useId();
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | ''>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const {
    tickets,
    customers,
    isLoading,
    isError,
    isCreating,
    updatingTicketId,
    refetch,
    createTicket,
    updateStatus,
  } = useTicketsData({
    status: statusFilter,
    priority: priorityFilter,
  });

  const selectedTicket = selectedTicketId
    ? (tickets.find((t) => t.id === selectedTicketId) ?? null)
    : null;

  return (
    <div className="space-y-4">
      <PageHeader
        titleId={tableTitleId}
        title="Tiket Gangguan"
        actions={
          <Button size="sm" variant="primary" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tiket
          </Button>
        }
      />

      <search className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="w-full sm:w-48">
          <label htmlFor="ticket-status-filter" className="sr-only">
            Filter status tiket
          </label>
          <Select
            id="ticket-status-filter"
            name="status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TicketStatus | '')}
            className="h-9 bg-surface-muted/85 text-sm"
          >
            <option value="">Semua Status</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </Select>
        </div>

        <div className="w-full sm:w-48">
          <label htmlFor="ticket-priority-filter" className="sr-only">
            Filter prioritas tiket
          </label>
          <Select
            id="ticket-priority-filter"
            name="priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TicketPriority | '')}
            className="h-9 bg-surface-muted/85 text-sm"
          >
            <option value="">Semua Prioritas</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </Select>
        </div>
      </search>

      {isError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-500/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>Gagal memuat daftar tiket gangguan.</span>
          </div>
          <Button size="sm" variant="outline" onClick={refetch}>
            Coba Lagi
          </Button>
        </div>
      )}

      <TicketsTable
        titleId={tableTitleId}
        tickets={tickets}
        isLoading={isLoading}
        updatingTicketId={updatingTicketId}
        onSelectTicket={setSelectedTicketId}
        onStatusChange={updateStatus}
      />

      <TicketDetailDialog
        ticket={selectedTicket}
        onClose={() => setSelectedTicketId(null)}
        isUpdating={Boolean(selectedTicket && updatingTicketId === selectedTicket.id)}
        onStatusChange={updateStatus}
      />

      <CreateTicketDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        customers={customers}
        isSubmitting={isCreating}
        onSubmit={createTicket}
      />
    </div>
  );
}
