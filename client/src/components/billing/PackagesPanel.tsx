import { AlertCircle, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PackageFormModal } from '@/components/billing/PackageFormModal';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { Skeleton } from '@/components/ui/Skeleton';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { useI18n } from '@/contexts/I18nContext';
import type {
  BillingPackage,
  CreateBillingPackagePayload,
  UpdateBillingPackagePayload,
} from '@/types/billing';

interface PackagesPanelProps {
  packages: BillingPackage[];
  isLoading: boolean;
  isError?: boolean;
  isAdmin: boolean;
  isSubmitting: boolean;
  deletingId: string | null;
  onRetry?: () => void;
  onCreate: (payload: CreateBillingPackagePayload) => Promise<unknown>;
  onUpdate: (params: {
    packageId: string;
    payload: UpdateBillingPackagePayload;
  }) => Promise<unknown>;
  onDelete: (packageId: string) => Promise<unknown>;
}

export function PackagesPanel({
  packages,
  isLoading,
  isError = false,
  isAdmin,
  isSubmitting,
  deletingId,
  onRetry,
  onCreate,
  onUpdate,
  onDelete,
}: PackagesPanelProps) {
  const { t, formatCurrency } = useI18n();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<BillingPackage | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BillingPackage | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openCreate = () => {
    setEditingPackage(null);
    setModalOpen(true);
  };

  const openEdit = (pkg: BillingPackage) => {
    setEditingPackage(pkg);
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : t('billing.toast.pkgDeleteError'));
    }
  };

  const colSpan = isAdmin ? 5 : 4;

  return (
    <div className="space-y-3">
      {isAdmin && (
        <div className="flex justify-end">
          <Button size="sm" variant="primary" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('billing.action.add')}
          </Button>
        </div>
      )}

      <SurfaceCard noPadding className="overflow-hidden">
        <div className="overflow-x-auto xl:overflow-x-visible">
          <table className="w-full border-separate border-spacing-0 text-left text-sm">
            <thead className="bg-slate-900/95 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5">
                  {t('billing.col.name')}
                </th>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5">
                  {t('billing.col.mikrotikProfile')}
                </th>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5">
                  {t('billing.col.speed')}
                </th>
                <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5">
                  {t('billing.col.price')}
                </th>
                {isAdmin && (
                  <th scope="col" className="border-b border-slate-800/80 px-3 py-2.5 text-right">
                    {t('billing.col.actions')}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2.5">
                      <Skeleton className="h-5 w-32" />
                    </td>
                    <td className="px-3 py-2.5">
                      <Skeleton className="h-5 w-28" />
                    </td>
                    <td className="px-3 py-2.5">
                      <Skeleton className="h-5 w-16" />
                    </td>
                    <td className="px-3 py-2.5">
                      <Skeleton className="h-5 w-24" />
                    </td>
                    {isAdmin && (
                      <td className="px-3 py-2.5">
                        <Skeleton className="ml-auto h-7 w-16" />
                      </td>
                    )}
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={colSpan} className="p-4">
                    <EmptyState
                      icon={<AlertCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />}
                      message={t('billing.error.loadPackages')}
                      action={
                        onRetry && (
                          <Button size="sm" variant="outline" onClick={onRetry}>
                            {t('common.retry')}
                          </Button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : packages.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="p-4">
                    <EmptyState
                      icon={<Package className="h-4 w-4 text-slate-400" aria-hidden="true" />}
                      message={t('billing.emptyPackages')}
                    />
                  </td>
                </tr>
              ) : (
                packages.map((pkg, idx) => {
                  const isDeleting = deletingId === pkg.id;
                  const tooltipSide = idx === 0 ? 'bottom' : 'top';
                  return (
                    <tr key={pkg.id} className="transition-colors hover:bg-slate-800/40">
                      <th scope="row" className="px-3 py-2.5 font-semibold text-slate-100">
                        <span
                          title={!pkg.isActive ? t('billing.package.inactiveTooltip') : undefined}
                          className={pkg.isActive ? '' : 'text-slate-500 line-through'}
                        >
                          {pkg.name}
                        </span>
                      </th>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-300">
                        {pkg.mikrotikProfile}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-slate-200 whitespace-nowrap">
                        {pkg.speedMbps} Mbps
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs font-semibold tabular-nums text-slate-100 whitespace-nowrap">
                        {formatCurrency(pkg.monthlyPrice)}
                      </td>
                      {isAdmin && (
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <IconActionButton
                              tooltipSide={tooltipSide}
                              icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                              label={t('billing.action.edit')}
                              onClick={() => openEdit(pkg)}
                            />
                            <IconActionButton
                              variant="danger"
                              tooltipSide={tooltipSide}
                              tooltipAlign="right"
                              disabled={isDeleting}
                              icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                              label={t('billing.action.delete')}
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(pkg);
                              }}
                            />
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
      </SurfaceCard>

      <PackageFormModal
        open={modalOpen}
        editingPackage={editingPackage}
        isSubmitting={isSubmitting}
        onClose={() => setModalOpen(false)}
        onCreate={onCreate}
        onUpdate={onUpdate}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('billing.confirm.deletePkgTitle')}
        message={
          deleteTarget
            ? t('billing.confirm.deletePkgMessage', { name: deleteTarget.name })
            : ''
        }
        confirmLabel={t('billing.action.delete')}
        cancelLabel={t('billing.action.dismiss')}
        variant="danger"
        isPending={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        errorMessage={deleteError}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          setDeleteError(null);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
