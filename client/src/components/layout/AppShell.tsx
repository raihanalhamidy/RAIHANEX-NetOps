import { useQuery } from '@tanstack/react-query';
import {
  Bot,
  FileClock,
  LayoutDashboard,
  Menu,
  Network,
  ServerCog,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { InfraHealthStrip } from '@/components/noc/InfraHealthStrip';
import { StatusPill } from '@/components/noc/StatusPill';
import { useInfraHealth } from '@/hooks/useInfraHealth';
import { netopsApi } from '@/lib/api';
import { cn } from '@/lib/utils';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isCopilotRoute = location.pathname === '/copilot';

  const { networkMode, isLiveMode, indicators } = useInfraHealth();

  const pendingActionsQuery = useQuery({
    queryKey: ['actions', 'pending'],
    queryFn: () => netopsApi.getActions('pending'),
    refetchInterval: 15_000,
  });

  const pendingCount = pendingActionsQuery.data?.length ?? 0;

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/copilot', label: 'AI Copilot', icon: Bot, badge: pendingCount },
    {
      to: '/customers',
      label: isLiveMode ? 'Pelanggan' : 'Pelanggan & Simulasi',
      icon: Users,
    },
    { to: '/tickets', label: 'Tiket Gangguan', icon: Ticket },
    { to: '/audit-logs', label: 'Audit Log AI', icon: FileClock },
    { to: '/settings', label: 'Integrasi & Sistem', icon: ServerCog },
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
            aria-label="Tutup menu navigasi"
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Navigasi utama" className="space-y-1 p-2.5">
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

      <div className="border-t border-slate-800/60 p-3">
        <InfraHealthStrip items={indicators} />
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
          aria-label="Buka menu navigasi"
          className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-200 hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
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
