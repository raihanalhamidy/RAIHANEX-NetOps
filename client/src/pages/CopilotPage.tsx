import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Check,
  ChevronRight,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import ReactMarkdown from 'react-markdown';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { netopsApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  ACTION_LABELS,
  type ActionStatus,
  type ActionType,
  type ChatMessageItem,
  type ToolInvocationItem,
} from '@/types/netops';

const QUICK_PROMPTS = [
  'Tampilkan semua alert aktif sekarang',
  'Analisa pelanggan yang mengalami redaman tinggi',
  'Cek pelanggan yang statusnya LOS atau Dying Gasp',
  'Periksa pelanggan yang ONT hang atau PPPoE stuck dan usulkan perbaikan',
];

const ACTION_BADGE_VARIANT: Record<ActionType, BadgeVariant> = {
  kick_pppoe: 'sky',
  reboot_ont: 'amber',
  open_isolation: 'emerald',
  boost_bandwidth: 'sky',
  create_ticket: 'rose',
};

const STATUS_BADGE_VARIANT: Record<ActionStatus, BadgeVariant> = {
  pending: 'amber',
  approved: 'emerald',
  executed: 'emerald',
  rejected: 'rose',
};

function formatShortDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ToolInvocationsDisclosure({ invocations }: { invocations: ToolInvocationItem[] }) {
  if (!invocations || invocations.length === 0) return null;

  return (
    <details className="mt-3 rounded-lg border border-slate-800 bg-slate-900/70 group">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:text-slate-100 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
        <Wrench className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
        <span>Tool dipanggil:</span>
        <span className="flex flex-wrap gap-1.5">
          {invocations.map((inv) => (
            <Badge key={inv.toolCallId} variant="sky" className="font-mono text-[10px] py-0">
              {inv.toolName}
            </Badge>
          ))}
        </span>
      </summary>
      <div className="space-y-2 border-t border-slate-800 p-3">
        {invocations.map((inv) => (
          <div
            key={inv.toolCallId}
            className="rounded-md border border-slate-800/80 bg-slate-950 p-2.5 text-xs"
          >
            <div className="font-mono font-semibold text-sky-400">{inv.toolName}</div>
            {inv.input !== undefined && (
              <pre className="mt-1.5 overflow-x-auto font-mono text-[11px] text-slate-300">
                Input: {JSON.stringify(inv.input, null, 2)}
              </pre>
            )}
            {inv.output !== undefined && inv.output !== null && (
              <pre className="mt-1.5 overflow-x-auto font-mono text-[11px] text-emerald-300/90">
                Output: {JSON.stringify(inv.output, null, 2)}
              </pre>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}

function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-200">
      <ReactMarkdown
        components={{
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => <strong className="font-semibold text-slate-100">{children}</strong>,
          h1: ({ children }) => <h3 className="text-base font-bold text-slate-100 mt-2">{children}</h3>,
          h2: ({ children }) => <h3 className="text-sm font-bold text-slate-100 mt-2">{children}</h3>,
          h3: ({ children }) => <h4 className="text-sm font-semibold text-sky-300 mt-2">{children}</h4>,
          code: ({ className, children }) => {
            const isBlock = Boolean(className?.includes('language-'));
            if (isBlock) {
              return (
                <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200">
                  <code>{children}</code>
                </pre>
              );
            }
            return (
              <code className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-xs text-sky-300">
                {children}
              </code>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-sky-500/60 pl-3 text-slate-300 italic">
              {children}
            </blockquote>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export function CopilotPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState('');
  const [streamingTools, setStreamingTools] = useState<ToolInvocationItem[]>([]);

  const autoTriggeredRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const sessionsQuery = useQuery({
    queryKey: ['chat-sessions'],
    queryFn: netopsApi.getChatSessions,
  });

  const messagesQuery = useQuery({
    queryKey: ['chat-messages', activeSessionId],
    queryFn: () => netopsApi.getChatSessionMessages(activeSessionId!),
    enabled: Boolean(activeSessionId),
  });

  const actionsQuery = useQuery({
    queryKey: ['actions'],
    queryFn: () => netopsApi.getActions(),
    refetchInterval: 15_000,
  });

  const invalidateAfterChat = (sessionId?: string) => {
    void queryClient.invalidateQueries({ queryKey: ['chat-sessions'] });
    if (sessionId) {
      void queryClient.invalidateQueries({ queryKey: ['chat-messages', sessionId] });
    }
    void queryClient.invalidateQueries({ queryKey: ['actions'] });
    void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
  };

  const invalidateAfterDecision = () => {
    void queryClient.invalidateQueries({ queryKey: ['actions'] });
    void queryClient.invalidateQueries({ queryKey: ['customers'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['tickets'] });
    void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    if (activeSessionId) {
      void queryClient.invalidateQueries({ queryKey: ['chat-messages', activeSessionId] });
    }
  };

  const createSessionMutation = useMutation({
    mutationFn: (title?: string) => netopsApi.createChatSession(title),
    onSuccess: (created) => {
      setActiveSessionId(created.id);
      void queryClient.invalidateQueries({ queryKey: ['chat-sessions'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal membuat sesi baru.');
    },
  });

  const deleteSessionMutation = useMutation({
    mutationFn: (id: string) => netopsApi.deleteChatSession(id),
    onSuccess: (_deleted, deletedId) => {
      toast.success('Sesi percakapan dihapus.');
      if (activeSessionId === deletedId) {
        setActiveSessionId(null);
      }
      void queryClient.invalidateQueries({ queryKey: ['chat-sessions'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus sesi.');
    },
  });

  const approveMutation = useMutation({
    mutationFn: (actionId: string) => netopsApi.approveAction(actionId),
    onSuccess: () => {
      toast.success('Aksi AI disetujui dan dieksekusi.');
      invalidateAfterDecision();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal menyetujui aksi.');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (actionId: string) => netopsApi.rejectAction(actionId),
    onSuccess: () => {
      toast.success('Usulan aksi AI ditolak dan dicatat ke audit log.');
      invalidateAfterDecision();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Gagal menolak aksi.');
    },
  });

  const sendMessageToCopilot = async (rawPrompt: string, explicitSessionId?: string | null) => {
    const prompt = rawPrompt.trim();
    if (!prompt || isStreaming) return;

    let targetSessionId = explicitSessionId ?? activeSessionId;
    if (!targetSessionId) {
      try {
        const created = await netopsApi.createChatSession(
          prompt.slice(0, 60) + (prompt.length > 60 ? '...' : '')
        );
        targetSessionId = created.id;
        setActiveSessionId(created.id);
        void queryClient.invalidateQueries({ queryKey: ['chat-sessions'] });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Gagal memulai sesi chat.');
        return;
      }
    }

    setInputText('');
    setPendingUserMessage(prompt);
    setStreamingText('');
    setStreamingTools([]);
    setIsStreaming(true);

    try {
      const resolvedId = await netopsApi.streamChat({
        sessionId: targetSessionId,
        message: prompt,
        onSessionId: (sid) => {
          setActiveSessionId(sid);
        },
        onTextDelta: (delta) => {
          setStreamingText((prev) => prev + delta);
        },
        onToolUpdate: (invocation) => {
          setStreamingTools((prev) => {
            const idx = prev.findIndex((t) => t.toolCallId === invocation.toolCallId);
            if (idx === -1) return [...prev, invocation];
            const copy = [...prev];
            copy[idx] = invocation;
            return copy;
          });
          if (invocation.toolName === 'propose_action' && invocation.output !== undefined) {
            void queryClient.invalidateQueries({ queryKey: ['actions'] });
          }
        },
        onStreamError: (errMsg) => {
          toast.error(errMsg);
        },
      });

      const finalSessionId = resolvedId ?? targetSessionId;
      await queryClient.invalidateQueries({ queryKey: ['chat-messages', finalSessionId] });
      invalidateAfterChat(finalSessionId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pesan ke AI Copilot.');
    } finally {
      setIsStreaming(false);
      setPendingUserMessage(null);
      setStreamingText('');
      setStreamingTools([]);
    }
  };

  // Auto-select sesi terbaru jika belum ada sesi aktif (dan tidak ada autoPrompt)
  useEffect(() => {
    const autoPrompt = searchParams.get('autoPrompt');
    if (autoPrompt) return;
    if (!activeSessionId && sessionsQuery.data && sessionsQuery.data.length > 0) {
      setActiveSessionId(sessionsQuery.data[0].id);
    }
  }, [activeSessionId, sessionsQuery.data, searchParams]);

  // Guard URL query param ?customerId=...&autoPrompt=... (StrictMode-safe)
  useEffect(() => {
    const autoPrompt = searchParams.get('autoPrompt');
    const customerId = searchParams.get('customerId');
    if (!autoPrompt) return;

    const triggerKey = `${customerId ?? ''}:${autoPrompt}`;
    if (autoTriggeredRef.current === triggerKey) return;
    autoTriggeredRef.current = triggerKey;

    const enrichedPrompt = customerId
      ? `${autoPrompt} [Customer UUID: ${customerId}]`
      : autoPrompt;

    setSearchParams({}, { replace: true });

    void (async () => {
      try {
        const created = await netopsApi.createChatSession(autoPrompt.slice(0, 60));
        setActiveSessionId(created.id);
        void queryClient.invalidateQueries({ queryKey: ['chat-sessions'] });
        await sendMessageToCopilot(enrichedPrompt, created.id);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Gagal memulai analisa AI otomatis.');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messagesQuery.data?.messages.length, pendingUserMessage, streamingText, streamingTools.length]);

  const handleSubmitForm = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void sendMessageToCopilot(inputText);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      e.currentTarget.form?.requestSubmit();
    }
  };

  const sessions = sessionsQuery.data ?? [];
  const storedMessages: ChatMessageItem[] = messagesQuery.data?.messages ?? [];
  const allActions = actionsQuery.data ?? [];
  const pendingActions = allActions.filter((a) => a.status === 'pending');
  const decidedActions = allActions.filter((a) => a.status !== 'pending').slice(0, 8);
  const orderedActions = [...pendingActions, ...decidedActions];

  const showQuickPrompts =
    !isStreaming && !pendingUserMessage && storedMessages.length === 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            AI Copilot — Human-in-the-Loop
          </h1>
          {pendingActions.length > 0 && (
            <Badge variant="amber" className="font-mono tabular-nums">
              {pendingActions.length} Pending Approval
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:h-[calc(100vh-10rem)]">
        {/* 1. Panel Sesi Chat (Kiri) */}
        <Card className="xl:col-span-3 flex flex-col overflow-hidden max-h-[340px] xl:max-h-none">
          <CardHeader className="border-b border-slate-800/80 py-3.5 px-4">
            <CardTitle className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400">
              <MessageSquare className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Sesi Diagnosa
            </CardTitle>
            <Button
              size="sm"
              variant="primary"
              disabled={createSessionMutation.isPending || isStreaming}
              onClick={() => {
                setActiveSessionId(null);
                createSessionMutation.mutate('Sesi Diagnosa Baru');
              }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Sesi Baru
            </Button>
          </CardHeader>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            {sessionsQuery.isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
            ) : sessions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                Belum ada riwayat sesi. Klik <strong>Sesi Baru</strong> atau kirim pesan.
              </div>
            ) : (
              sessions.map((session) => {
                const isActive = session.id === activeSessionId;
                return (
                  <div
                    key={session.id}
                    className={cn(
                      'group flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors',
                      isActive
                        ? 'border-sky-500/40 bg-sky-500/10 text-slate-100'
                        : 'border-transparent bg-slate-950/50 text-slate-300 hover:border-slate-800 hover:bg-slate-800/40'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveSessionId(session.id)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-sky-500 rounded"
                    >
                      <div className="truncate text-xs font-medium">{session.title}</div>
                      <div className="mt-1 font-mono text-[10px] tabular-nums text-slate-500">
                        {formatShortDateTime(session.updatedAt)}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus sesi ${session.title}`}
                      disabled={deleteSessionMutation.isPending || isStreaming}
                      onClick={() => deleteSessionMutation.mutate(session.id)}
                      className="rounded p-1.5 text-slate-500 opacity-70 transition-colors hover:bg-rose-500/15 hover:text-rose-400 group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* 2. Area Percakapan (Tengah) */}
        <Card className="xl:col-span-5 flex flex-col overflow-hidden min-h-[500px] xl:min-h-0">
          <CardHeader className="border-b border-slate-800/80 py-3.5 px-4">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <CardTitle className="truncate">
                {messagesQuery.data?.session.title ?? 'RAIHANEX NetOps Copilot'}
              </CardTitle>
            </div>
            <Badge variant={isStreaming ? 'sky' : 'emerald'} className="text-[11px]">
              {isStreaming ? 'Mendiagnosa...' : 'Siap'}
            </Badge>
          </CardHeader>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messagesQuery.isLoading && activeSessionId ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-3/4 ml-auto" />
                <Skeleton className="h-28 w-4/5" />
              </div>
            ) : showQuickPrompts ? (
              <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-3 text-sm font-semibold text-slate-100">
                  Mulai Diagnosa Jaringan FTTH
                </h2>
                <div className="mt-4 grid w-full max-w-md grid-cols-1 gap-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessageToCopilot(prompt)}
                      className="rounded-lg border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-left text-xs text-slate-300 transition-colors hover:border-sky-500/40 hover:bg-sky-500/10 hover:text-sky-200 focus-visible:outline-2 focus-visible:outline-sky-500"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {storedMessages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={cn('flex flex-col', isUser ? 'items-end' : 'items-start')}
                    >
                      <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-500">
                        <span>{isUser ? 'Admin NOC' : 'RAIHANEX Copilot'}</span>
                        <span className="font-mono tabular-nums">
                          {formatShortDateTime(msg.createdAt)}
                        </span>
                      </div>
                      <div
                        className={cn(
                          'max-w-[92%] rounded-xl px-4 py-3',
                          isUser
                            ? 'border border-sky-500/30 bg-sky-500/15 text-slate-100'
                            : 'border border-slate-800 bg-slate-950/90 text-slate-200'
                        )}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                        ) : (
                          <>
                            <MarkdownMessage content={msg.content} />
                            <ToolInvocationsDisclosure invocations={msg.toolInvocations ?? []} />
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {pendingUserMessage && (
                  <div className="flex flex-col items-end">
                    <div className="mb-1 text-[11px] text-slate-500">Admin NOC</div>
                    <div className="max-w-[92%] rounded-xl border border-sky-500/30 bg-sky-500/15 px-4 py-3 text-sm text-slate-100">
                      <p className="whitespace-pre-wrap">{pendingUserMessage}</p>
                    </div>
                  </div>
                )}

                {isStreaming && (
                  <div className="flex flex-col items-start">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] text-sky-400">
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      <span>RAIHANEX Copilot sedang menganalisa...</span>
                    </div>
                    <div className="max-w-[92%] rounded-xl border border-slate-800 bg-slate-950/90 px-4 py-3 text-slate-200">
                      {streamingText ? (
                        <MarkdownMessage content={streamingText} />
                      ) : (
                        <div className="space-y-2 py-1">
                          <Skeleton className="h-4 w-56" />
                          <Skeleton className="h-4 w-40" />
                        </div>
                      )}
                      <ToolInvocationsDisclosure invocations={streamingTools} />
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSubmitForm}
            className="border-t border-slate-800 bg-slate-900/95 p-3"
          >
            <label htmlFor="copilot-chat-input" className="sr-only">
              Pesan untuk AI Copilot
            </label>
            <div className="flex items-end gap-2">
              <textarea
                id="copilot-chat-input"
                name="message"
                rows={2}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isStreaming}
                placeholder="Tanya diagnosa pelanggan, cek alert, atau minta usulan perbaikan... (Enter untuk kirim)"
                className="min-h-[48px] max-h-32 flex-1 resize-y rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-sky-500 disabled:opacity-60"
              />
              <Button
                type="submit"
                variant="primary"
                disabled={isStreaming || !inputText.trim()}
                className="h-11 px-4 shrink-0"
                aria-label="Kirim pesan"
              >
                {isStreaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                Kirim
              </Button>
            </div>
          </form>
        </Card>

        {/* 3. Panel Action Queue / HITL (Kanan) */}
        <Card className="xl:col-span-4 flex flex-col overflow-hidden max-h-[480px] xl:max-h-none">
          <CardHeader className="border-b border-slate-800/80 py-3.5 px-4">
            <CardTitle className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400">
              <ShieldAlert className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Action Queue (HITL)
            </CardTitle>
            <Badge
              variant={pendingActions.length > 0 ? 'amber' : 'slate'}
              className="font-mono tabular-nums"
            >
              {pendingActions.length} Pending
            </Badge>
          </CardHeader>

          <CardContent className="flex-1 overflow-y-auto p-3 space-y-3">
            {actionsQuery.isLoading ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)
            ) : orderedActions.length === 0 ? (
              <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                Belum ada usulan aksi jaringan dari AI Copilot.
              </div>
            ) : (
              orderedActions.map((action) => {
                const isPending = action.status === 'pending';
                const isBusy =
                  (approveMutation.isPending && approveMutation.variables === action.id) ||
                  (rejectMutation.isPending && rejectMutation.variables === action.id);

                return (
                  <div
                    key={action.id}
                    className={cn(
                      'rounded-lg border p-3.5 space-y-2.5 transition-colors',
                      isPending
                        ? 'border-amber-500/35 bg-slate-950/90'
                        : 'border-slate-800/80 bg-slate-950/50 opacity-80'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={ACTION_BADGE_VARIANT[action.actionType]}>
                        {ACTION_LABELS[action.actionType]}
                      </Badge>
                      <Badge variant={STATUS_BADGE_VARIANT[action.status]}>{action.status}</Badge>
                    </div>

                    <div>
                      <div className="text-sm font-semibold text-slate-100">
                        {action.customer.fullName}
                      </div>
                      <div className="font-mono text-xs text-slate-400">
                        {action.customer.pppoeUsername}
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-300">{action.reason}</p>

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-[10px] tabular-nums text-slate-500">
                        {formatShortDateTime(action.createdAt)}
                      </span>

                      {isPending && (
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="success"
                            disabled={isBusy}
                            onClick={() => approveMutation.mutate(action.id)}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Approve & Eksekusi
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={isBusy}
                            onClick={() => rejectMutation.mutate(action.id)}
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
