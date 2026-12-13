import { PanelLeft, Plus, ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CopilotActionDrawer } from '@/components/copilot/CopilotActionDrawer';
import {
  CopilotComposer,
  CopilotEmptyState,
} from '@/components/copilot/CopilotChatComposer';
import { CopilotHistoryDrawer } from '@/components/copilot/CopilotHistoryDrawer';
import {
  AssistantChatMessage,
  UserChatBubble,
} from '@/components/copilot/CopilotMessage';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useCopilotChat } from '@/hooks/useCopilotChat';
import { cn } from '@/lib/utils';

export function CopilotPage() {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [actionsDrawerOpen, setActionsDrawerOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const chat = useCopilotChat();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [
    chat.storedMessages.length,
    chat.pendingUserMessage,
    chat.streamingText,
    chat.streamingTools.length,
  ]);

  const showEmptyState =
    !chat.isStreaming &&
    !chat.pendingUserMessage &&
    chat.storedMessages.length === 0 &&
    !chat.isLoadingMessages;

  const startNewChat = () => {
    chat.handleStartNewChat();
    composerRef.current?.focus();
  };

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
            title={chat.activeTitle}
            className="truncate text-sm font-semibold text-slate-100 max-w-[140px] sm:max-w-[260px] md:max-w-sm"
          >
            {chat.activeTitle}
          </h1>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/80 px-2 py-0.5 text-[11px] font-medium text-slate-300">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                chat.isStreaming ? 'bg-sky-400 animate-pulse' : 'bg-emerald-400'
              )}
              aria-hidden="true"
            />
            {chat.isStreaming ? 'Menganalisa...' : 'Siap'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="outline"
            disabled={chat.isStreaming}
            onClick={startNewChat}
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
              chat.pendingActions.length > 0
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                : 'border-slate-700/80'
            )}
          >
            <ShieldAlert
              className={cn(
                'h-3.5 w-3.5',
                chat.pendingActions.length > 0 ? 'text-amber-400' : 'text-slate-400'
              )}
              aria-hidden="true"
            />
            <span className="hidden md:inline">Action Queue</span>
            <span
              className={cn(
                'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-semibold tabular-nums',
                chat.pendingActions.length > 0
                  ? 'bg-amber-500 text-slate-950 animate-pulse'
                  : 'bg-slate-800 text-slate-400'
              )}
            >
              {chat.pendingActions.length}
            </span>
          </Button>
        </div>
      </header>

      {/* Workspace Utama: Left History Drawer + Center Chat + Right HITL Drawer */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <CopilotHistoryDrawer
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          sessions={chat.sessions}
          isLoading={chat.isLoadingSessions}
          activeSessionId={chat.activeSessionId}
          disabled={chat.isStreaming || chat.isDeletingSession}
          onSelectSession={(sid) => chat.setActiveSessionId(sid)}
          onNewChat={startNewChat}
          onDeleteSession={chat.deleteSession}
        />

        {/* Kolom Tengah: Percakapan + Floating Composer */}
        <section
          aria-label="Area percakapan AI Copilot"
          className="flex min-w-0 flex-1 flex-col min-h-0 bg-slate-950"
        >
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]">
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-6">
              {chat.isLoadingMessages && chat.activeSessionId ? (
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
                <CopilotEmptyState
                  onSelectPrompt={(prompt) => void chat.sendMessageToCopilot(prompt)}
                />
              ) : (
                <div className="space-y-6 pb-2">
                  {chat.storedMessages.map((msg) =>
                    msg.role === 'user' ? (
                      <UserChatBubble key={msg.id} content={msg.content} />
                    ) : (
                      <AssistantChatMessage
                        key={msg.id}
                        content={msg.content}
                        toolInvocations={msg.toolInvocations ?? []}
                        actionsById={chat.actionsById}
                        busyActionId={chat.busyActionId}
                        onApproveAction={chat.approveAction}
                        onRejectAction={chat.rejectAction}
                      />
                    )
                  )}

                  {chat.pendingUserMessage && <UserChatBubble content={chat.pendingUserMessage} />}

                  {chat.isStreaming && (
                    <AssistantChatMessage
                      content={chat.streamingText}
                      toolInvocations={chat.streamingTools}
                      isStreaming
                      actionsById={chat.actionsById}
                      busyActionId={chat.busyActionId}
                      onApproveAction={chat.approveAction}
                      onRejectAction={chat.rejectAction}
                    />
                  )}
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          <CopilotComposer
            composerRef={composerRef}
            inputText={chat.inputText}
            isStreaming={chat.isStreaming}
            onChange={chat.setInputText}
            onSubmit={(prompt) => void chat.sendMessageToCopilot(prompt)}
          />
        </section>

        <CopilotActionDrawer
          open={actionsDrawerOpen}
          onClose={() => setActionsDrawerOpen(false)}
          isLoading={chat.isLoadingActions}
          actions={chat.orderedActions}
          pendingCount={chat.pendingActions.length}
          busyActionId={chat.busyActionId}
          onApprove={chat.approveAction}
          onReject={chat.rejectAction}
        />
      </div>
    </div>
  );
}
