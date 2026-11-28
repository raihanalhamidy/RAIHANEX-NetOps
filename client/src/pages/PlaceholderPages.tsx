import { Bot, FileClock, Ticket } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

export function CopilotPlaceholderPage() {
  const [searchParams] = useSearchParams();
  const customerId = searchParams.get('customerId');
  const autoPrompt = searchParams.get('autoPrompt');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-slate-100">AI Copilot</h1>
        <Badge variant="sky">Tahap 4</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Workspace AI Copilot siap diaktifkan pada Tahap 4
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-400">
          {autoPrompt && (
            <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-sky-200">
              <div className="text-xs font-medium text-sky-400">Target Analisa:</div>
              <div className="mt-1 font-mono text-xs">{autoPrompt}</div>
              {customerId && <div className="mt-1 font-mono text-[11px] text-sky-300/80">ID: {customerId}</div>}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function TicketsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-slate-100">Tiket Gangguan</h1>
        <Badge variant="sky">Tahap 4</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Modul Tiket Gangguan disiapkan untuk Tahap 4
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-slate-400">
          Halaman manajemen tiket teknisi lapangan akan dilengkapi pada tahap berikutnya.
        </CardContent>
      </Card>
    </div>
  );
}

export function AuditLogsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-slate-100">Audit Log AI</h1>
        <Badge variant="sky">Tahap 4</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileClock className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Modul Audit Log AI disiapkan untuk Tahap 4
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-slate-400">
          Riwayat diagnosis, pemanggilan tool, dan keputusan admin akan ditampilkan penuh pada tahap berikutnya.
        </CardContent>
      </Card>
    </div>
  );
}
