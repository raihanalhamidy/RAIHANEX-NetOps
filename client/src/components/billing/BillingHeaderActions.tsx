import { FilePlus2, Loader2, Settings, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { IconActionButton } from '@/components/ui/IconActionButton';
import { Select } from '@/components/ui/Select';
import { useI18n } from '@/contexts/I18nContext';

interface BillingHeaderActionsProps {
  period: string;
  periodOptions: string[];
  isAdmin: boolean;
  isGenerating: boolean;
  isRunningAutoIsolate: boolean;
  onPeriodChange: (period: string) => void;
  onOpenCreateSingle: () => void;
  onOpenGenerate: () => void;
  onOpenAutoIsolate: () => void;
}

export function BillingHeaderActions({
  period,
  periodOptions,
  isAdmin,
  isGenerating,
  isRunningAutoIsolate,
  onPeriodChange,
  onOpenCreateSingle,
  onOpenGenerate,
  onOpenAutoIsolate,
}: BillingHeaderActionsProps) {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <>
      <div className="w-40">
        <label htmlFor="billing-period" className="sr-only">
          {t('billing.period')}
        </label>
        <Select
          id="billing-period"
          value={period}
          onChange={(e) => onPeriodChange(e.target.value)}
          className="h-8 bg-surface-muted/85 font-mono text-xs tabular-nums"
        >
          <option value="">{t('billing.allPeriods')}</option>
          {periodOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </Select>
      </div>

      <Button size="sm" variant="primary" onClick={onOpenCreateSingle}>
        {t('billing.action.createSingle')}
      </Button>

      {isAdmin && (
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={isGenerating}
            onClick={onOpenGenerate}
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {t('billing.action.generate')}
          </Button>

          <Button
            size="sm"
            variant="outline"
            disabled={isRunningAutoIsolate}
            onClick={onOpenAutoIsolate}
          >
            {isRunningAutoIsolate ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            )}
            {t('billing.action.checkIsolate')}
          </Button>

          <IconActionButton
            variant="ghost"
            tooltipSide="bottom"
            tooltipAlign="right"
            icon={<Settings className="h-3.5 w-3.5" aria-hidden="true" />}
            label={t('billing.action.automationSettings')}
            onClick={() => navigate('/settings#billing-automation')}
          />
        </>
      )}
    </>
  );
}
