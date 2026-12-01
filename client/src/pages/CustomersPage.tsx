import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  BillingBadge,
  OpticalBadge,
  PppoeBadge,
  ScenarioBadge,
} from '@/components/netops/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { netopsApi } from '@/lib/api';
import { cn, formatCurrencyIdr, formatRxPower, formatUptime } from '@/lib/utils';
import {
  SCENARIO_OPTIONS,
  type BillingStatus,
  type CreateCustomerPayload,
  type ScenarioTag,
} from '@/types/netops';

const INITIAL_FORM: CreateCustomerPayload = {
  fullName: '',
  phone: '',
  address: '',
  packageId: '',
  pppoeUsername: '',
  ontSn: '',
  billingStatus: 'paid',
};

export function CustomersPage() {
  const queryClient = useQueryClient();
  const tableTitleId = useId();
  const [searchTerm, setSearchTerm] = useState('');
  const [scenarioFilter, setScenarioFilter] = useState<ScenarioTag | ''>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [formState, setFormState] = useState<CreateCustomerPayload>(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof CreateCustomerPayload, string>>>(
    {}
  );

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: netopsApi.getHealth,
    refetchInterval: 30_000,
  });

  const isLiveMode = healthQuery.data?.networkMode === 'LIVE';

  const customersQuery = useQuery({
    queryKey: ['customers', { search: searchTerm, scenario: scenarioFilter, billingStatus: '' }],
    queryFn: () =>
      netopsApi.getCustomers({
        search: searchTerm,
        scenario: scenarioFilter,
      }),
    refetchInterval: isLiveMode ? 15_000 : false,
  });

  const packagesQuery = useQuery({
    queryKey: ['packages'],
    queryFn: netopsApi.getPackages,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['customers'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['system-status'] });
  };

  const syncMutation = useMutation({
    mutationFn: netopsApi.triggerLiveSync,
    onSuccess: (summary) => {
      toast.success(
        `Sync selesai: ${summary.totalCustomers} pelanggan (${summary.importedCount} baru, ${summary.updatedCount} diperbarui).`
      );
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal sinkronisasi dari MikroTik & GenieACS.');
    },
  });

  const scenarioMutation = useMutation({
    mutationFn: ({ customerId, scenario }: { customerId: string; scenario: ScenarioTag }) =>
      netopsApi.applySimulatorScenario(customerId, scenario),
    onSuccess: (updated) => {
      toast.success(
        `Skenario ${updated.fullName} diubah ke "${updated.networkState.scenarioTag}".`
      );
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah skenario simulasi.');
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateCustomerPayload) => netopsApi.createCustomer(payload),
    onSuccess: (created) => {
      toast.success(`Pelanggan ${created.fullName} berhasil ditambahkan.`);
      setModalOpen(false);
      setFormState(INITIAL_FORM);
      setFormErrors({});
      invalidateAll();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal menambahkan pelanggan.');
    },
  });

  const validateField = (name: keyof CreateCustomerPayload, value: string): string => {
    if (name === 'fullName' && value.trim().length < 2) return 'Nama lengkap minimal 2 karakter.';
    if (name === 'phone' && value.trim().length < 6) return 'Nomor telepon minimal 6 digit.';
    if (name === 'address' && value.trim().length < 5) return 'Alamat minimal 5 karakter.';
    if (name === 'packageId' && !value) return 'Silakan pilih paket internet.';
    if (name === 'pppoeUsername' && value.trim().length < 3)
      return 'PPPoE username minimal 3 karakter.';
    if (name === 'ontSn' && value.trim().length < 6) return 'SN ONT minimal 6 karakter.';
    return '';
  };

  const handleOpenCreateModal = () => {
    const defaultPkgId = packagesQuery.data?.[0]?.id ?? '';
    setFormState({ ...INITIAL_FORM, packageId: defaultPkgId });
    setFormErrors({});
    setModalOpen(true);
  };

  const handleSubmitCreate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fields: Array<keyof CreateCustomerPayload> = [
      'fullName',
      'phone',
      'address',
      'packageId',
      'pppoeUsername',
      'ontSn',
    ];
    const nextErrors: Partial<Record<keyof CreateCustomerPayload, string>> = {};
    for (const field of fields) {
      const msg = validateField(field, formState[field]);
      if (msg) nextErrors[field] = msg;
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      const firstErrorField = fields.find((f) => nextErrors[f]);
      if (firstErrorField) {
        document.getElementById(`create-${firstErrorField}`)?.focus();
      }
      return;
    }

    createMutation.mutate(formState);
  };

  const customers = customersQuery.data ?? [];
  const packages = packagesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id={tableTitleId} className="text-xl font-bold tracking-tight text-slate-100">
            {isLiveMode ? 'Daftar Pelanggan FTTH' : 'Pelanggan & Simulasi FTTH'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLiveMode && (
            <Button
              variant="outline"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
            >
              <RefreshCw
                className={cn('h-4 w-4', syncMutation.isPending && 'animate-spin')}
                aria-hidden="true"
              />
              {syncMutation.isPending ? 'Menyinkronkan...' : 'Sync MikroTik & GenieACS'}
            </Button>
          )}

          <Button variant="primary" onClick={handleOpenCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Pelanggan
          </Button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <search className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="customer-search" className="sr-only">
            Cari pelanggan
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            id="customer-search"
            name="search"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama, username PPPoE, atau SN ONT..."
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="pl-9 bg-slate-900"
          />
        </div>

        <div className="w-full sm:w-64 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <label htmlFor="scenario-filter" className="sr-only">
            Filter skenario jaringan
          </label>
          <Select
            id="scenario-filter"
            name="scenario"
            value={scenarioFilter}
            onChange={(e) => setScenarioFilter(e.target.value as ScenarioTag | '')}
            className="bg-slate-900"
          >
            <option value="">{isLiveMode ? 'Semua Status' : 'Semua Skenario'}</option>
            {SCENARIO_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </search>

      {/* Tabel Pelanggan & Simulator */}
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
                  Pelanggan
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5">
                  PPPoE & SN ONT
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5">
                  {isLiveMode ? 'Billing & Status' : 'Billing'}
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5">
                  Optik & Redaman
                </th>
                <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5">
                  RAM ONT & Trafik
                </th>
                {!isLiveMode && (
                  <th scope="col" className="border-b border-slate-800 bg-slate-900 px-4 py-3.5">
                    Simulator Skenario
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {customersQuery.isLoading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-9 w-40" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-9 w-44" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-6 w-20" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-9 w-28" />
                    </td>
                    <td className="px-4 py-3.5">
                      <Skeleton className="h-9 w-32" />
                    </td>
                    {!isLiveMode && (
                      <td className="px-4 py-3.5">
                        <Skeleton className="h-9 w-44" />
                      </td>
                    )}
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td
                    colSpan={isLiveMode ? 5 : 6}
                    className="px-4 py-12 text-center text-sm text-slate-400"
                  >
                    Tidak ada data pelanggan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                customers.map((customer) => {
                  const ns = customer.networkState;
                  const rxPower = ns.rxPowerDbm !== null ? Number(ns.rxPowerDbm) : null;
                  const traffic = Number(ns.currentTrafficMbps);
                  const isSimulating =
                    scenarioMutation.isPending &&
                    scenarioMutation.variables?.customerId === customer.id;

                  return (
                    <tr
                      key={customer.id}
                      className="group transition-colors hover:bg-slate-800/35"
                    >
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-b border-slate-800/80 bg-slate-900 px-4 py-3.5 font-normal group-hover:bg-slate-900"
                      >
                        <div className="font-semibold text-slate-100 whitespace-nowrap">
                          {customer.fullName}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400 whitespace-nowrap">
                          {customer.package.name}
                        </div>
                      </th>

                      <td className="border-b border-slate-800/80 px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-200 whitespace-nowrap">
                            {customer.pppoeUsername}
                          </span>
                          <PppoeBadge status={ns.pppoeStatus} />
                        </div>
                        <div className="mt-1 flex items-center gap-2 font-mono text-xs tabular-nums text-slate-400">
                          <span>{customer.ontSn}</span>
                          <span>•</span>
                          <span>Up: {formatUptime(ns.uptimeSeconds)}</span>
                        </div>
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1.5">
                          <BillingBadge status={customer.billingStatus} />
                          {isLiveMode && <ScenarioBadge scenario={ns.scenarioTag} />}
                        </div>
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <OpticalBadge status={ns.opticalStatus} />
                          <span
                            className={`font-mono text-xs tabular-nums ${
                              rxPower !== null && rxPower <= -27
                                ? 'text-rose-400 font-semibold'
                                : rxPower === null
                                  ? 'text-amber-400'
                                  : 'text-slate-300'
                            }`}
                          >
                            {formatRxPower(rxPower)}
                          </span>
                        </div>
                      </td>

                      <td className="border-b border-slate-800/80 px-4 py-3.5">
                        <div className="font-mono text-xs tabular-nums text-slate-200 whitespace-nowrap">
                          RAM:{' '}
                          <span
                            className={
                              ns.ontRamUsagePct >= 90 ? 'text-amber-400 font-semibold' : ''
                            }
                          >
                            {ns.ontRamUsagePct}%
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-xs tabular-nums text-slate-400 whitespace-nowrap">
                          {traffic.toFixed(2)} / {customer.package.speedMbps} Mbps
                        </div>
                      </td>

                      {!isLiveMode && (
                        <td className="border-b border-slate-800/80 px-4 py-3.5 min-w-[215px]">
                          <div className="flex items-center gap-2">
                            <Select
                              aria-label={`Skenario simulasi untuk ${customer.fullName}`}
                              value={ns.scenarioTag}
                              disabled={isSimulating}
                              onChange={(e) =>
                                scenarioMutation.mutate({
                                  customerId: customer.id,
                                  scenario: e.target.value as ScenarioTag,
                                })
                              }
                              className="h-9 text-xs"
                            >
                              {SCENARIO_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </Select>
                            <ScenarioBadge scenario={ns.scenarioTag} />
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal Tambah Pelanggan */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Pelanggan FTTH"
      >
        <form onSubmit={handleSubmitCreate} noValidate className="space-y-4">
          <div>
            <label htmlFor="create-fullName" className="mb-1 block text-xs font-medium text-slate-300">
              Nama Lengkap <span className="text-rose-400">*</span>
            </label>
            <Input
              id="create-fullName"
              name="fullName"
              required
              autoFocus
              value={formState.fullName}
              onChange={(e) => {
                const value = e.target.value;
                setFormState((s) => ({ ...s, fullName: value }));
                if (formErrors.fullName) {
                  setFormErrors((prev) => ({
                    ...prev,
                    fullName: validateField('fullName', value) || undefined,
                  }));
                }
              }}
              onBlur={(e) => {
                const msg = validateField('fullName', e.target.value);
                if (msg) setFormErrors((prev) => ({ ...prev, fullName: msg }));
              }}
              aria-invalid={Boolean(formErrors.fullName)}
              placeholder="Contoh: Andi Pratama"
            />
            {formErrors.fullName && (
              <p role="alert" className="mt-1 text-xs text-rose-400">
                {formErrors.fullName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="create-phone" className="mb-1 block text-xs font-medium text-slate-300">
                No. Telepon <span className="text-rose-400">*</span>
              </label>
              <Input
                id="create-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                value={formState.phone}
                onChange={(e) => {
                  const value = e.target.value;
                  setFormState((s) => ({ ...s, phone: value }));
                  if (formErrors.phone) {
                    setFormErrors((prev) => ({
                      ...prev,
                      phone: validateField('phone', value) || undefined,
                    }));
                  }
                }}
                onBlur={(e) => {
                  const msg = validateField('phone', e.target.value);
                  if (msg) setFormErrors((prev) => ({ ...prev, phone: msg }));
                }}
                aria-invalid={Boolean(formErrors.phone)}
                placeholder="081234567890"
              />
              {formErrors.phone && (
                <p role="alert" className="mt-1 text-xs text-rose-400">
                  {formErrors.phone}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="create-packageId" className="mb-1 block text-xs font-medium text-slate-300">
                Paket Internet <span className="text-rose-400">*</span>
              </label>
              <Select
                id="create-packageId"
                name="packageId"
                required
                value={formState.packageId}
                onChange={(e) => {
                  const value = e.target.value;
                  setFormState((s) => ({ ...s, packageId: value }));
                  setFormErrors((prev) => ({ ...prev, packageId: undefined }));
                }}
                aria-invalid={Boolean(formErrors.packageId)}
              >
                <option value="">Pilih Paket</option>
                {packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name} ({formatCurrencyIdr(pkg.price)})
                  </option>
                ))}
              </Select>
              {formErrors.packageId && (
                <p role="alert" className="mt-1 text-xs text-rose-400">
                  {formErrors.packageId}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="create-pppoeUsername"
                className="mb-1 block text-xs font-medium text-slate-300"
              >
                Username PPPoE <span className="text-rose-400">*</span>
              </label>
              <Input
                id="create-pppoeUsername"
                name="pppoeUsername"
                required
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={formState.pppoeUsername}
                onChange={(e) => {
                  const value = e.target.value;
                  setFormState((s) => ({ ...s, pppoeUsername: value }));
                  if (formErrors.pppoeUsername) {
                    setFormErrors((prev) => ({
                      ...prev,
                      pppoeUsername: validateField('pppoeUsername', value) || undefined,
                    }));
                  }
                }}
                onBlur={(e) => {
                  const msg = validateField('pppoeUsername', e.target.value);
                  if (msg) setFormErrors((prev) => ({ ...prev, pppoeUsername: msg }));
                }}
                aria-invalid={Boolean(formErrors.pppoeUsername)}
                placeholder="andi.pratama@raihanex.net"
                className="font-mono"
              />
              {formErrors.pppoeUsername && (
                <p role="alert" className="mt-1 text-xs text-rose-400">
                  {formErrors.pppoeUsername}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="create-ontSn" className="mb-1 block text-xs font-medium text-slate-300">
                SN ONT <span className="text-rose-400">*</span>
              </label>
              <Input
                id="create-ontSn"
                name="ontSn"
                required
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={formState.ontSn}
                onChange={(e) => {
                  const value = e.target.value.toUpperCase();
                  setFormState((s) => ({ ...s, ontSn: value }));
                  if (formErrors.ontSn) {
                    setFormErrors((prev) => ({
                      ...prev,
                      ontSn: validateField('ontSn', value) || undefined,
                    }));
                  }
                }}
                onBlur={(e) => {
                  const msg = validateField('ontSn', e.target.value);
                  if (msg) setFormErrors((prev) => ({ ...prev, ontSn: msg }));
                }}
                aria-invalid={Boolean(formErrors.ontSn)}
                placeholder="HWTC8A4F1099"
                className="font-mono uppercase"
              />
              {formErrors.ontSn && (
                <p role="alert" className="mt-1 text-xs text-rose-400">
                  {formErrors.ontSn}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="create-address" className="mb-1 block text-xs font-medium text-slate-300">
              Alamat Pemasangan <span className="text-rose-400">*</span>
            </label>
            <Textarea
              id="create-address"
              name="address"
              autoComplete="street-address"
              required
              value={formState.address}
              onChange={(e) => {
                const value = e.target.value;
                setFormState((s) => ({ ...s, address: value }));
                if (formErrors.address) {
                  setFormErrors((prev) => ({
                    ...prev,
                    address: validateField('address', value) || undefined,
                  }));
                }
              }}
              onBlur={(e) => {
                const msg = validateField('address', e.target.value);
                if (msg) setFormErrors((prev) => ({ ...prev, address: msg }));
              }}
              aria-invalid={Boolean(formErrors.address)}
              placeholder="Jl. Mawar No. 10, Jakarta"
            />
            {formErrors.address && (
              <p role="alert" className="mt-1 text-xs text-rose-400">
                {formErrors.address}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="create-billingStatus" className="mb-1 block text-xs font-medium text-slate-300">
              Status Billing Awal
            </label>
            <Select
              id="create-billingStatus"
              name="billingStatus"
              value={formState.billingStatus}
              onChange={(e) =>
                setFormState((s) => ({ ...s, billingStatus: e.target.value as BillingStatus }))
              }
            >
              <option value="paid">Lunas (Paid)</option>
              <option value="unpaid">Belum Bayar (Unpaid)</option>
              <option value="isolated">Terisolir (Isolated)</option>
            </Select>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Menyimpan...' : 'Simpan Pelanggan'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
