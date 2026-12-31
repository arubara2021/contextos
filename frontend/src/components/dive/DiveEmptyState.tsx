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
  memoryCount?: number;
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
      className="dive-prompt"
    >
      <span className="dive-prompt-icon">
        <Icon name={suggestion.icon} size={16} />
      </span>
      <span className="dive-prompt-body">
        <span className="dive-prompt-cat">{suggestion.category}</span>
        <span className="dive-prompt-text">{suggestion.text}</span>
      </span>
      <Icon name="chevron" size={14} className="dive-prompt-arrow" />
    </button>
  );
}

export function DiveEmptyState({
  userName,
  memoryCount = 0,
  archiveIsEmpty,
  archiveDistilling,
  documentCount,
  resumeTitle,
  onResume,
  onPick,
}: DiveEmptyStateProps) {
  const greet = greetingForHour();

  return (
    <div className="dive-empty">
      <div>
        <p className="dive-empty-greet">
          {greet}
          {userName ? `, ${userName}` : ""}.
        </p>

        {archiveIsEmpty ? (
          <>
            <h1 className="dive-empty-title">
              Nothing remembered <em>yet.</em>
            </h1>
            <p className="dive-empty-deck">
              Your archive is empty. Upload your first document and it is
              distilled once into memories every future question can reach.
            </p>
            <div className="dive-empty-cta-row">
              <Link to={ROUTES.archive} className="dive-cta">
                <Icon name="upload" size={15} />
                <span>Upload your first document</span>
                <Icon
                  name="chevron"
                  size={13}
                  className="dive-cta-chevron"
                />
              </Link>
            </div>
            <p className="dive-empty-note">
              Or ask a general question while you decide
            </p>
          </>
        ) : archiveDistilling ? (
          <>
            <h1 className="dive-empty-title">
              Distilling <em>in motion.</em>
            </h1>
            <p className="dive-empty-deck">
              {documentCount === 1
                ? "Your document is still being distilled into memories."
                : `${documentCount} documents are still being distilled into memories.`}{" "}
              The first traces appear once extraction finishes.
            </p>
            <div className="dive-empty-cta-row">
              <Link to={ROUTES.archive} className="dive-cta">
                <Icon name="spark" size={14} />
                <span>Open the Archive</span>
              </Link>
              {resumeTitle && (
                <button
                  type="button"
                  onClick={onResume}
                  className="dive-resume"
                >
                  <Icon
                    name="history"
                    size={14}
                    className="dive-resume-icon"
                  />
                  <span className="dive-resume-label">Resume</span>
                  <span className="dive-resume-title">{resumeTitle}</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <h1 className="dive-empty-title">
              What shall we <em>remember?</em>
            </h1>
            <p className="dive-empty-deck">
              Every question sweeps vector, text, and graph in parallel and
              cites the memories that shaped each answer.
            </p>
            {(memoryCount > 0 || documentCount > 0) && (
              <p className="dive-empty-corpus">
                {memoryCount.toLocaleString()}{" "}
                {memoryCount === 1 ? "memory" : "memories"} · {documentCount}{" "}
                {documentCount === 1 ? "document" : "documents"} in the archive
              </p>
            )}
            {resumeTitle && (
              <button type="button" onClick={onResume} className="dive-resume">
                <Icon
                  name="history"
                  size={14}
                  className="dive-resume-icon"
                />
                <span className="dive-resume-label">Resume</span>
                <span className="dive-resume-title">{resumeTitle}</span>
              </button>
            )}
          </>
        )}
      </div>

      {archiveIsEmpty ? (
        <div className="dive-prompts">
          {EMPTY_ARCHIVE_SUGGESTIONS.map((suggestion) => (
            <SuggestionButton
              key={suggestion.text}
              suggestion={suggestion}
              onPick={onPick}
            />
          ))}
        </div>
      ) : !archiveDistilling ? (
        <div className="dive-prompts">
          {SUGGESTIONS.map((suggestion) => (
            <SuggestionButton
              key={suggestion.text}
              suggestion={suggestion}
              onPick={onPick}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
