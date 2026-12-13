import { AlertCircle, Plus, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreateCustomerDialog } from '@/components/customers/CreateCustomerDialog';
import { CustomerDetailDrawer } from '@/components/customers/CustomerDetailDrawer';
import { CustomersTable } from '@/components/customers/CustomersTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { useI18n } from '@/contexts/I18nContext';
import { useCustomersData } from '@/hooks/useCustomersData';
import { cn } from '@/lib/utils';
import {
  SCENARIO_LABEL_KEYS,
  SCENARIO_OPTIONS,
  type CustomerItem,
  type ScenarioTag,
} from '@/types/netops';

export function CustomersPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const tableTitleId = useId();
  const [searchTerm, setSearchTerm] = useState('');
  const [scenarioFilter, setScenarioFilter] = useState<ScenarioTag | ''>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const {
    isLiveMode,
    customers,
    packages,
    isLoading,
    isError,
    isSyncing,
    isCreating,
    simulatingCustomerId,
    executingAction,
    refetch,
    triggerSync,
    applyScenario,
    createCustomer,
    executeCustomerAction,
  } = useCustomersData({
    search: searchTerm,
    scenario: scenarioFilter,
  });

  const selectedCustomer =
    customers.find((item) => item.id === selectedCustomerId) ?? null;

  const handleAnalyzeCustomer = (customer: CustomerItem) => {
    const prompt = t('customers.analyzePrompt', {
      name: customer.fullName,
      pppoe: customer.pppoeUsername,
    });
    navigate(
      `/copilot?customerId=${encodeURIComponent(customer.id)}&autoPrompt=${encodeURIComponent(prompt)}`
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        titleId={tableTitleId}
        title={isLiveMode ? t('customers.titleLive') : t('customers.titleSim')}
        actions={
          <>
            {isLiveMode && (
              <Button
                size="sm"
                variant="outline"
                onClick={triggerSync}
                disabled={isSyncing}
              >
                <RefreshCw
                  className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')}
                  aria-hidden="true"
                />
                {isSyncing ? t('customers.action.syncing') : t('customers.action.sync')}
              </Button>
            )}
            <Button size="sm" variant="primary" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t('customers.action.add')}
            </Button>
          </>
        }
      />

      <search className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="customer-search" className="sr-only">
            {t('customers.searchLabel')}
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <Input
            id="customer-search"
            name="search"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t('customers.searchPlaceholder')}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-9 bg-surface-muted/85 pl-9 text-sm"
          />
        </div>

        <div className="flex w-full items-center gap-2 sm:w-56">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
          <label htmlFor="scenario-filter" className="sr-only">
            {t('customers.filterLabel')}
          </label>
          <Select
            id="scenario-filter"
            name="scenario"
            value={scenarioFilter}
            onChange={(e) => setScenarioFilter(e.target.value as ScenarioTag | '')}
            className="h-9 bg-surface-muted/85 text-sm"
          >
            <option value="">
              {isLiveMode ? t('customers.filterAllStatus') : t('customers.filterAllScenario')}
            </option>
            {SCENARIO_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(SCENARIO_LABEL_KEYS[opt.value])}
              </option>
            ))}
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
            <span>{t('customers.loadError')}</span>
          </div>
          <Button size="sm" variant="outline" onClick={refetch}>
            {t('common.retry')}
          </Button>
        </div>
      )}

      <CustomersTable
        titleId={tableTitleId}
        customers={customers}
        isLoading={isLoading}
        isLiveMode={isLiveMode}
        selectedCustomerId={selectedCustomerId}
        simulatingCustomerId={simulatingCustomerId}
        onSelectCustomer={(customer) => setSelectedCustomerId(customer.id)}
        onScenarioChange={applyScenario}
        onAnalyzeCustomer={handleAnalyzeCustomer}
      />

      <CustomerDetailDrawer
        customer={selectedCustomer}
        onClose={() => setSelectedCustomerId(null)}
        onAnalyzeCustomer={handleAnalyzeCustomer}
        onExecuteAction={executeCustomerAction}
        executingAction={executingAction}
      />

      <CreateCustomerDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        packages={packages}
        isSubmitting={isCreating}
        onSubmit={createCustomer}
      />
    </div>
  );
}
