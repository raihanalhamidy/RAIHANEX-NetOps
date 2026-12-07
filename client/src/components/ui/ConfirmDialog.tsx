import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  variant?: 'danger' | 'primary';
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = 'primary',
  isPending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!isPending) onCancel();
      }}
      title={title}
      className="max-w-md"
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-300">{message}</p>

        <div className="flex items-center justify-end gap-2">
          <Button size="sm" variant="ghost" disabled={isPending} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button size="sm" variant={variant} disabled={isPending} onClick={onConfirm}>
            {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
