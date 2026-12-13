import { ArrowUp, Loader2, Sparkles } from 'lucide-react';
import { useEffect, type FormEvent, type KeyboardEvent, type RefObject } from 'react';

const QUICK_PROMPTS = [
  'Cek seluruh alert dan anomali jaringan aktif saat ini',
  'Analisa pelanggan dengan redaman optik tinggi atau LOS',
  'Siapa saja pelanggan yang telat bayar atau terisolir bulan ini?',
  'Buatkan ringkasan kesehatan jaringan FTTH dan status billing hari ini',
];

export function CopilotEmptyState({
  onSelectPrompt,
}: {
  onSelectPrompt: (prompt: string) => void;
}) {
  return (
    <div className="my-auto flex flex-col items-center justify-center py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10 text-sky-400 shadow-sm">
        <Sparkles className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-xl font-bold tracking-tight text-slate-100">
        RAIHANEX AI Copilot
      </h2>
      <p className="mt-1.5 text-sm text-slate-400">
        Partner analisa FTTH, billing pelanggan, dan persetujuan tindakan NOC
      </p>

      <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onSelectPrompt(prompt)}
            className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-left text-xs leading-relaxed text-slate-300 transition-colors hover:border-sky-500/40 hover:bg-slate-900 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-sky-500 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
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
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isStreaming}
            placeholder="Diskusikan kondisi pelanggan, cek tunggakan, atau ajukan tindakan NOC..."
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
  );
}
