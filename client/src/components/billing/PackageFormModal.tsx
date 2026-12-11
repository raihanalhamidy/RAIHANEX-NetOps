import { AlertCircle, Loader2, Save } from 'lucide-react';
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

type TouchedFields = {
  name?: boolean;
  mikrotikProfile?: boolean;
  speedMbps?: boolean;
  monthlyPrice?: boolean;
};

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
  const [touched, setTouched] = useState<TouchedFields>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open && editingPackage) {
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
    setTouched({});
    setSubmitError(null);
  }, [open, editingPackage]);

  const parsedSpeed = Number(speedMbps);
  const parsedPrice = Number(monthlyPrice);
  const isNameValid = name.trim().length >= 2;
  const isProfileValid = mikrotikProfile.trim().length >= 2;
  const isSpeedValid = speedMbps.trim() !== '' && Number.isInteger(parsedSpeed) && parsedSpeed > 0;
  const isPriceValid =
    monthlyPrice.trim() !== '' && Number.isInteger(parsedPrice) && parsedPrice >= 0;
  const isValid = isNameValid && isProfileValid && isSpeedValid && isPriceValid;

  const nameError = touched.name && !isNameValid ? t('billing.package.nameError') : null;
  const profileError =
    touched.mikrotikProfile && !isProfileValid ? t('billing.package.profileError') : null;
  const speedError = touched.speedMbps && !isSpeedValid ? t('billing.package.speedError') : null;
  const priceError = touched.monthlyPrice && !isPriceValid ? t('billing.package.priceError') : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!isValid) {
      setTouched({ name: true, mikrotikProfile: true, speedMbps: true, monthlyPrice: true });
      return;
    }
    setSubmitError(null);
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
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : t(editingPackage ? 'billing.toast.pkgUpdateError' : 'billing.toast.pkgCreateError')
      );
    }
  };

  return (
    <Dialog
      open={open}
      disableDismiss={isSubmitting}
      onClose={onClose}
      title={editingPackage ? t('billing.package.editTitle') : t('billing.package.addTitle')}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-3.5">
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
            aria-invalid={Boolean(nameError)}
            onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
            onChange={(e) => {
              setName(e.target.value);
              setSubmitError(null);
            }}
            className="h-9 text-sm"
          />
          {nameError && (
            <p role="alert" className="text-xs text-rose-400">
              {nameError}
            </p>
          )}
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
            aria-invalid={Boolean(profileError)}
            onBlur={() => setTouched((prev) => ({ ...prev, mikrotikProfile: true }))}
            onChange={(e) => {
              setMikrotikProfile(e.target.value);
              setSubmitError(null);
            }}
            className="h-9 font-mono text-sm"
          />
          {profileError && (
            <p role="alert" className="text-xs text-rose-400">
              {profileError}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="pkg-speed" className="block text-xs font-medium text-slate-300">
              {t('billing.package.speedMbps')}
            </label>
            <Input
              id="pkg-speed"
              type="number"
              step={1}
              required
              min={1}
              value={speedMbps}
              aria-invalid={Boolean(speedError)}
              onBlur={() => setTouched((prev) => ({ ...prev, speedMbps: true }))}
              onChange={(e) => {
                setSpeedMbps(e.target.value);
                setSubmitError(null);
              }}
              className="h-9 font-mono tabular-nums text-sm"
            />
            {speedError && (
              <p role="alert" className="text-xs text-rose-400">
                {speedError}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pkg-price" className="block text-xs font-medium text-slate-300">
              {t('billing.package.monthlyPrice')}
            </label>
            <Input
              id="pkg-price"
              type="number"
              step={1}
              required
              min={0}
              value={monthlyPrice}
              aria-invalid={Boolean(priceError)}
              onBlur={() => setTouched((prev) => ({ ...prev, monthlyPrice: true }))}
              onChange={(e) => {
                setMonthlyPrice(e.target.value);
                setSubmitError(null);
              }}
              className="h-9 font-mono tabular-nums text-sm"
            />
            {priceError && (
              <p role="alert" className="text-xs text-rose-400">
                {priceError}
              </p>
            )}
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

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button size="sm" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            {t('billing.action.close')}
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
