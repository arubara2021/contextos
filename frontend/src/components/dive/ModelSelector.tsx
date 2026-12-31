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
    <div className="dive-model-empty">
      <span
        className={cn(
          "dive-model-empty-icon",
          isOffline && "is-offline"
        )}
      >
        <Icon name={isOffline ? "refresh" : "spark"} size={16} />
      </span>
      <p className="dive-model-empty-title">
        {isOffline
          ? "No engines reachable"
          : isConnecting
            ? "Reaching the archive"
            : "No engines configured"}
      </p>
      <p className="dive-model-empty-text">
        {isOffline
          ? "The backend is offline or still booting. Real engines appear the moment it answers."
          : isConnecting
            ? "Waiting for the backend to answer with its live model list."
            : "The backend answered but exposed no chat models."}
      </p>
    </div>
  ) : (
    <div className="dive-model-list">
      {models.map((model) => {
        const selected = model.key === (activeKey ?? defaultKey);
        const isDefault = model.key === defaultKey;
        return (
          <button
            key={model.key}
            type="button"
            role="option"
            aria-selected={selected}
            className={cn("dive-model-opt", selected && "is-selected")}
            onClick={() => {
              onSelect(model.key);
              setOpen(false);
            }}
          >
            <span className="dive-model-dot-opt" aria-hidden="true" />
            <span className="dive-model-opt-body">
              <span className="dive-model-opt-row">
                <span className="dive-model-opt-name">{model.displayName}</span>
                {isDefault && (
                  <span className="dive-model-default">Default</span>
                )}
              </span>
              <span className="dive-model-opt-sub">
                {model.provider} · {model.maxTokens.toLocaleString()} tok
              </span>
            </span>
            {selected && (
              <Icon name="check" size={14} className="dive-model-check" />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={cn("dive-model", open && "is-open")} ref={rootRef}>
      <button
        type="button"
        className="dive-model-btn"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Choose model"
        title="Reasoning engine"
      >
        <span
          className={cn(
            "dive-model-dot",
            isOffline
              ? "is-offline"
              : isConnecting
                ? "is-connecting"
                : null
          )}
          aria-hidden="true"
        />
        <span
          className={cn(
            "dive-model-name dive-model-short",
            isOffline && "is-offline"
          )}
        >
          {compactLabel}
        </span>
        <span
          className={cn(
            "dive-model-name dive-model-long",
            isOffline && "is-offline"
          )}
        >
          {label}
        </span>
        <Icon name="chevron" size={12} className="dive-model-chevron" />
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
            className="dive-model-menu"
          >
            <p className="dive-model-menu-head">Reasoning engine</p>
            {listContent}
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
                transition={{
                  duration: reduced ? 0.08 : 0.18,
                  ease: EASE_CINEMATIC,
                }}
                className="dive-sheet-scrim"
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
                className="dive-sheet"
              >
                <div className="dive-sheet-grabber" aria-hidden="true">
                  <span />
                </div>
                <div className="dive-sheet-head">
                  <p className="dive-sheet-title">Reasoning engine</p>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="dive-sheet-close"
                    aria-label="Close model selector"
                  >
                    <Icon name="close" size={15} />
                  </button>
                </div>
                <div className="dive-sheet-body">{listContent}</div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
