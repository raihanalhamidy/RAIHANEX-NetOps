import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { netopsApi } from '@/lib/api';
import type {
  CreateTicketPayload,
  TicketPriority,
  TicketStatus,
} from '@/types/netops';

export function useTicketsData(filters: {
  status: TicketStatus | '';
  priority: TicketPriority | '';
}) {
  const queryClient = useQueryClient();

  const ticketsQuery = useQuery({
    queryKey: ['tickets', { status: filters.status, priority: filters.priority }],
    queryFn: () =>
      netopsApi.getTickets({
        status: filters.status,
        priority: filters.priority,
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
      toast.success(`Status tiket diperbarui ke "${updated.status}".`);
      invalidateTickets();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui status tiket.');
    },
  });

  return {
    tickets: ticketsQuery.data ?? [],
    customers: customersQuery.data ?? [],
    isLoading: ticketsQuery.isLoading,
    isError: ticketsQuery.isError,
    isCreating: createTicketMutation.isPending,
    updatingTicketId: updateStatusMutation.isPending
      ? (updateStatusMutation.variables?.id ?? null)
      : null,
    refetch: () => void ticketsQuery.refetch(),
    createTicket: createTicketMutation.mutateAsync,
    updateStatus: (id: string, status: TicketStatus) =>
      updateStatusMutation.mutate({ id, status }),
  };
}
