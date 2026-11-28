import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Eye, Plus, Ticket as TicketIcon, UserCheck } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { netopsApi } from '@/lib/api';
import type {
  CreateTicketPayload,
  TicketPriority,
  TicketStatus,
} from '@/types/netops';

const PRIORITY_BADGES: Record<TicketPriority, { label: string; variant: BadgeVariant }> = {
  low: { label: 'Low', variant: 'slate' },
  medium: { label: 'Medium', variant: 'sky' },
  high: { label: 'High', variant: 'amber' },
  critical: { label: 'Critical', variant: 'rose' },
};

const INITIAL_TICKET_FORM: CreateTicketPayload = {
  customerId: '',
  title: '',
  description: '',
  priority: 'medium',
};

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function TicketsPage() {
  const queryClient = useQueryClient();
  const tableTitleId = useId();
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | ''>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [formState, setFormState] = useState<CreateTicketPayload>(INITIAL_TICKET_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof CreateTicketPayload, string>>>(
    {}
  );

  const ticketsQuery = useQuery({
    queryKey: ['tickets', { status: statusFilter, priority: priorityFilter }],
    queryFn: () =>
      netopsApi.getTickets({
        status: statusFilter,
        priority: priorityFilter,
      }),
    refetchInterval: 20_000,
  });

  const customersQuery = useQuery({
    queryKey: ['customers', { search: '', scenario: '', billingStatus: '' }],
    queryFn: () => netopsApi.getCustomers(),
  });

  const invalidateTickets = () => {
    void queryClient.invalidateQueries({ queryKey: ['tickets'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const createTicketMutation = useMutation({
    mutationFn: (payload: CreateTicketPayload) => netopsApi.createTicket(payload),
    onSuccess: () => {
      toast.success('Tiket gangguan baru berhasil dibuat.');
      setModalOpen(false);
      setFormState(INITIAL_TICKET_FORM);
      setFormErrors({});
      invalidateTickets();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal membuat tiket.');
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TicketStatus }) =>
      netopsApi.updateTicket(id, { status }),
    onSuccess: (updated) => {
      toast.success(`Status tiket diperbarui menjadi "${updated.status}".`);
      invalidateTickets();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui status tiket.');
    },
  });

  const handleOpenCreateModal = () => {
    const firstCustomerId = customersQuery.data?.[0]?.id ?? '';
    setFormState({ ...INITIAL_TICKET_FORM, customerId: firstCustomerId });
    setFormErrors({});
    setModalOpen(true);
  };

  const validateField = (field: keyof CreateTicketPayload, value: string): string => {
    if (field === 'customerId' && !value) return 'Pilih pelanggan terkait.';
    if (field === 'title' && value.trim().length < 3) return 'Judul tiket minimal 3 karakter.';
    if (field === 'description' && value.trim().length < 5)
      return 'Deskripsi minimal 5 karakter.';
    return '';
  };

  const handleSubmitTicket = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fields: Array<keyof CreateTicketPayload> = ['customerId', 'title', 'description'];
    const errors: Partial<Record<keyof CreateTicketPayload, string>> = {};
    for (const f of fields) {
      const msg = validateField(f, formState[f]);
      if (msg) errors[f] = msg;
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      const firstErr = fields.find((f) => errors[f]);
      if (firstErr) {
        document.getElementById(`ticket-${firstErr}`)?.focus();
      }
      return;
    }

    createTicketMutation.mutate(formState);
  };

  const tickets = ticketsQuery.data ?? [];
  const customers = customersQuery.data ?? [];
  const selectedTicket = selectedTicketId
    ? (tickets.find((t) => t.id === selectedTicketId) ?? null)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <TicketIcon className="h-5 w-5 text-sky-400" aria-hidden="true" />
          <h1 id={tableTitleId} className="text-xl font-bold tracking-tight text-slate-100">
            Tiket Gangguan Lapangan
          </h1>
        </div>

        <Button variant="primary" onClick={handleOpenCreateModal} className="whitespace-nowrap">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Buat Tiket
        </Button>
      </div>

      {/* Filter Status & Prioritas */}
      <search className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="w-full sm:w-52">
          <label htmlFor="ticket-status-filter" className="sr-only">
            Filter status tiket
          </label>
          <Select
            id="ticket-status-filter"
            name="status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TicketStatus | '')}
            className="bg-slate-900"
          >
            <option value="">Semua Status</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </Select>
        </div>

        <div className="w-full sm:w-52">
          <label htmlFor="ticket-priority-filter" className="sr-only">
            Filter prioritas tiket
          </label>
          <Select
            id="ticket-priority-filter"
            name="priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TicketPriority | '')}
            className="bg-slate-900"
          >
            <option value="">Semua Prioritas</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </Select>
        </div>
      </search>

      {/* Tabel Tiket */}
      <Card className="overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={tableTitleId}
          className="netops-table-region max-h-[68vh]"
        >
          <table className="w-full border-separate border-spacing-0 text-left text-sm">
            <thead className="sticky top-0 z-20 bg-slate-900 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-30 border-b border-slate-800 bg-slate-900 px-4 py-3.5"
                >
                  Tiket Gangguan
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5 whitespace-nowrap">
                  Pelanggan & SN ONT
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5 whitespace-nowrap">
                  Prioritas
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5 whitespace-nowrap">
                  Sumber
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5 whitespace-nowrap">
                  Status
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5 whitespace-nowrap">
                  Dibuat
                </th>
                <th
                  scope="col"
                  className="border-b border-slate-800 bg-slate-900 px-4 py-3.5 text-right whitespace-nowrap"
                >
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {ticketsQuery.isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-10 w-60" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-10 w-40" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-6 w-20" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-6 w-24" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-9 w-36" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-5 w-32" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-8 w-20 ml-auto" />
                    </td>
                  </tr>
                ))
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-400">
                    Tidak ada tiket gangguan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                tickets.map((ticket) => {
                  const priorityMeta = PRIORITY_BADGES[ticket.priority];
                  const isUpdating =
                    updateStatusMutation.isPending &&
                    updateStatusMutation.variables?.id === ticket.id;

                  return (
                    <tr
                      key={ticket.id}
                      className="group transition-colors hover:bg-slate-800/35"
                    >
                      <th
                        scope="row"
                        className="sticky left-0 z-10 max-w-sm border-b border-slate-800/80 bg-slate-900 px-4 py-3.5 font-normal"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedTicketId(ticket.id)}
                          className="text-left font-semibold text-slate-100 hover:text-sky-400 transition-colors focus-visible:outline-2 focus-visible:outline-sky-500 rounded"
                        >
                          {ticket.title}
                        </button>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                          {ticket.description}
                        </p>
                      </th>

                      <td className="border-b border-slate-800/80 px-4 py-3.5">
                        <div className="font-medium text-slate-100 whitespace-nowrap">
                          {ticket.customer.fullName}
                        </div>
                        <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-400 whitespace-nowrap">
                          {ticket.customer.ontSn}
                        </div>
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5 whitespace-nowrap">
                        <Badge variant={priorityMeta.variant}>{priorityMeta.label}</Badge>
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5 whitespace-nowrap">
                        {ticket.createdBy === 'ai' ? (
                          <Badge variant="sky">
                            <Bot className="h-3 w-3" aria-hidden="true" />
                            AI Copilot
                          </Badge>
                        ) : (
                          <Badge variant="slate">
                            <UserCheck className="h-3 w-3" aria-hidden="true" />
                            Admin
                          </Badge>
                        )}
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5 min-w-[155px]">
                        <Select
                          aria-label={`Ubah status tiket ${ticket.title}`}
                          value={ticket.status}
                          disabled={isUpdating}
                          onChange={(e) =>
                            updateStatusMutation.mutate({
                              id: ticket.id,
                              status: e.target.value as TicketStatus,
                            })
                          }
                          className="h-9 text-xs"
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                        </Select>
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5 font-mono text-xs tabular-nums text-slate-400 whitespace-nowrap">
                        {formatDateTime(ticket.createdAt)}
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5 text-right whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedTicketId(ticket.id)}
                          className="whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Detail
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal Detail Tiket */}
      <Dialog
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicketId(null)}
        title="Detail Tiket Gangguan"
        className="max-w-2xl"
      >
        {selectedTicket && (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={PRIORITY_BADGES[selectedTicket.priority].variant}>
                  Prioritas: {PRIORITY_BADGES[selectedTicket.priority].label}
                </Badge>
                {selectedTicket.createdBy === 'ai' ? (
                  <Badge variant="sky">
                    <Bot className="h-3 w-3" aria-hidden="true" />
                    AI Copilot
                  </Badge>
                ) : (
                  <Badge variant="slate">
                    <UserCheck className="h-3 w-3" aria-hidden="true" />
                    Admin
                  </Badge>
                )}
              </div>

              <h2 className="text-base font-bold text-slate-100">{selectedTicket.title}</h2>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/90 p-4">
              <div className="mb-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
                Deskripsi Lengkap
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {selectedTicket.description}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-800 bg-slate-950/70 p-4 sm:grid-cols-2">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Pelanggan
                </div>
                <div className="mt-1 font-semibold text-slate-100">
                  {selectedTicket.customer.fullName}
                </div>
                <div className="mt-1 font-mono text-xs text-slate-300">
                  {selectedTicket.customer.pppoeUsername}
                </div>
                <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-400">
                  SN ONT: {selectedTicket.customer.ontSn}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="detail-ticket-status"
                    className="mb-1 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    Status Tiket
                  </label>
                  <Select
                    id="detail-ticket-status"
                    value={selectedTicket.status}
                    disabled={
                      updateStatusMutation.isPending &&
                      updateStatusMutation.variables?.id === selectedTicket.id
                    }
                    onChange={(e) =>
                      updateStatusMutation.mutate({
                        id: selectedTicket.id,
                        status: e.target.value as TicketStatus,
                      })
                    }
                    className="h-9 text-xs"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </Select>
                </div>

                <div className="space-y-1 text-xs text-slate-400">
                  <div className="flex justify-between gap-2">
                    <span>Dibuat:</span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {formatDateTime(selectedTicket.createdAt)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Diperbarui:</span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {formatDateTime(selectedTicket.updatedAt)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-800 pt-3">
              <Button variant="secondary" size="sm" onClick={() => setSelectedTicketId(null)}>
                Tutup
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Modal Buat Tiket */}
      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} title="Buat Tiket Gangguan Baru">
        <form onSubmit={handleSubmitTicket} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="ticket-customerId"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Pelanggan <span className="text-rose-400">*</span>
            </label>
            <Select
              id="ticket-customerId"
              name="customerId"
              required
              autoFocus
              value={formState.customerId}
              onChange={(e) => {
                setFormState((s) => ({ ...s, customerId: e.target.value }));
                setFormErrors((prev) => ({ ...prev, customerId: undefined }));
              }}
              aria-invalid={Boolean(formErrors.customerId)}
            >
              <option value="">Pilih Pelanggan</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} — {c.ontSn}
                </option>
              ))}
            </Select>
            {formErrors.customerId && (
              <p role="alert" className="mt-1 text-xs text-rose-400">
                {formErrors.customerId}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="ticket-title" className="mb-1 block text-xs font-medium text-slate-300">
              Judul Tiket <span className="text-rose-400">*</span>
            </label>
            <Input
              id="ticket-title"
              name="title"
              required
              value={formState.title}
              onChange={(e) => {
                const value = e.target.value;
                setFormState((s) => ({ ...s, title: value }));
                if (formErrors.title) {
                  setFormErrors((prev) => ({
                    ...prev,
                    title: validateField('title', value) || undefined,
                  }));
                }
              }}
              onBlur={(e) => {
                const msg = validateField('title', e.target.value);
                if (msg) setFormErrors((prev) => ({ ...prev, title: msg }));
              }}
              aria-invalid={Boolean(formErrors.title)}
              placeholder="Contoh: Penarikan Ulang Dropcore ODP-02"
            />
            {formErrors.title && (
              <p role="alert" className="mt-1 text-xs text-rose-400">
                {formErrors.title}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="ticket-priority"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Prioritas
            </label>
            <Select
              id="ticket-priority"
              name="priority"
              value={formState.priority}
              onChange={(e) =>
                setFormState((s) => ({ ...s, priority: e.target.value as TicketPriority }))
              }
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </Select>
          </div>

          <div>
            <label
              htmlFor="ticket-description"
              className="mb-1 block text-xs font-medium text-slate-300"
            >
              Deskripsi Masalah <span className="text-rose-400">*</span>
            </label>
            <Textarea
              id="ticket-description"
              name="description"
              required
              value={formState.description}
              onChange={(e) => {
                const value = e.target.value;
                setFormState((s) => ({ ...s, description: value }));
                if (formErrors.description) {
                  setFormErrors((prev) => ({
                    ...prev,
                    description: validateField('description', value) || undefined,
                  }));
                }
              }}
              onBlur={(e) => {
                const msg = validateField('description', e.target.value);
                if (msg) setFormErrors((prev) => ({ ...prev, description: msg }));
              }}
              aria-invalid={Boolean(formErrors.description)}
              placeholder="Jelaskan hasil pengecekan awal dan instruksi untuk teknisi lapangan..."
            />
            {formErrors.description && (
              <p role="alert" className="mt-1 text-xs text-rose-400">
                {formErrors.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={createTicketMutation.isPending}>
              {createTicketMutation.isPending ? 'Membuat...' : 'Simpan Tiket'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
