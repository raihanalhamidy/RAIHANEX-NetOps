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
import { APP_NAME } from '@/config/brand';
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

  const { isLiveMode, indicators } = useInfraHealth();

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
    { to: '/customers', label: isLiveMode ? t('nav.customers') : t('nav.customersSim'), icon: Users },
    { to: '/billing', label: t('nav.billing'), icon: Receipt },
    { to: '/tickets', label: t('nav.tickets'), icon: Ticket },
    { to: '/audit-logs', label: t('nav.auditLogs'), icon: FileClock },
    { to: '/settings', label: t('nav.settings'), icon: ServerCog },
  ];

  const sidebarContent = (
    <div className="glass-panel flex h-full flex-col justify-between border-y-0 border-l-0 border-r border-white/[0.08]">
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 border border-accent/35 text-accent-soft">
              <Network className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-zinc-100">
                {APP_NAME}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <StatusPill
                  label={t(isLiveMode ? 'mode.live' : 'mode.simulation')}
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
            className="lg:hidden rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-accent-soft"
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
                    'flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent-soft',
                    isActive
                      ? 'bg-accent/15 text-zinc-50 border border-accent/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100 border border-transparent'
                  )
                }
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 font-mono text-[11px] font-semibold tabular-nums text-white">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/[0.07] p-3 space-y-2">
        <InfraHealthStrip items={indicators} />

        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-medium text-zinc-500">{t('nav.language')}</span>
          <div
            role="group"
            aria-label={t('nav.language')}
            className="inline-flex rounded-md border border-white/[0.08] bg-surface-muted/80 p-0.5 font-mono text-[10px]"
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
                    ? 'bg-accent/20 text-zinc-100 border border-accent/30'
                    : 'border border-transparent text-zinc-400 hover:text-zinc-200'
                )}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        {user && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-surface-muted/70 px-2.5 py-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-zinc-100">{user.name}</div>
              <div className="mt-1 flex items-center gap-1.5">
                <StatusPill
                  label={t(user.role === 'admin' ? 'role.admin' : 'role.operator')}
                  tone={user.role === 'admin' ? 'crimson' : 'slate'}
                />
              </div>
            </div>

            <button
              type="button"
              disabled={isLoggingOut}
              onClick={() => void handleLogout()}
              title={t('nav.logout')}
              aria-label={t('nav.logoutAria')}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-surface-elevated px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-rose-500/35 hover:bg-rose-500/12 hover:text-rose-300 focus-visible:outline-2 focus-visible:outline-accent-soft disabled:opacity-50 cursor-pointer"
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
        'bg-transparent text-zinc-100 flex flex-col lg:flex-row',
        isCopilotRoute ? 'h-dvh overflow-hidden' : 'min-h-screen'
      )}
    >
      {/* Mobile Header */}
      <header className="glass-panel sticky top-0 z-30 shrink-0 flex items-center justify-between border-x-0 border-t-0 border-b border-white/[0.08] px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <Network className="h-5 w-5 text-accent-soft" aria-hidden="true" />
          <span className="text-sm font-bold tracking-tight">{APP_NAME}</span>
          <StatusPill
            label={t(isLiveMode ? 'mode.live' : 'mode.simulation')}
            tone={isLiveMode ? 'emerald' : 'amber'}
            pulse={isLiveMode}
          />
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label={t('nav.openMenu')}
          className="rounded-lg border border-white/10 bg-surface-elevated p-2 text-zinc-200 hover:bg-white/10"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-canvas/75 backdrop-blur-xs"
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
