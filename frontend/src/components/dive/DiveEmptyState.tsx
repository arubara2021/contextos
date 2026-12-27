import { Link } from "react-router-dom";
import { Icon, type IconName } from "../shared/Icon";
import { ROUTES } from "../../constants";

interface Suggestion {
  category: string;
  icon: IconName;
  text: string;
}

const SUGGESTIONS: Suggestion[] = [
  { category: "Recall", icon: "history", text: "What have I learned about this project?" },
  { category: "Synthesize", icon: "layers", text: "Summarize my recent documents" },
  { category: "Decay", icon: "spark", text: "What's fading from my memory?" },
  { category: "Connect", icon: "cortex", text: "Connect the dots between my notes" },
];

const EMPTY_ARCHIVE_SUGGESTIONS: Suggestion[] = [
  { category: "Orient", icon: "spark", text: "What can you do?" },
  { category: "Learn", icon: "layers", text: "How does memory decay work?" },
];

function greetingForHour(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

interface DiveEmptyStateProps {
  userName: string | null;
  archiveIsEmpty: boolean;
  archiveDistilling: boolean;
  documentCount: number;
  resumeTitle: string | null;
  onResume: () => void;
  onPick: (text: string) => void;
}

function SuggestionButton({
  suggestion,
  onPick,
}: {
  suggestion: Suggestion;
  onPick: (text: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(suggestion.text)}
      className="group flex min-h-[70px] w-full items-center gap-3.5 rounded-[14px] border border-[#03122B]/15 bg-white px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(3,18,43,0.04),0_8px_22px_-16px_rgba(3,18,43,0.2)] transition-[transform,border-color,background-color] duration-150 ease-out-expo active:scale-[0.985] touch-manipulation hover:border-[#8C652D]/40 hover:bg-[#FCF9F4] dark:border-[#E2D1BD]/15 dark:bg-[#0A1D3A] dark:shadow-[0_1px_2px_rgba(0,4,14,0.3),0_10px_24px_-16px_rgba(0,4,14,0.75)] dark:hover:border-[#C8A97E]/40 dark:hover:bg-[#0F2547]"
    >
      <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-[#8C652D]/20 bg-[#8C652D]/10 text-[#8C652D] dark:border-[#C8A97E]/25 dark:bg-[#C8A97E]/15 dark:text-[#C8A97E]">
        <Icon name={suggestion.icon} size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-medium text-[#8C652D] dark:text-[#C8A97E]">
          {suggestion.category}
        </span>
        <span className="mt-0.5 block text-[13.5px] font-medium leading-snug text-[#03122B] dark:text-[#F4EFE6]">
          {suggestion.text}
        </span>
      </span>
      <Icon
        name="chevron"
        size={14}
        className="flex-none -rotate-90 text-[#525B6C] transition-[transform,color] duration-150 ease-out-expo md:group-hover:translate-x-0.5 group-hover:text-[#8C652D] dark:text-[#9E9487] dark:group-hover:text-[#C8A97E]"
      />
    </button>
  );
}

export function DiveEmptyState({
  userName,
  archiveIsEmpty,
  archiveDistilling,
  documentCount,
  resumeTitle,
  onResume,
  onPick,
}: DiveEmptyStateProps) {
  const greet = greetingForHour();

  return (
    <div className="mx-auto my-auto w-full max-w-[740px] px-1 py-6 text-left md:py-10 md:text-center">
      <p className="font-display text-[clamp(17px,2vw,21px)] font-normal text-[#344156] dark:text-[#C8BFAE]">
        {greet}
        {userName ? `, ${userName}` : ""}.
      </p>

      {archiveIsEmpty ? (
        <>
          <h1 className="mt-2 font-display text-[clamp(30px,5vw,52px)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#03122B] text-balance dark:text-[#F4EFE6]">
            Nothing remembered yet.
          </h1>
          <p className="mt-3.5 max-w-[50ch] text-[15px] leading-relaxed text-[#344156] dark:text-[#C8BFAE] md:mx-auto">
            Your archive is empty. Upload your first document and it is
            distilled once into memories every future question can reach.
          </p>

          <Link
            to={ROUTES.archive}
            className="mt-7 inline-flex items-center gap-3 rounded-full border border-[#03122B]/15 bg-[#03122B] px-4 py-2.5 text-[#FAF6EF] shadow-[0_10px_24px_-14px_rgba(3,18,43,0.45)] transition-[transform,opacity] duration-150 ease-out-expo hover:opacity-90 active:scale-[0.98] dark:border-[#E2D1BD]/20 dark:bg-[#F4EFE6] dark:text-[#020D24]"
          >
            <Icon name="upload" size={15} />
            <span className="text-[13.5px] font-medium">
              Upload your first document
            </span>
            <Icon name="chevron" size={13} className="-rotate-90 opacity-75" />
          </Link>

          <p className="mt-7 text-[12.5px] text-[#525B6C] dark:text-[#9E9487]">
            Or ask a general question while you decide
          </p>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
            {EMPTY_ARCHIVE_SUGGESTIONS.map((suggestion) => (
              <SuggestionButton
                key={suggestion.text}
                suggestion={suggestion}
                onPick={onPick}
              />
            ))}
          </div>
        </>
      ) : archiveDistilling ? (
        <>
          <h1 className="mt-2 font-display text-[clamp(30px,5vw,52px)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#03122B] text-balance dark:text-[#F4EFE6]">
            Distilling in motion.
          </h1>
          <p className="mt-3.5 max-w-[50ch] text-[15px] leading-relaxed text-[#344156] dark:text-[#C8BFAE] md:mx-auto">
            {documentCount === 1
              ? "Your document is still being distilled into memories."
              : `${documentCount} documents are still being distilled into memories.`}{" "}
            The first traces appear once extraction finishes.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3 md:justify-center">
            <Link
              to={ROUTES.archive}
              className="inline-flex items-center gap-2.5 rounded-full bg-[#03122B] px-5 py-2.5 text-[13.5px] font-medium text-[#FAF6EF] shadow-[0_10px_24px_-14px_rgba(3,18,43,0.45)] transition-[transform,opacity] duration-150 ease-out-expo hover:opacity-90 active:scale-[0.98] dark:bg-[#F4EFE6] dark:text-[#020D24]"
            >
              <Icon name="spark" size={14} />
              <span>Open the Archive</span>
            </Link>

            {resumeTitle && (
              <button
                type="button"
                onClick={onResume}
                className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#03122B]/15 bg-white px-4 py-2.5 text-left text-[13px] transition-colors hover:border-[#8C652D]/40 dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:hover:border-[#C8A97E]/40"
              >
                <Icon
                  name="history"
                  size={14}
                  className="flex-none text-[#8C652D] dark:text-[#C8A97E]"
                />
                <span className="text-[#525B6C] dark:text-[#9E9487]">Resume</span>
                <span className="max-w-[200px] truncate font-medium text-[#03122B] dark:text-[#F4EFE6]">
                  {resumeTitle}
                </span>
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <h1 className="mt-2 font-display text-[clamp(30px,5vw,52px)] font-semibold leading-[1.06] tracking-[-0.03em] text-[#03122B] text-balance dark:text-[#F4EFE6]">
            What shall we remember?
          </h1>
          <p className="mt-3.5 max-w-[50ch] text-[15px] leading-relaxed text-[#344156] dark:text-[#C8BFAE] md:mx-auto">
            Every question sweeps vector, text, and graph in parallel and cites
            the memories that shaped each answer.
          </p>

          {resumeTitle && (
            <div className="mt-6 flex md:justify-center">
              <button
                type="button"
                onClick={onResume}
                className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-[#03122B]/15 bg-white px-4 py-2 shadow-[0_1px_2px_rgba(3,18,43,0.04),0_8px_20px_-14px_rgba(3,18,43,0.22)] transition-[transform,border-color,background-color] duration-150 ease-out-expo hover:border-[#8C652D]/40 hover:bg-[#FCF9F4] active:scale-[0.98] touch-manipulation dark:border-[#E2D1BD]/20 dark:bg-[#0A1D3A] dark:hover:border-[#C8A97E]/40 dark:hover:bg-[#0F2547]"
              >
                <Icon
                  name="history"
                  size={13}
                  className="flex-none text-[#8C652D] dark:text-[#C8A97E]"
                />
                <span className="text-[12.5px] font-medium text-[#525B6C] dark:text-[#9E9487]">
                  Resume
                </span>
                <span className="max-w-[220px] truncate text-[13px] font-medium text-[#03122B] dark:text-[#F4EFE6]">
                  {resumeTitle}
                </span>
              </button>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 md:mt-7">
            {SUGGESTIONS.map((suggestion) => (
              <SuggestionButton
                key={suggestion.text}
                suggestion={suggestion}
                onPick={onPick}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
