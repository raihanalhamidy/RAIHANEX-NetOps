import { useQuery } from '@tanstack/react-query';
import {
  Bot,
  FileClock,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Receipt,
  ServerCog,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { InfraHealthStrip } from '@/components/noc/InfraHealthStrip';
import { StatusPill } from '@/components/noc/StatusPill';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { useInfraHealth } from '@/hooks/useInfraHealth';
import { netopsApi } from '@/lib/api';
import { cn } from '@/lib/utils';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const location = useLocation();
  const isCopilotRoute = location.pathname === '/copilot';
  const { user, isAuthenticated, logout } = useAuth();
  const { locale, setLocale, t } = useI18n();

  const { networkMode, isLiveMode, indicators } = useInfraHealth();

  const pendingActionsQuery = useQuery({
    queryKey: ['actions', 'pending'],
    queryFn: () => netopsApi.getActions('pending'),
    enabled: isAuthenticated,
    refetchInterval: isAuthenticated ? 15_000 : false,
  });

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      toast.success(t('nav.logoutSuccess'));
    } finally {
      setIsLoggingOut(false);
      setMobileOpen(false);
    }
  };

  const pendingCount = pendingActionsQuery.data?.length ?? 0;

  const navItems = [
    { to: '/', label: t('nav.dashboard'), icon: LayoutDashboard, end: true },
    { to: '/copilot', label: t('nav.copilot'), icon: Bot, badge: pendingCount },
    {
      to: '/customers',
      label: isLiveMode ? t('nav.customers') : t('nav.customersSim'),
      icon: Users,
    },
    { to: '/billing', label: t('nav.billing'), icon: Receipt },
    { to: '/tickets', label: t('nav.tickets'), icon: Ticket },
    { to: '/audit-logs', label: t('nav.auditLogs'), icon: FileClock },
    { to: '/settings', label: t('nav.settings'), icon: ServerCog },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900/90 border-r border-slate-800/80">
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/60 px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400">
              <Network className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-slate-100">
                RAIHANEX NetOps
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <StatusPill
                  label={networkMode}
                  tone={isLiveMode ? 'emerald' : 'amber'}
                  pulse={isLiveMode}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t('nav.closeMenu')}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label={t('nav.mainNav')} className="space-y-1 p-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors',
                    isActive
                      ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
                  )
                }
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-500 px-1.5 font-mono text-[11px] font-semibold tabular-nums text-slate-950">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800/60 p-3 space-y-2">
        <InfraHealthStrip items={indicators} />

        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-medium text-slate-500">{t('nav.language')}</span>
          <div
            role="group"
            aria-label={t('nav.language')}
            className="inline-flex rounded-md border border-slate-800 bg-slate-950/80 p-0.5 font-mono text-[10px]"
          >
            {(['id', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={locale === code}
                onClick={() => setLocale(code)}
                className={cn(
                  'rounded px-2 py-0.5 font-semibold uppercase transition-colors cursor-pointer',
                  locale === code
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                )}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        {user && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-slate-100">{user.name}</div>
              <div className="mt-1 flex items-center gap-1.5">
                <StatusPill
                  label={user.role}
                  tone={user.role === 'admin' ? 'sky' : 'slate'}
                />
              </div>
            </div>

            <button
              type="button"
              disabled={isLoggingOut}
              onClick={() => void handleLogout()}
              title={t('nav.logout')}
              aria-label={t('nav.logoutAria')}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('nav.logout')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        'bg-slate-950 text-slate-100 flex flex-col lg:flex-row',
        isCopilotRoute ? 'h-dvh overflow-hidden' : 'min-h-screen'
      )}
    >
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 shrink-0 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <Network className="h-5 w-5 text-sky-400" aria-hidden="true" />
          <span className="text-sm font-bold tracking-tight">RAIHANEX NetOps</span>
          <StatusPill
            label={networkMode}
            tone={isLiveMode ? 'emerald' : 'amber'}
            pulse={isLiveMode}
          />
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label={t('nav.openMenu')}
          className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-200 hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Main Content */}
      {isCopilotRoute ? (
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">{children}</main>
      ) : (
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      )}
    </div>
  );
}
