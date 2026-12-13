import { useEffect, useRef } from 'react';
import { Toaster } from 'sonner';

/**
 * Menempatkan container Toaster di Top Layer (via Popover API) agar notifikasi
 * tetap terlihat di atas modal <dialog>.showModal() maupun drawer pelanggan.
 */
export function TopLayerToaster() {
  const containerRef = useRef<HTMLDivElement>(null);
  const supportsPopover =
    typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !supportsPopover) return;

    const promote = () => {
      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
        el.showPopover();
      } catch {
        // Abaikan jika elemen sedang lepas dari DOM atau tidak mendukung popover
      }
    };

    try {
      if (!el.matches(':popover-open')) {
        el.showPopover();
      }
    } catch {
      // Abaikan
    }

    const observer = new MutationObserver((mutations) => {
      const hasAddedNodes = mutations.some((m) => m.addedNodes.length > 0);
      if (!hasAddedNodes) return;
      if (document.querySelector('dialog:modal') !== null) {
        promote();
      }
    });

    observer.observe(el, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [supportsPopover]);

  return (
    <div
      ref={containerRef}
      {...(supportsPopover ? { popover: 'manual' } : {})}
      className="top-layer-toaster pointer-events-none fixed inset-0 m-0 h-dvh w-dvw max-h-none max-w-none overflow-visible border-0 bg-transparent p-0"
    >
      <Toaster
        position="top-right"
        theme="dark"
        richColors
        toastOptions={{
          style: {
            background: 'var(--color-surface)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: '#f4f4f5',
          },
        }}
      />
    </div>
  );
}
