import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "../shared/Icon";
import { cn } from "../../lib/utils";

interface MessageInputProps {
  onSend: (text: string) => void;
  disabled: boolean;
}

export function MessageInput({ onSend, disabled }: MessageInputProps) {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const coarse =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches;
    if (!coarse) textareaRef.current?.focus();
  }, []);

  const autosize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  };

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText("");
    requestAnimationFrame(autosize);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const hasText = text.trim().length > 0;
  const canSend = hasText && !disabled;

  return (
    <div
      className="mx-auto flex w-full max-w-[780px] items-end gap-2 rounded-[18px] border border-[#03122B]/20 bg-white p-2 pl-4 transition-[border-color,box-shadow] duration-150 focus-within:border-[#8C652D]/60 focus-within:ring-2 focus-within:ring-[#8C652D]/15 dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:focus-within:border-[#C8A97E]/60 dark:focus-within:ring-[#C8A97E]/15 md:gap-2.5 md:p-2.5 md:pl-4"
      style={{ boxShadow: "var(--dive-shadow-composer)" }}
    >
      <textarea
        ref={textareaRef}
        rows={1}
        value={text}
        placeholder={disabled ? "Reaching into memory…" : "Ask your archive…"}
        aria-label="Message"
        aria-busy={disabled}
        inputMode="text"
        enterKeyHint="send"
        autoComplete="off"
        autoCapitalize="sentences"
        onChange={(event) => {
          setText(event.target.value);
          autosize();
        }}
        onKeyDown={handleKeyDown}
        className="max-h-[168px] min-h-[24px] flex-1 resize-none border-none bg-transparent py-2 text-[16px] leading-relaxed text-[#03122B] outline-none placeholder:text-[#525B6C] dark:text-[#F4EFE6] dark:placeholder:text-[#9E9487] md:text-[15px]"
      />
      <button
        type="button"
        onClick={submit}
        disabled={!canSend}
        aria-label={
          disabled ? "ContextOS is reaching into memory" : "Send message"
        }
        title={disabled ? "Reaching…" : "Send"}
        className={cn(
          "grid h-10 w-10 flex-none place-items-center rounded-[12px] border transition-[transform,background-color,color,opacity] duration-150 ease-out-expo touch-manipulation md:h-9 md:w-9",
          canSend
            ? "border-[#03122B] bg-[#03122B] text-[#FAF6EF] active:scale-[0.95] hover:opacity-90 dark:border-[#F4EFE6] dark:bg-[#F4EFE6] dark:text-[#020D24]"
            : "border-[#03122B]/15 bg-[#03122B]/10 text-[#525B6C] dark:border-[#E2D1BD]/15 dark:bg-[#F4EFE6]/10 dark:text-[#9E9487]"
        )}
      >
        <Icon name="send" size={16} />
      </button>
    </div>
  );
}
