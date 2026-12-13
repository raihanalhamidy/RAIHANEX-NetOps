import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useI18n } from '@/contexts/I18nContext';
import { netopsApi } from '@/lib/api';
import type { ActionRequestItem, ToolInvocationItem } from '@/types/netops';
import { billingKeys } from './useBilling';

export function useCopilotChat() {
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState('');
  const [streamingTools, setStreamingTools] = useState<ToolInvocationItem[]>([]);

  const autoTriggeredRef = useRef<string | null>(null);
  const hasInitializedSessionRef = useRef(false);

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
  const pendingActions = useMemo(
    () => allActions.filter((a) => a.status === 'pending'),
    [allActions]
  );
  const decidedActions = useMemo(
    () => allActions.filter((a) => a.status !== 'pending').slice(0, 8),
    [allActions]
  );
  const orderedActions = useMemo(
    () => [...pendingActions, ...decidedActions],
    [pendingActions, decidedActions]
  );
  const actionsById = useMemo(() => {
    const map = new Map<string, ActionRequestItem>();
    for (const action of allActions) {
      map.set(action.id, action);
    }
    return map;
  }, [allActions]);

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
    void queryClient.invalidateQueries({ queryKey: ['customer-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    void queryClient.invalidateQueries({ queryKey: ['tickets'] });
    void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    void queryClient.invalidateQueries({ queryKey: billingKeys.all });
    if (activeSessionId) {
      void queryClient.invalidateQueries({ queryKey: ['chat-messages', activeSessionId] });
    }
  };

  const deleteSessionMutation = useMutation({
    mutationFn: (id: string) => netopsApi.deleteChatSession(id),
    onSuccess: (_deleted, deletedId) => {
      toast.success(t('copilot.toast.deleteSuccess'));
      if (activeSessionId === deletedId) {
        setActiveSessionId(null);
      }
      void queryClient.invalidateQueries({ queryKey: ['chat-sessions'] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('copilot.toast.deleteError'));
    },
  });

  const approveMutation = useMutation({
    mutationFn: (actionId: string) => netopsApi.approveAction(actionId),
    onSuccess: () => {
      toast.success(t('copilot.toast.approveSuccess'));
      invalidateAfterDecision();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('copilot.toast.approveError'));
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (actionId: string) => netopsApi.rejectAction(actionId),
    onSuccess: () => {
      toast.success(t('copilot.toast.rejectSuccess'));
      invalidateAfterDecision();
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t('copilot.toast.rejectError'));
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
        toast.error(err instanceof Error ? err.message : t('copilot.toast.createSessionError'));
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
      toast.error(err instanceof Error ? err.message : t('copilot.toast.sendError'));
    } finally {
      setIsStreaming(false);
      setPendingUserMessage(null);
      setStreamingText('');
      setStreamingTools([]);
    }
  };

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
        toast.error(err instanceof Error ? err.message : t('copilot.toast.autoAnalyzeError'));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleStartNewChat = () => {
    if (isStreaming) return;
    setActiveSessionId(null);
    setPendingUserMessage(null);
    setStreamingText('');
    setStreamingTools([]);
  };

  const sessions = sessionsQuery.data ?? [];
  const storedMessages = messagesQuery.data?.messages ?? [];
  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const activeTitle = activeSession?.title ?? t('copilot.session.untitled');

  const busyActionId = approveMutation.isPending
    ? (approveMutation.variables ?? null)
    : rejectMutation.isPending
      ? (rejectMutation.variables ?? null)
      : null;

  return {
    activeSessionId,
    setActiveSessionId,
    activeTitle,
    sessions,
    isLoadingSessions: sessionsQuery.isLoading,
    storedMessages,
    isLoadingMessages: messagesQuery.isLoading,
    isLoadingActions: actionsQuery.isLoading,
    orderedActions,
    pendingActions,
    actionsById,
    inputText,
    setInputText,
    isStreaming,
    pendingUserMessage,
    streamingText,
    streamingTools,
    busyActionId,
    isDeletingSession: deleteSessionMutation.isPending,
    deleteSession: (sid: string) => deleteSessionMutation.mutate(sid),
    approveAction: (actionId: string) => approveMutation.mutate(actionId),
    rejectAction: (actionId: string) => rejectMutation.mutate(actionId),
    sendMessageToCopilot,
    handleStartNewChat,
  };
}
