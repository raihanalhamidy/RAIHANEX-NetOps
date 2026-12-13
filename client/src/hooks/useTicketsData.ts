import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useI18n } from '@/contexts/I18nContext';
import { netopsApi } from '@/lib/api';
import type { TranslationKey } from '@/locales/id';
import type {
  CreateTicketPayload,
  TicketPriority,
  TicketStatus,
} from '@/types/netops';

const TICKET_STATUS_KEYS: Record<TicketStatus, TranslationKey> = {
  open: 'tickets.status.open',
  in_progress: 'tickets.status.in_progress',
  resolved: 'tickets.status.resolved',
};

export function useTicketsData(filters: {
  status: TicketStatus | '';
  priority: TicketPriority | '';
}) {
  const queryClient = useQueryClient();
  const { t } = useI18n();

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
      toast.success(t('tickets.toast.createSuccess'));
      invalidateTickets();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('tickets.toast.createError'));
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TicketStatus }) =>
      netopsApi.updateTicket(id, { status }),
    onSuccess: (updated) => {
      toast.success(
        t('tickets.toast.updateStatusSuccess', {
          status: t(TICKET_STATUS_KEYS[updated.status]),
        })
      );
      invalidateTickets();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('tickets.toast.updateStatusError'));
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
