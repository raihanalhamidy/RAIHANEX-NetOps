import { AlertCircle } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { formatCurrencyIdr } from '@/lib/utils';
import type {
  BillingStatus,
  CreateCustomerPayload,
  PackageItem,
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

function FormField({
  id,
  label,
  required,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-zinc-300">
        {label} {required && <span className="text-rose-400">*</span>}
      </label>
      {children}
      {error && (
        <p role="alert" className="mt-1 text-xs text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}

interface CreateCustomerDialogProps {
  open: boolean;
  onClose: () => void;
  packages: PackageItem[];
  isSubmitting: boolean;
  onSubmit: (payload: CreateCustomerPayload) => Promise<unknown>;
}

export function CreateCustomerDialog({
  open,
  onClose,
  packages,
  isSubmitting,
  onSubmit,
}: CreateCustomerDialogProps) {
  const [formState, setFormState] = useState<CreateCustomerPayload>(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState<
    Partial<Record<keyof CreateCustomerPayload, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setFormState({ ...INITIAL_FORM, packageId: packages[0]?.id ?? '' });
      setFormErrors({});
      setSubmitError(null);
    }
    prevOpenRef.current = open;
  }, [open, packages]);

  useEffect(() => {
    if (open && !formState.packageId && packages[0]?.id) {
      setFormState((s) => (s.packageId ? s : { ...s, packageId: packages[0].id }));
    }
  }, [open, packages, formState.packageId]);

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

  const updateField = (field: keyof CreateCustomerPayload, value: string) => {
    setFormState((s) => ({ ...s, [field]: value }));
    setSubmitError(null);
    if (formErrors[field]) {
      setFormErrors((prev) => ({
        ...prev,
        [field]: validateField(field, value) || undefined,
      }));
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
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
      if (firstErrorField) document.getElementById(`create-${firstErrorField}`)?.focus();
      return;
    }

    setSubmitError(null);
    try {
      await onSubmit(formState);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menambahkan pelanggan.');
    }
  };

  return (
    <Dialog
      open={open}
      disableDismiss={isSubmitting}
      onClose={onClose}
      title="Tambah Pelanggan FTTH"
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <FormField id="create-fullName" label="Nama Lengkap" required error={formErrors.fullName}>
          <Input
            id="create-fullName"
            name="fullName"
            required
            autoFocus
            value={formState.fullName}
            onChange={(e) => updateField('fullName', e.target.value)}
            aria-invalid={Boolean(formErrors.fullName)}
            placeholder="Andi Pratama"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id="create-phone" label="No. Telepon" required error={formErrors.phone}>
            <Input
              id="create-phone"
              name="phone"
              type="tel"
              required
              value={formState.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              aria-invalid={Boolean(formErrors.phone)}
              placeholder="081234567890"
            />
          </FormField>

          <FormField id="create-packageId" label="Paket Internet" required error={formErrors.packageId}>
            <Select
              id="create-packageId"
              name="packageId"
              required
              value={formState.packageId}
              onChange={(e) => updateField('packageId', e.target.value)}
              aria-invalid={Boolean(formErrors.packageId)}
            >
              <option value="">Pilih Paket</option>
              {packages.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.name} ({formatCurrencyIdr(pkg.price)})
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="create-pppoeUsername"
            label="Username PPPoE"
            required
            error={formErrors.pppoeUsername}
          >
            <Input
              id="create-pppoeUsername"
              name="pppoeUsername"
              required
              value={formState.pppoeUsername}
              onChange={(e) => updateField('pppoeUsername', e.target.value)}
              aria-invalid={Boolean(formErrors.pppoeUsername)}
              placeholder="andi.pratama@raihanex.net"
              className="font-mono"
            />
          </FormField>

          <FormField id="create-ontSn" label="SN ONT" required error={formErrors.ontSn}>
            <Input
              id="create-ontSn"
              name="ontSn"
              required
              value={formState.ontSn}
              onChange={(e) => updateField('ontSn', e.target.value.toUpperCase())}
              aria-invalid={Boolean(formErrors.ontSn)}
              placeholder="HWTC8A4F1099"
              className="font-mono uppercase"
            />
          </FormField>
        </div>

        <FormField id="create-address" label="Alamat Pemasangan" required error={formErrors.address}>
          <Textarea
            id="create-address"
            name="address"
            required
            value={formState.address}
            onChange={(e) => updateField('address', e.target.value)}
            aria-invalid={Boolean(formErrors.address)}
            placeholder="Jl. Mawar No. 10, Jakarta"
          />
        </FormField>

        <FormField id="create-billingStatus" label="Status Billing Awal">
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
        </FormField>

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Tutup
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Menyimpan...' : 'Simpan Pelanggan'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
