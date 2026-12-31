import { useDemo } from "../../hooks/useDemo";
import { Icon } from "../shared/Icon";
import { cn } from "../../lib/utils";

export function DemoBanner() {
  const { isDemoActive, formattedRemaining, bannerHidden, hideBanner } = useDemo();
  if (!isDemoActive || bannerHidden) return null;

  const isUrgent = formattedRemaining.startsWith("0");

  return (
    <div className="demo-banner-wrap">
      <div className={cn("demo-pill", isUrgent && "is-urgent")} role="status">
        <span className="demo-dot" aria-hidden="true" />
        <span className="demo-label">Sandbox</span>
        <span className="demo-time">{formattedRemaining}</span>
        <span className="demo-note">temporary session</span>

        <button
          type="button"
          onClick={hideBanner}
          className="demo-close"
          aria-label="Hide sandbox banner"
        >
          <Icon name="close" size={11} />
        </button>
      </div>
    </div>
  );
}
