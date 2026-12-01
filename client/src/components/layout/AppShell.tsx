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
import { netopsApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Badge } from '../ui/Badge';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isCopilotRoute = location.pathname === '/copilot';

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: netopsApi.getHealth,
    refetchInterval: 30_000,
  });

  const pendingActionsQuery = useQuery({
    queryKey: ['actions', 'pending'],
    queryFn: () => netopsApi.getActions('pending'),
    refetchInterval: 15_000,
  });

  const pendingCount = pendingActionsQuery.data?.length ?? 0;
  const networkMode = healthQuery.data?.networkMode ?? 'SIMULATION';
  const isLiveMode = networkMode === 'LIVE';
  const dbConnected = healthQuery.data?.database === 'connected';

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
    <div className="flex h-full flex-col justify-between bg-slate-900/95 border-r border-slate-800">
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400">
              <Network className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-slate-100">
                RAIHANEX NetOps
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <Badge
                  variant={isLiveMode ? 'emerald' : 'amber'}
                  className="px-2 py-0 text-[10px]"
                >
                  {isLiveMode && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
                      aria-hidden="true"
                    />
                  )}
                  {networkMode}
                </Badge>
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

        <nav aria-label="Navigasi utama" className="space-y-1 p-3">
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
                    'flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent'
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

      <div className="border-t border-slate-800 p-4">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Supabase DB</span>
          <span className="inline-flex items-center gap-1.5 font-mono">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                healthQuery.isLoading
                  ? 'bg-slate-500 animate-pulse'
                  : dbConnected
                    ? 'bg-emerald-500'
                    : 'bg-rose-500'
              )}
              aria-hidden="true"
            />
            {healthQuery.isLoading ? 'Checking' : dbConnected ? 'Connected' : 'Offline'}
          </span>
        </div>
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
          <Badge
            variant={isLiveMode ? 'emerald' : 'amber'}
            className="px-2 py-0 text-[10px]"
          >
            {isLiveMode && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
                aria-hidden="true"
              />
            )}
            {networkMode}
          </Badge>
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
