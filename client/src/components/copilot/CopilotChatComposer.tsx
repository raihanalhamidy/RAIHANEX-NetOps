import { ArrowUp, Loader2, Sparkles } from 'lucide-react';
import { useEffect, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { COPILOT_NAME } from '@/config/brand';
import { useI18n } from '@/contexts/I18nContext';
import type { TranslationKey } from '@/locales/id';

const QUICK_PROMPT_KEYS: TranslationKey[] = [
  'copilot.quickPrompt.alerts',
  'copilot.quickPrompt.optical',
  'copilot.quickPrompt.billing',
  'copilot.quickPrompt.summary',
];

export function CopilotEmptyState({
  onSelectPrompt,
}: {
  onSelectPrompt: (prompt: string) => void;
}) {
  const { t } = useI18n();

  return (
    <div className="my-auto flex flex-col items-center justify-center py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent/35 bg-accent/15 text-accent-soft shadow-sm">
        <Sparkles className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-xl font-bold tracking-tight text-zinc-100">
        {COPILOT_NAME}
      </h2>
      <p className="mt-1.5 text-sm text-zinc-400">
        {t('copilot.empty.subtitle')}
      </p>

      <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
        {QUICK_PROMPT_KEYS.map((key) => {
          const prompt = t(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectPrompt(prompt)}
              className="surface-solid rounded-xl px-4 py-3 text-left text-xs leading-relaxed text-zinc-300 transition-colors hover:border-accent/40 hover:bg-surface-elevated hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-accent-soft cursor-pointer"
            >
              {prompt}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface CopilotComposerProps {
  composerRef: RefObject<HTMLTextAreaElement | null>;
  inputText: string;
  isStreaming: boolean;
  onChange: (value: string) => void;
  onSubmit: (prompt: string) => void;
}

export function CopilotComposer({
  composerRef,
  inputText,
  isStreaming,
  onChange,
  onSubmit,
}: CopilotComposerProps) {
  const { t } = useI18n();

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
  }, [composerRef, inputText]);

  const handleSubmitForm = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit(inputText);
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

  return (
    <div className="shrink-0 bg-gradient-to-t from-canvas via-canvas/90 to-transparent px-4 pb-4 pt-2">
      <form onSubmit={handleSubmitForm} className="mx-auto w-full max-w-3xl">
        <label htmlFor="copilot-chat-input" className="sr-only">
          {t('copilot.composer.label', { copilotName: COPILOT_NAME })}
        </label>
        <div className="glass-panel-strong flex items-end gap-2 rounded-2xl border-white/12 px-3.5 py-2.5 transition-colors focus-within:border-accent/50">
          <textarea
            ref={composerRef}
            id="copilot-chat-input"
            name="message"
            rows={1}
            value={inputText}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isStreaming}
            placeholder={t('copilot.composer.placeholder')}
            className="copilot-composer-input resize-none overflow-y-auto bg-transparent py-1 text-base sm:text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isStreaming || !inputText.trim()}
            aria-label={t('copilot.composer.sendAria')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-accent text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-soft disabled:cursor-not-allowed disabled:border-transparent disabled:bg-white/[0.08] disabled:text-zinc-500 disabled:shadow-none cursor-pointer"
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
  );
}
