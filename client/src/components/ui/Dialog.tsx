import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/contexts/I18nContext';
import { cn } from '@/lib/utils';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
  disableDismiss?: boolean;
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  className,
  disableDismiss = false,
}: DialogProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    const handleCancel = (e: Event) => {
      if (disableDismiss) {
        e.preventDefault();
      }
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);

    // Fallback light-dismiss untuk browser tanpa HTMLDialogElement.prototype.closedBy
    let cleanupFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        if (disableDismiss) return;
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (disableDismiss) {
          pressedOutside = false;
          return;
        }
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      cleanupFallback?.();
    };
  }, [onClose, disableDismiss]);

  const dialogNode = (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: disableDismiss ? 'none' : 'any' } as Record<string, string>)}
      className={cn(
        'glass-panel-strong m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border-white/10 p-0 text-zinc-100 shadow-2xl open:flex open:flex-col',
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
        <h1 id={titleId} className="text-base font-semibold text-zinc-100">
          {title}
        </h1>
        <button
          type="button"
          disabled={disableDismiss}
          onClick={() => {
            if (!disableDismiss) dialogRef.current?.close();
          }}
          aria-label={t('common.closeDialog')}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-accent-soft cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );

  return typeof document !== 'undefined' ? createPortal(dialogNode, document.body) : dialogNode;
}
