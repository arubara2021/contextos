import { Icon } from "../shared/Icon";
import { useThemeContext } from "../../contexts/ThemeContext";
import type { ThemePreference } from "../../hooks/useTheme";
import { cn } from "../../lib/utils";

const ROOMS: Array<{
  value: ThemePreference;
  name: string;
  blurb: string;
  tone: string;
}> = [
  {
    value: "light",
    name: "Reading Room",
    blurb: "Warm rag paper, ink, and verdigris cloth.",
    tone: "is-light",
  },
  {
    value: "dark",
    name: "After Hours",
    blurb: "Bottle-green dusk lit by lamp brass.",
    tone: "is-dark",
  },
  {
    value: "system",
    name: "Follow the room",
    blurb: "Mirror your device's light or dark setting.",
    tone: "is-system",
  },
];

const SWATCHES = [
  { label: "Paper", color: "var(--bg-canvas)" },
  { label: "Sheet", color: "var(--bg-elevated)" },
  { label: "Ink", color: "var(--text-primary)" },
  { label: "Brand", color: "var(--brand-primary)" },
  { label: "Accent", color: "var(--accent-refined)" },
];

export function AppearanceSettings() {
  const { preference, theme, setTheme } = useThemeContext();
  const activeRoom = ROOMS.find((room) => room.value === preference);
  const resolvedName = theme === "dark" ? "After Hours" : "Reading Room";

  return (
    <section className="set-sheet">
      <div className="set-sheet-head">
        <div className="set-sheet-id">
          <span className="set-seal">
            <Icon name="spark" size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="set-sheet-title">Appearance</h2>
            <p className="set-sheet-sub">
              Surface palette and contrast mode
            </p>
          </div>
        </div>
        <div className="set-head-tools">
          <span className="set-head-note">
            <strong>Reading Room &amp; After Hours</strong>
            Saved on this device
          </span>
        </div>
      </div>

      <div className="set-sheet-body is-single">
        <div className="set-main">
          <div role="group" aria-label="Reading atmosphere" className="set-rooms">
            {ROOMS.map((room) => {
              const isActive = preference === room.value;
              return (
                <button
                  key={room.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setTheme(room.value)}
                  className={cn("set-room", room.tone, isActive && "is-active")}
                >
                  <span className="set-room-preview" aria-hidden="true">
                    <span className="set-room-bar">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="set-room-line is-title" />
                    <span className="set-room-line" />
                    <span className="set-room-line is-short" />
                    <span className="set-room-lamp" />
                  </span>
                  <span className="set-room-name">
                    {room.name}
                    <span className="set-room-radio" aria-hidden="true" />
                  </span>
                  <span className="set-room-blurb">{room.blurb}</span>
                </button>
              );
            })}
          </div>

          <div className="set-palette-link">
            <div className="set-palette-head">
              <span className="set-palette-title">
                The lamplit palette
              </span>
              <span className="set-palette-note">
                Showing <em>{resolvedName}</em>
                {preference === "system"
                  ? " · following device"
                  : activeRoom
                    ? " · saved"
                    : ""}
              </span>
            </div>
            <div className="set-swatches">
              {SWATCHES.map((swatch) => (
                <span key={swatch.label} className="set-swatch">
                  <span
                    className="set-swatch-chip"
                    style={{ background: swatch.color }}
                    aria-hidden="true"
                  />
                  <span className="set-swatch-name">{swatch.label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
