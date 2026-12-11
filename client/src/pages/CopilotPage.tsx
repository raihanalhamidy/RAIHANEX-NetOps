import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUp,
  Loader2,
  PanelLeft,
  Plus,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CopilotActionDrawer } from '@/components/copilot/CopilotActionDrawer';
import { CopilotHistoryDrawer } from '@/components/copilot/CopilotHistoryDrawer';
import {
  AssistantChatMessage,
  UserChatBubble,
} from '@/components/copilot/CopilotMessage';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { netopsApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ChatMessageItem, ToolInvocationItem } from '@/types/netops';

const QUICK_PROMPTS = [
  'Cek seluruh alert dan anomali jaringan aktif saat ini',
  'Analisa pelanggan dengan redaman optik tinggi atau LOS',
  'Periksa apakah ada ONT hang atau PPPoE offline',
  'Buatkan ringkasan kesehatan jaringan FTTH hari ini',
];

export function CopilotPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [actionsDrawerOpen, setActionsDrawerOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState('');
  const [streamingTools, setStreamingTools] = useState<ToolInvocationItem[]>([]);

  const autoTriggeredRef = useRef<string | null>(null);
  const hasInitializedSessionRef = useRef(false);
  const seenPendingIdsRef = useRef<Set<string>>(new Set());
  const actionsInitializedRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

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

  const allActions = actionsQuery.data ?? [];
  const pendingActions = allActions.filter((a) => a.status === 'pending');
  const decidedActions = allActions.filter((a) => a.status !== 'pending').slice(0, 8);
  const orderedActions = [...pendingActions, ...decidedActions];

  // Auto-buka panel HITL saat pertama kali ada pending action atau ada aksi pending baru
  useEffect(() => {
    if (!actionsQuery.data) return;

    const currentPendingIds = new Set(pendingActions.map((a) => a.id));
    if (!actionsInitializedRef.current) {
      actionsInitializedRef.current = true;
      seenPendingIdsRef.current = currentPendingIds;
      if (currentPendingIds.size > 0) {
        setActionsDrawerOpen(true);
      }
      return;
    }

    let hasNewPending = false;
    for (const id of currentPendingIds) {
      if (!seenPendingIdsRef.current.has(id)) {
        hasNewPending = true;
        break;
      }
    }
    seenPendingIdsRef.current = currentPendingIds;

    if (hasNewPending) {
      setActionsDrawerOpen(true);
    }
  }, [actionsQuery.data, pendingActions]);

  // Fallback auto-resize textarea jika browser belum mendukung CSS field-sizing: content
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    const supportsFieldSizing =
      typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
        ? CSS.supports('field-sizing', 'content')
        : false;
    if (supportsFieldSizing) return;

    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [inputText]);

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
            setActionsDrawerOpen(true);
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

  // Muat sesi terbaru sekali saat halaman pertama dibuka (jika tidak sedang autoPrompt)
  useEffect(() => {
    if (hasInitializedSessionRef.current) return;
    const autoPrompt = searchParams.get('autoPrompt');
    if (autoPrompt) {
      hasInitializedSessionRef.current = true;
      return;
    }
    if (sessionsQuery.data) {
      hasInitializedSessionRef.current = true;
      if (sessionsQuery.data.length > 0 && !activeSessionId) {
        setActiveSessionId(sessionsQuery.data[0].id);
      }
    }
  }, [activeSessionId, sessionsQuery.data, searchParams]);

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

  const handleStartNewChat = () => {
    if (isStreaming) return;
    setActiveSessionId(null);
    setPendingUserMessage(null);
    setStreamingText('');
    setStreamingTools([]);
    composerRef.current?.focus();
  };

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
  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const activeTitle = activeSession?.title ?? 'Percakapan Baru';

  const showEmptyState =
    !isStreaming && !pendingUserMessage && storedMessages.length === 0 && !messagesQuery.isLoading;

  const busyActionId = approveMutation.isPending
    ? (approveMutation.variables ?? null)
    : rejectMutation.isPending
      ? (rejectMutation.variables ?? null)
      : null;

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-950 overflow-hidden">
      {/* Top Bar Minimalis */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/90 px-3 sm:px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            size="sm"
            variant={historyOpen ? 'secondary' : 'ghost'}
            onClick={() =>
              setHistoryOpen((prev) => {
                const next = !prev;
                if (next && window.innerWidth < 1280) setActionsDrawerOpen(false);
                return next;
              })
            }
            aria-expanded={historyOpen}
            aria-label="Toggle Riwayat Chat"
            className="px-2.5 whitespace-nowrap"
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Riwayat</span>
          </Button>

          <div className="h-4 w-px bg-slate-800 shrink-0" aria-hidden="true" />

          <h1
            title={activeTitle}
            className="truncate text-sm font-semibold text-slate-100 max-w-[140px] sm:max-w-[260px] md:max-w-sm"
          >
            {activeTitle}
          </h1>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/80 px-2 py-0.5 text-[11px] font-medium text-slate-300">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isStreaming ? 'bg-sky-400 animate-pulse' : 'bg-emerald-400'
              )}
              aria-hidden="true"
            />
            {isStreaming ? 'Menganalisa...' : 'Siap'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="outline"
            disabled={isStreaming}
            onClick={handleStartNewChat}
            className="whitespace-nowrap border-slate-700/80"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Chat Baru</span>
          </Button>

          <Button
            size="sm"
            variant={actionsDrawerOpen ? 'secondary' : 'outline'}
            onClick={() =>
              setActionsDrawerOpen((prev) => {
                const next = !prev;
                if (next && window.innerWidth < 1280) setHistoryOpen(false);
                return next;
              })
            }
            aria-expanded={actionsDrawerOpen}
            className={cn(
              'whitespace-nowrap',
              pendingActions.length > 0
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                : 'border-slate-700/80'
            )}
          >
            <ShieldAlert
              className={cn(
                'h-3.5 w-3.5',
                pendingActions.length > 0 ? 'text-amber-400' : 'text-slate-400'
              )}
              aria-hidden="true"
            />
            <span className="hidden md:inline">Action Queue</span>
            <span
              className={cn(
                'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-semibold tabular-nums',
                pendingActions.length > 0
                  ? 'bg-amber-500 text-slate-950 animate-pulse'
                  : 'bg-slate-800 text-slate-400'
              )}
            >
              {pendingActions.length}
            </span>
          </Button>
        </div>
      </header>

      {/* Workspace Utama: Left History Drawer + Center Chat + Right HITL Drawer */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <CopilotHistoryDrawer
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          sessions={sessions}
          isLoading={sessionsQuery.isLoading}
          activeSessionId={activeSessionId}
          disabled={isStreaming || deleteSessionMutation.isPending}
          onSelectSession={(sid) => setActiveSessionId(sid)}
          onNewChat={handleStartNewChat}
          onDeleteSession={(sid) => deleteSessionMutation.mutate(sid)}
        />

        {/* Kolom Tengah: Percakapan + Floating Composer */}
        <section
          aria-label="Area percakapan AI Copilot"
          className="flex min-w-0 flex-1 flex-col min-h-0 bg-slate-950"
        >
          {/* Feed Scrollable */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]">
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-6">
              {messagesQuery.isLoading && activeSessionId ? (
                <div className="space-y-5 py-4">
                  <Skeleton className="ml-auto h-11 w-2/3 rounded-2xl" />
                  <div className="flex items-start gap-3">
                    <Skeleton className="h-7 w-7 rounded-full shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-4/5" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </div>
                </div>
              ) : showEmptyState ? (
                <div className="my-auto flex flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10 text-sky-400 shadow-sm">
                    <Sparkles className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h2 className="mt-4 text-xl font-bold tracking-tight text-slate-100">
                    RAIHANEX AI Copilot
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-400">
                    Asisten diagnosa jaringan FTTH & pengusulan tindakan NOC
                  </p>

                  <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessageToCopilot(prompt)}
                        className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-left text-xs leading-relaxed text-slate-300 transition-colors hover:border-sky-500/40 hover:bg-slate-900 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-500 cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-6 pb-2">
                  {storedMessages.map((msg) =>
                    msg.role === 'user' ? (
                      <UserChatBubble key={msg.id} content={msg.content} />
                    ) : (
                      <AssistantChatMessage
                        key={msg.id}
                        content={msg.content}
                        toolInvocations={msg.toolInvocations ?? []}
                      />
                    )
                  )}

                  {pendingUserMessage && <UserChatBubble content={pendingUserMessage} />}

                  {isStreaming && (
                    <AssistantChatMessage
                      content={streamingText}
                      toolInvocations={streamingTools}
                      isStreaming
                    />
                  )}
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Floating Input Composer */}
          <div className="shrink-0 bg-gradient-to-t from-slate-950 via-slate-950/95 to-transparent px-4 pb-4 pt-2">
            <form onSubmit={handleSubmitForm} className="mx-auto w-full max-w-3xl">
              <label htmlFor="copilot-chat-input" className="sr-only">
                Pesan untuk RAIHANEX AI Copilot
              </label>
              <div className="flex items-end gap-2 rounded-2xl border border-slate-700/80 bg-slate-900 px-3.5 py-2.5 shadow-lg transition-colors focus-within:border-sky-500/70">
                <textarea
                  ref={composerRef}
                  id="copilot-chat-input"
                  name="message"
                  rows={1}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={isStreaming}
                  placeholder="Tanya diagnosa pelanggan, cek alert, atau minta usulan tindakan..."
                  className="copilot-composer-input resize-none overflow-y-auto bg-transparent py-1 text-base sm:text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isStreaming || !inputText.trim()}
                  aria-label="Kirim pesan"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500 text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                >
                  {isStreaming ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowUp className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
                  )}
                </button>
              </div>
            </form>
          </div>
        </section>

        <CopilotActionDrawer
          open={actionsDrawerOpen}
          onClose={() => setActionsDrawerOpen(false)}
          isLoading={actionsQuery.isLoading}
          actions={orderedActions}
          pendingCount={pendingActions.length}
          busyActionId={busyActionId}
          onApprove={(id) => approveMutation.mutate(id)}
          onReject={(id) => rejectMutation.mutate(id)}
        />
      </div>
    </div>
  );
}
