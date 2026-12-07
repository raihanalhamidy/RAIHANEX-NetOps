import { useEffect, useState, type FormEvent } from 'react';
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

  useEffect(() => {
    if (open) {
      setFormState({ ...INITIAL_TICKET_FORM, customerId: customers[0]?.id ?? '' });
      setFormErrors({});
    }
  }, [open, customers]);

  const validateField = (field: keyof CreateTicketPayload, value: string): string => {
    if (field === 'customerId' && !value) return 'Pilih pelanggan terkait.';
    if (field === 'title' && value.trim().length < 3) return 'Judul tiket minimal 3 karakter.';
    if (field === 'description' && value.trim().length < 5)
      return 'Deskripsi minimal 5 karakter.';
    return '';
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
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
      if (firstErr) document.getElementById(`ticket-${firstErr}`)?.focus();
      return;
    }

    try {
      await onSubmit(formState);
      onClose();
    } catch {
      // Error toast ditangani oleh mutation hook
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Buat Tiket Gangguan">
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

        <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Menyimpan...' : 'Simpan Tiket'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
