import { AlertCircle } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import type {
  CreateTicketPayload,
  CustomerItem,
  TicketPriority,
} from '@/types/netops';

const INITIAL_TICKET_FORM: CreateTicketPayload = {
  customerId: '',
  title: '',
  description: '',
  priority: 'medium',
};

interface CreateTicketDialogProps {
  open: boolean;
  onClose: () => void;
  customers: CustomerItem[];
  isSubmitting: boolean;
  onSubmit: (payload: CreateTicketPayload) => Promise<unknown>;
}

export function CreateTicketDialog({
  open,
  onClose,
  customers,
  isSubmitting,
  onSubmit,
}: CreateTicketDialogProps) {
  const [formState, setFormState] = useState<CreateTicketPayload>(INITIAL_TICKET_FORM);
  const [formErrors, setFormErrors] = useState<
    Partial<Record<keyof CreateTicketPayload, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setFormState({ ...INITIAL_TICKET_FORM, customerId: customers[0]?.id ?? '' });
      setFormErrors({});
      setSubmitError(null);
    }
    prevOpenRef.current = open;
  }, [open, customers]);

  useEffect(() => {
    if (open && !formState.customerId && customers[0]?.id) {
      setFormState((s) => (s.customerId ? s : { ...s, customerId: customers[0].id }));
    }
  }, [open, customers, formState.customerId]);

  const validateField = (field: keyof CreateTicketPayload, value: string): string => {
    if (field === 'customerId' && !value) return 'Pilih pelanggan terkait.';
    if (field === 'title' && value.trim().length < 3) return 'Judul tiket minimal 3 karakter.';
    if (field === 'description' && value.trim().length < 5)
      return 'Deskripsi minimal 5 karakter.';
    return '';
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    const fields: Array<keyof CreateTicketPayload> = ['customerId', 'title', 'description'];
    const errors: Partial<Record<keyof CreateTicketPayload, string>> = {};
    for (const f of fields) {
      const msg = validateField(f, formState[f]);
      if (msg) errors[f] = msg;
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      const firstErr = fields.find((f) => errors[f]);
      if (firstErr) document.getElementById(`ticket-${firstErr}`)?.focus();
      return;
    }

    setSubmitError(null);
    try {
      await onSubmit(formState);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal membuat tiket.');
    }
  };

  return (
    <Dialog
      open={open}
      disableDismiss={isSubmitting}
      onClose={onClose}
      title="Buat Tiket Gangguan"
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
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
              setSubmitError(null);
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
              setSubmitError(null);
              if (formErrors.title) {
                setFormErrors((prev) => ({
                  ...prev,
                  title: validateField('title', value) || undefined,
                }));
              }
            }}
            aria-invalid={Boolean(formErrors.title)}
            placeholder="Penarikan Ulang Dropcore ODP-02"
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
              setSubmitError(null);
              if (formErrors.description) {
                setFormErrors((prev) => ({
                  ...prev,
                  description: validateField('description', value) || undefined,
                }));
              }
            }}
            aria-invalid={Boolean(formErrors.description)}
            placeholder="Hasil pengecekan awal dan instruksi teknisi..."
          />
          {formErrors.description && (
            <p role="alert" className="mt-1 text-xs text-rose-400">
              {formErrors.description}
            </p>
          )}
        </div>

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Tutup
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Menyimpan...' : 'Simpan Tiket'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
