import { Loader2, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { useI18n } from '@/contexts/I18nContext';
import type {
  BillingPackage,
  CreateBillingPackagePayload,
  UpdateBillingPackagePayload,
} from '@/types/billing';

interface PackageFormModalProps {
  open: boolean;
  editingPackage: BillingPackage | null;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (payload: CreateBillingPackagePayload) => Promise<unknown>;
  onUpdate: (params: {
    packageId: string;
    payload: UpdateBillingPackagePayload;
  }) => Promise<unknown>;
}

export function PackageFormModal({
  open,
  editingPackage,
  isSubmitting,
  onClose,
  onCreate,
  onUpdate,
}: PackageFormModalProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [mikrotikProfile, setMikrotikProfile] = useState('');
  const [speedMbps, setSpeedMbps] = useState('20');
  const [monthlyPrice, setMonthlyPrice] = useState('150000');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (editingPackage) {
      setName(editingPackage.name);
      setMikrotikProfile(editingPackage.mikrotikProfile);
      setSpeedMbps(String(editingPackage.speedMbps));
      setMonthlyPrice(String(editingPackage.monthlyPrice));
      setIsActive(editingPackage.isActive);
    } else {
      setName('');
      setMikrotikProfile('');
      setSpeedMbps('20');
      setMonthlyPrice('150000');
      setIsActive(true);
    }
  }, [open, editingPackage]);

  const parsedSpeed = Number(speedMbps);
  const parsedPrice = Number(monthlyPrice);
  const isValid =
    name.trim().length >= 2 &&
    mikrotikProfile.trim().length >= 2 &&
    Number.isInteger(parsedSpeed) &&
    parsedSpeed > 0 &&
    Number.isInteger(parsedPrice) &&
    parsedPrice >= 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || isSubmitting) return;
    try {
      if (editingPackage) {
        await onUpdate({
          packageId: editingPackage.id,
          payload: {
            name: name.trim(),
            mikrotikProfile: mikrotikProfile.trim(),
            speedMbps: parsedSpeed,
            monthlyPrice: parsedPrice,
            isActive,
          },
        });
      } else {
        await onCreate({
          name: name.trim(),
          mikrotikProfile: mikrotikProfile.trim(),
          speedMbps: parsedSpeed,
          monthlyPrice: parsedPrice,
          isActive,
        });
      }
      onClose();
    } catch {
      // Error ditangani toast oleh hook
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingPackage ? t('billing.package.editTitle') : t('billing.package.addTitle')}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <div className="space-y-1.5">
          <label htmlFor="pkg-name" className="block text-xs font-medium text-slate-300">
            {t('billing.package.name')}
          </label>
          <Input
            id="pkg-name"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-9 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pkg-profile" className="block text-xs font-medium text-slate-300">
            {t('billing.package.mikrotikProfile')}
          </label>
          <Input
            id="pkg-profile"
            required
            minLength={2}
            maxLength={100}
            value={mikrotikProfile}
            onChange={(e) => setMikrotikProfile(e.target.value)}
            className="h-9 font-mono text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="pkg-speed" className="block text-xs font-medium text-slate-300">
              {t('billing.package.speedMbps')}
            </label>
            <Input
              id="pkg-speed"
              type="number"
              required
              min={1}
              value={speedMbps}
              onChange={(e) => setSpeedMbps(e.target.value)}
              className="h-9 font-mono tabular-nums text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-price" className="block text-xs font-medium text-slate-300">
              {t('billing.package.monthlyPrice')}
            </label>
            <Input
              id="pkg-price"
              type="number"
              required
              min={0}
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
              className="h-9 font-mono tabular-nums text-sm"
            />
          </div>
        </div>

        {editingPackage && (
          <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 bg-slate-950 accent-sky-500"
            />
            <span>{t('billing.package.active')}</span>
          </label>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button size="sm" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            {t('billing.action.cancel')}
          </Button>
          <Button size="sm" type="submit" variant="primary" disabled={!isValid || isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {t('billing.action.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
