import { AlertCircle, Eye, EyeOff, Loader2, LogIn, Network } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { StatusPill } from '@/components/noc/StatusPill';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { APP_NAME } from '@/config/brand';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';

interface LoginLocationState {
  from?: {
    pathname?: string;
    search?: string;
  };
}

export function LoginPage() {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LoginLocationState | null;
  const redirectTarget = state?.from?.pathname
    ? `${state.from.pathname}${state.from.search ?? ''}`
    : '/';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setErrorMessage(t('auth.validationRequired'));
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const user = await login(trimmedUsername, password);
      toast.success(t('auth.loginSuccess', { name: user.name }));
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : t('auth.loginFailed')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-transparent px-4 py-8 text-zinc-100">
      <div className="glass-panel-strong w-full max-w-sm rounded-xl border-white/10 p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/35 bg-accent/15 text-accent-soft">
              <Network className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-zinc-100">
                {APP_NAME}
              </h1>
              <div className="font-mono text-[11px] text-zinc-400">{t('auth.consoleSubtitle')}</div>
            </div>
          </div>
          <StatusPill label={t('auth.badge')} tone="crimson" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="username"
              className="block text-xs font-medium uppercase tracking-wider text-zinc-400"
            >
              {t('auth.usernameLabel')}
            </label>
            <Input
              id="username"
              name="username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setErrorMessage(null);
              }}
              autoComplete="username"
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              enterKeyHint="next"
              placeholder={t('auth.usernamePlaceholder')}
              disabled={isSubmitting}
              required
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="current-password"
              className="block text-xs font-medium uppercase tracking-wider text-zinc-400"
            >
              {t('auth.passwordLabel')}
            </label>
            <div className="relative">
              <Input
                id="current-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMessage(null);
                }}
                autoComplete="current-password"
                enterKeyHint="done"
                placeholder={t('auth.passwordPlaceholder')}
                disabled={isSubmitting}
                required
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                aria-pressed={showPassword}
                disabled={isSubmitting}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-zinc-400 transition-colors hover:text-zinc-200 focus-visible:outline-2 focus-visible:outline-accent-soft rounded-r-lg cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {t('auth.submitting')}
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {t('auth.submit')}
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
