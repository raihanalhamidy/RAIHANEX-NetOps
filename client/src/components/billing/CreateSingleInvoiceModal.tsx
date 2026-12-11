import { useQuery } from '@tanstack/react-query';
import { AlertCircle, FilePlus2, Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  buildSingleInvoicePayload,
  computeDefaultDueDate,
  getBillingPeriodOptions,
  getCurrentBillingPeriod,
  resolveDefaultInvoiceAmount,
} from '@/config/billing';
import { useI18n } from '@/contexts/I18nContext';
import { useBillingPackages, useCreateSingleInvoice } from '@/hooks/useBilling';
import { netopsApi } from '@/lib/api';
import type { CustomerDetailItem, CustomerItem } from '@/types/netops';

interface CreateSingleInvoiceModalProps {
  open: boolean;
  onClose: () => void;
  lockedCustomer?: CustomerItem | CustomerDetailItem;
  defaultPeriod?: string;
}

export function CreateSingleInvoiceModal({
  open,
  onClose,
  lockedCustomer,
  defaultPeriod,
}: CreateSingleInvoiceModalProps) {
  const { t, formatCurrency } = useI18n();
  const createSingleInvoice = useCreateSingleInvoice();
  const packagesQuery = useBillingPackages();

  const customersQuery = useQuery({
    queryKey: ['customers', { search: '', scenario: '', billingStatus: '' }],
    queryFn: () => netopsApi.getCustomers(),
    enabled: open && !lockedCustomer,
  });

  const initialPeriod = defaultPeriod || getCurrentBillingPeriod();
  const periodOptions = useMemo(() => {
    const base = getBillingPeriodOptions();
    return initialPeriod && !base.includes(initialPeriod) ? [initialPeriod, ...base] : base;
  }, [initialPeriod]);

  const [customerId, setCustomerId] = useState('');
  const [billingPeriod, setBillingPeriod] = useState(initialPeriod);
  const [amountInput, setAmountInput] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setCustomerId(lockedCustomer?.id ?? '');
    setBillingPeriod(defaultPeriod || getCurrentBillingPeriod());
    setAmountInput('');
    setDueDate('');
    setNote('');
    setValidationError(null);
    setSubmitError(null);
  }, [open, lockedCustomer?.id, defaultPeriod]);

  const customersList = customersQuery.data ?? [];
  const selectedCustomer = useMemo(
    () => lockedCustomer ?? customersList.find((c) => c.id === customerId),
    [lockedCustomer, customersList, customerId]
  );

  const defaultAmount = useMemo(
    () => (selectedCustomer ? resolveDefaultInvoiceAmount(selectedCustomer, packagesQuery.data) : null),
    [selectedCustomer, packagesQuery.data]
  );

  const defaultDueDate = useMemo(
    () => (selectedCustomer ? computeDefaultDueDate(billingPeriod, selectedCustomer.billingDueDay) : ''),
    [selectedCustomer, billingPeriod]
  );

  const isPending = createSingleInvoice.isPending;
  const errorText = validationError ?? submitError;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isPending) return;

    const { payload, errorKey } = buildSingleInvoicePayload({
      customerId: lockedCustomer?.id ?? customerId,
      billingPeriod,
      amountInput,
      dueDate,
      note,
    });
    if (!payload) return setValidationError(t(errorKey ?? 'billing.toast.createSingleError'));

    setValidationError(null);
    setSubmitError(null);
    try {
      await createSingleInvoice.mutateAsync(payload);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t('billing.toast.createSingleError'));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} disableDismiss={isPending} title={t('billing.single.title')}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <div className="space-y-1.5">
          <label htmlFor="single-invoice-customer" className="block text-xs font-medium text-slate-300">
            {t('billing.single.customer')}
          </label>
          {lockedCustomer ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
              <span className="truncate text-sm font-semibold text-slate-100">{lockedCustomer.fullName}</span>
              <span className="shrink-0 font-mono text-xs text-slate-400">{lockedCustomer.package.name}</span>
            </div>
          ) : (
            <Select
              id="single-invoice-customer"
              value={customerId}
              disabled={customersQuery.isLoading || isPending}
              onChange={(e) => { setCustomerId(e.target.value); setValidationError(null); setSubmitError(null); }}
              className="h-9 text-sm"
            >
              <option value="">
                {customersQuery.isLoading ? t('billing.single.loadingCustomers') : t('billing.single.customerPlaceholder')}
              </option>
              {customersList.map((c) => (
                <option key={c.id} value={c.id}>{c.fullName} — {c.package.name}</option>
              ))}
            </Select>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="single-invoice-period" className="block text-xs font-medium text-slate-300">
              {t('billing.single.period')}
            </label>
            <Select
              id="single-invoice-period"
              value={billingPeriod}
              disabled={isPending}
              onChange={(e) => {
                setBillingPeriod(e.target.value);
                setSubmitError(null);
              }}
              className="h-9 font-mono text-sm tabular-nums"
            >
              {periodOptions.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="single-invoice-amount" className="block text-xs font-medium text-slate-300">
              {t('billing.single.amount')}
            </label>
            <Input
              id="single-invoice-amount"
              type="number"
              min={0}
              step={1}
              value={amountInput}
              disabled={isPending}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setValidationError(null);
                setSubmitError(null);
              }}
              placeholder={
                defaultAmount !== null
                  ? t('billing.single.amountDefaultPlaceholder', { price: formatCurrency(defaultAmount) })
                  : t('billing.single.amountFallbackPlaceholder')
              }
              className="h-9 font-mono text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="single-invoice-due-date" className="block text-xs font-medium text-slate-300">
            {t('billing.single.dueDate')}
          </label>
          <Input
            id="single-invoice-due-date"
            type="date"
            value={dueDate}
            disabled={isPending}
            onChange={(e) => {
              setDueDate(e.target.value);
              setValidationError(null);
              setSubmitError(null);
            }}
            className="h-9 font-mono text-sm tabular-nums"
          />
          {defaultDueDate && (
            <p className="font-mono text-[11px] tabular-nums text-slate-400">
              {t('billing.single.dueDateHint', { date: defaultDueDate })}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="single-invoice-note" className="block text-xs font-medium text-slate-300">
            {t('billing.single.note')}
          </label>
          <Input
            id="single-invoice-note"
            value={note}
            maxLength={300}
            disabled={isPending}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('billing.single.notePlaceholder')}
            className="h-9 text-sm"
          />
        </div>

        {errorText && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorText}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button size="sm" variant="ghost" onClick={onClose} disabled={isPending}>
            {t('billing.action.close')}
          </Button>
          <Button size="sm" type="submit" variant="primary" disabled={isPending}>
            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />}
            {t('billing.single.submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
