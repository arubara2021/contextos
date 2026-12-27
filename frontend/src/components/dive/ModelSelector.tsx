import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { Icon } from "../shared/Icon";
import { useIsMobile } from "../../hooks/useMediaQuery";
import { EASE_CINEMATIC, SPRING_SHEET } from "../shared/MotionPrimitives";
import type { ModelInfo } from "../../types";
import { cn } from "../../lib/utils";

interface ModelSelectorProps {
  models: ModelInfo[];
  activeKey: string | undefined;
  defaultKey: string | undefined;
  offline?: boolean;
  loading?: boolean;
  onSelect: (key: string) => void;
}

export function ModelSelector({
  models,
  activeKey,
  defaultKey,
  offline = false,
  loading = false,
  onSelect,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const isMobile = useIsMobile();
  const reduced = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const active =
    models.find((model) => model.key === (activeKey ?? defaultKey)) ??
    models[0];
  const empty = models.length === 0;
  const isOffline = empty && offline;
  const isConnecting = empty && !offline && loading;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open || isMobile) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && rootRef.current && !rootRef.current.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, isMobile]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (!isMobile) return;
    if (info.offset.y > 100 || info.velocity.y > 400) {
      setOpen(false);
    }
  };

  const label = empty
    ? isOffline
      ? "Engine offline"
      : isConnecting
        ? "Connecting"
        : "No engines"
    : active?.displayName ?? "Model";
  const compactLabel = label.replace(/^Amazon\s+/i, "");

  const listContent = empty ? (
    <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
      <span
        className={cn(
          "grid h-10 w-10 place-items-center rounded-[12px] border",
          isOffline
            ? "border-[#B4233C]/30 bg-[#B4233C]/10 text-[#B4233C] dark:border-[#F28496]/35 dark:bg-[#F28496]/10 dark:text-[#F28496]"
            : "border-[#03122B]/15 bg-[#F4EEE4] text-[#344156] dark:border-[#E2D1BD]/15 dark:bg-[#0F2547] dark:text-[#C8BFAE]"
        )}
      >
        <Icon name={isOffline ? "refresh" : "spark"} size={16} />
      </span>
      <p className="text-[13.5px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
        {isOffline
          ? "No engines reachable"
          : isConnecting
            ? "Reaching the archive"
            : "No engines configured"}
      </p>
      <p className="max-w-[240px] text-[12.5px] leading-relaxed text-[#344156] dark:text-[#C8BFAE]">
        {isOffline
          ? "The backend is offline or still booting. Real engines appear the moment it answers."
          : isConnecting
            ? "Waiting for the backend to answer with its live model list."
            : "The backend answered but exposed no chat models."}
      </p>
    </div>
  ) : (
    <div className="divide-y divide-[#03122B]/10 dark:divide-[#E2D1BD]/10">
      {models.map((model) => {
        const selected = model.key === (activeKey ?? defaultKey);
        const isDefault = model.key === defaultKey;
        return (
          <button
            key={model.key}
            type="button"
            role="option"
            aria-selected={selected}
            className={cn(
              "flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left transition-colors touch-manipulation",
              selected
                ? "bg-[#8C652D]/10 dark:bg-[#C8A97E]/15"
                : "hover:bg-[#F7F2EA] dark:hover:bg-[#0F2547]"
            )}
            onClick={() => {
              onSelect(model.key);
              setOpen(false);
            }}
          >
            <span
              className={cn(
                "h-2 w-2 flex-none rounded-full",
                selected
                  ? "bg-[#8C652D] dark:bg-[#C8A97E]"
                  : "bg-[#03122B]/20 dark:bg-[#E2D1BD]/25"
              )}
            />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "truncate text-[13.5px] font-medium",
                    selected
                      ? "text-[#03122B] dark:text-[#F4EFE6]"
                      : "text-[#344156] dark:text-[#C8BFAE]"
                  )}
                >
                  {model.displayName}
                </span>
                {isDefault && (
                  <span className="rounded-full border border-[#03122B]/15 bg-[#F7F2EA] px-2 py-0.5 text-[11px] font-medium text-[#525B6C] dark:border-[#E2D1BD]/20 dark:bg-[#051329] dark:text-[#9E9487]">
                    Default
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[12px] text-[#525B6C] tabular-nums dark:text-[#9E9487]">
                {model.provider} · {model.maxTokens.toLocaleString()} tok
              </span>
            </span>
            {selected && (
              <Icon
                name="check"
                size={14}
                className="flex-none text-[#8C652D] dark:text-[#C8A97E]"
              />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-2.5 text-[12px] font-medium transition-[transform,border-color,background-color] duration-150 ease-out-expo active:scale-[0.97] touch-manipulation md:gap-2 md:px-3 md:text-[12.5px]",
          open
            ? "border-[#8C652D]/45 bg-[#8C652D]/10 text-[#03122B] dark:border-[#C8A97E]/45 dark:bg-[#C8A97E]/15 dark:text-[#F4EFE6]"
            : "border-[#03122B]/15 bg-white text-[#03122B] hover:border-[#8C652D]/35 hover:bg-[#FCF9F4] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:text-[#F4EFE6] dark:hover:border-[#C8A97E]/35 dark:hover:bg-[#0F2547]"
        )}
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Choose model"
        title="Reasoning engine"
      >
        <span
          className={cn(
            "hidden h-1.5 w-1.5 flex-none rounded-full sm:inline-block",
            isOffline
              ? "bg-[#B4233C] dark:bg-[#F28496]"
              : isConnecting
                ? "bg-[#525B6C] dark:bg-[#9E9487]"
                : "bg-[#8C652D] dark:bg-[#C8A97E]"
          )}
        />
        <span
          className={cn(
            "max-w-[92px] truncate sm:hidden",
            isOffline && "text-[#B4233C] dark:text-[#F28496]"
          )}
        >
          {compactLabel}
        </span>
        <span
          className={cn(
            "hidden max-w-[160px] truncate sm:inline",
            isOffline && "text-[#B4233C] dark:text-[#F28496]"
          )}
        >
          {label}
        </span>
        <Icon
          name="chevron"
          size={12}
          className={cn(
            "flex-none text-[#525B6C] transition-transform duration-150 dark:text-[#9E9487]",
            open && "rotate-180 text-[#8C652D] dark:text-[#C8A97E]"
          )}
        />
      </button>

      <AnimatePresence>
        {open && !isMobile && (
          <motion.div
            key="model-desktop-menu"
            role="listbox"
            aria-label="Available models"
            initial={
              reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }
            }
            style={{ transformOrigin: "top right" }}
            transition={{ duration: reduced ? 0.08 : 0.16, ease: EASE_CINEMATIC }}
            className="absolute right-0 top-[calc(100%+8px)] z-[62] flex max-h-[min(440px,62vh)] w-[290px] flex-col overflow-hidden rounded-[14px] border border-[#03122B]/15 bg-white shadow-[0_18px_42px_-16px_rgba(3,18,43,0.28)] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:shadow-[0_20px_48px_-14px_rgba(0,4,14,0.85)]"
          >
            <p className="border-b border-[#03122B]/10 px-4 py-2.5 text-[12px] font-medium text-[#525B6C] dark:border-[#E2D1BD]/10 dark:text-[#9E9487]">
              Reasoning engine
            </p>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {listContent}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && isMobile && (
              <motion.div
                key="model-sheet-scrim"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.08 : 0.18, ease: EASE_CINEMATIC }}
                className="fixed inset-0 z-[68] bg-[#020D24]/45 dark:bg-black/60"
                onClick={() => setOpen(false)}
                aria-hidden="true"
              />
            )}

            {open && isMobile && (
              <motion.div
                key="model-mobile-sheet"
                role="listbox"
                aria-label="Available models"
                data-dock-blocked="true"
                initial={reduced ? { opacity: 0 } : { y: "100%" }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduced ? { opacity: 0 } : { y: "100%" }}
                transition={reduced ? { duration: 0.08 } : SPRING_SHEET}
                drag={reduced ? false : "y"}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.06, bottom: 0.45 }}
                onDragEnd={handleDragEnd}
                className="fixed inset-x-0 bottom-0 z-[70] flex max-h-[72vh] flex-col overflow-hidden rounded-t-[22px] border-t border-[#03122B]/15 bg-white pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-18px_40px_-16px_rgba(3,18,43,0.32)] dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A]"
              >
                <div className="flex flex-none cursor-grab justify-center pb-1 pt-2.5 active:cursor-grabbing">
                  <span
                    className="h-1 w-10 rounded-full bg-[#03122B]/20 dark:bg-[#E2D1BD]/25"
                    aria-hidden="true"
                  />
                </div>
                <div className="flex items-center justify-between border-b border-[#03122B]/10 px-4 py-2.5 dark:border-[#E2D1BD]/10">
                  <p className="text-[13px] font-semibold text-[#03122B] dark:text-[#F4EFE6]">
                    Reasoning engine
                  </p>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="grid h-9 w-9 place-items-center rounded-[10px] text-[#344156] active:scale-[0.95] dark:text-[#C8BFAE]"
                    aria-label="Close model selector"
                  >
                    <Icon name="close" size={15} />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  {listContent}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
