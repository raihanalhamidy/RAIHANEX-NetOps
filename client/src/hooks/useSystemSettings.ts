import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { netopsApi } from '@/lib/api';

const SYSTEM_STATUS_POLL_MS = 30_000;

export function useSystemSettings() {
  const queryClient = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ['system-status'],
    queryFn: netopsApi.getSystemStatus,
    refetchInterval: SYSTEM_STATUS_POLL_MS,
  });

  const invalidateSystemQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ['health'] });
    void queryClient.invalidateQueries({ queryKey: ['system-status'] });
    void queryClient.invalidateQueries({ queryKey: ['customers'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const modeMutation = useMutation({
    mutationFn: (mode: 'LIVE' | 'SIMULATION') => netopsApi.setSystemMode(mode),
    onSuccess: (res) => {
      if (res.networkMode === 'LIVE') {
        if (res.syncError) {
          toast.warning(`Mode diubah ke LIVE, namun sync awal gagal: ${res.syncError}`);
        } else if (res.syncSummary) {
          toast.success(
            `Mode LIVE aktif. ${res.syncSummary.totalCustomers} pelanggan tersinkronisasi (${res.syncSummary.importedCount} baru).`
          );
        } else {
          toast.success('Mode operasi diubah ke LIVE.');
        }
      } else {
        toast.success('Mode operasi dialihkan ke SIMULATION (Fallback).');
      }
      invalidateSystemQueries();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah mode operasi.');
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: netopsApi.testSystemConnection,
    onSuccess: (res) => {
      if (res.allConnected) {
        toast.success(
          `Koneksi berhasil — MikroTik (${res.mikrotik.latencyMs} ms) & GenieACS (${res.genieacs.latencyMs} ms).`
        );
      } else {
        toast.error('Sebagian perangkat tidak merespons. Periksa detail kartu status.');
      }
      void queryClient.invalidateQueries({ queryKey: ['system-status'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Uji koneksi gagal.');
    },
  });

  const syncMutation = useMutation({
    mutationFn: netopsApi.triggerLiveSync,
    onSuccess: (summary) => {
      toast.success(
        `Sync selesai: ${summary.totalCustomers} pelanggan (${summary.importedCount} baru, ${summary.updatedCount} diperbarui).`
      );
      invalidateSystemQueries();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Sinkronisasi LIVE gagal.');
    },
  });

  const status = statusQuery.data;
  const activeMode = status?.networkMode ?? 'SIMULATION';
  const mikrotik = testConnectionMutation.data?.mikrotik ?? status?.mikrotik;
  const genieacs = testConnectionMutation.data?.genieacs ?? status?.genieacs;

  return {
    status,
    activeMode,
    mikrotik,
    genieacs,
    isLoading: statusQuery.isLoading,
    isChangingMode: modeMutation.isPending,
    isTestingConnection: testConnectionMutation.isPending,
    isSyncing: syncMutation.isPending,
    setMode: (mode: 'LIVE' | 'SIMULATION') => {
      if (activeMode !== mode) {
        modeMutation.mutate(mode);
      }
    },
    testConnection: () => testConnectionMutation.mutate(),
    triggerSync: () => syncMutation.mutate(),
  };
}
