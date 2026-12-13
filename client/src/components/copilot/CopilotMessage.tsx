import { Bot, ChevronRight, Loader2, Wrench } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import type { ActionRequestItem, ToolInvocationItem } from '@/types/netops';
import { extractProposedActionsFromTools } from './actionPresentation';
import { InlineActionCard } from './InlineActionCard';

/**
 * Menghapus sisa tag HTML mentah di luar blok kode backtick agar Markdown selalu tampil bersih.
 */
function sanitizeDisplayMarkdown(raw: string): string {
  const parts = raw.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return parts
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/?(?:span|font|b|i|strong|em|div|p|u)(?:\s[^>]*)?>/gi, '');
    })
    .join('');
}

export function ToolCallPill({
  invocations,
  isStreaming = false,
}: {
  invocations: ToolInvocationItem[];
  isStreaming?: boolean;
}) {
  if (!invocations || invocations.length === 0) return null;

  const hasPendingOutput =
    isStreaming && invocations.some((inv) => inv.output === undefined || inv.output === null);

  return (
    <details className="group mb-2.5">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-[11px] text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-200 [&::-webkit-details-marker]:hidden">
        {hasPendingOutput ? (
          <Loader2 className="h-3 w-3 shrink-0 animate-spin text-sky-400" aria-hidden="true" />
        ) : (
          <Wrench className="h-3 w-3 shrink-0 text-sky-400" aria-hidden="true" />
        )}
        <span>
          {hasPendingOutput
            ? `Memeriksa ${invocations.length} tool...`
            : `${invocations.length} tool diperiksa`}
        </span>
        <ChevronRight
          className="h-3 w-3 shrink-0 text-slate-500 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
      </summary>

      <div className="mt-2 space-y-2 rounded-xl border border-slate-800/90 bg-slate-900/60 p-2.5">
        {invocations.map((inv) => (
          <div
            key={inv.toolCallId}
            className="rounded-lg border border-slate-800/80 bg-slate-950/90 p-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-semibold text-sky-400">{inv.toolName}</span>
              <Badge
                variant={inv.output !== undefined && inv.output !== null ? 'emerald' : 'sky'}
                className="py-0 text-[10px]"
              >
                {inv.output !== undefined && inv.output !== null ? 'Selesai' : 'Berjalan'}
              </Badge>
            </div>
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

export function MarkdownMessage({ content }: { content: string }) {
  const cleaned = sanitizeDisplayMarkdown(content);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1.5">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-50">{children}</strong>
          ),
          h1: ({ children }) => (
            <h3 className="pt-1 text-base font-bold text-slate-50">{children}</h3>
          ),
          h2: ({ children }) => (
            <h3 className="pt-1 text-sm font-bold text-slate-100">{children}</h3>
          ),
          h3: ({ children }) => (
            <h4 className="pt-0.5 text-sm font-semibold text-sky-300">{children}</h4>
          ),
          hr: () => <hr className="my-3 border-slate-800" />,
          table: ({ children }) => (
            <div className="w-full overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/50">
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-900/90 text-slate-300">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-slate-800 px-3 py-2 font-semibold whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-slate-800/70 px-3 py-2 text-slate-200 align-top whitespace-nowrap tabular-nums">
              {children}
            </td>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className?.includes('language-'));
            if (isBlock) {
              return (
                <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/90 p-3 font-mono text-xs text-slate-200">
                  <code>{children}</code>
                </pre>
              );
            }
            return (
              <code className="rounded bg-slate-800/85 px-1.5 py-0.5 font-mono text-[13px] text-sky-300 whitespace-nowrap">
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
        {cleaned}
      </ReactMarkdown>
    </div>
  );
}

export function UserChatBubble({ content }: { content: string }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-br-sm border border-sky-500/30 bg-sky-600/20 px-4 py-2.5 text-sm leading-relaxed text-slate-100">
        <p className="whitespace-pre-wrap">{content}</p>
      </div>
    </div>
  );
}

export function AssistantChatMessage({
  content,
  toolInvocations = [],
  isStreaming = false,
  actionsById,
  busyActionId = null,
  onApproveAction,
  onRejectAction,
}: {
  content: string;
  toolInvocations?: ToolInvocationItem[];
  isStreaming?: boolean;
  actionsById?: Map<string, ActionRequestItem>;
  busyActionId?: string | null;
  onApproveAction?: (actionId: string) => void;
  onRejectAction?: (actionId: string) => void;
}) {
  const proposedActions = extractProposedActionsFromTools(toolInvocations);

  return (
    <div className="flex items-start gap-3">
      <div
        className={cn(
          'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-sky-500/15 text-sky-400',
          isStreaming ? 'border-sky-400/60' : 'border-sky-500/30'
        )}
        aria-hidden="true"
      >
        <Bot className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1 space-y-3 pt-0.5">
        <div>
          <ToolCallPill invocations={toolInvocations} isStreaming={isStreaming} />
          {content ? (
            <MarkdownMessage content={content} />
          ) : isStreaming ? (
            <CopilotTypingIndicator />
          ) : null}
        </div>

        {proposedActions.length > 0 && onApproveAction && onRejectAction && (
          <div className="space-y-2.5">
            {proposedActions.map((proposal) => (
              <InlineActionCard
                key={proposal.actionRequestId}
                proposal={proposal}
                liveAction={actionsById?.get(proposal.actionRequestId)}
                busyActionId={busyActionId}
                onApprove={onApproveAction}
                onReject={onRejectAction}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function CopilotTypingIndicator() {
  return (
    <div className="inline-flex items-center gap-2 py-1 text-xs text-slate-400">
      <span className="flex items-center gap-1" aria-hidden="true">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.2s]" />
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.1s]" />
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce" />
      </span>
      <span>Sedang menganalisa telemetri...</span>
    </div>
  );
}
