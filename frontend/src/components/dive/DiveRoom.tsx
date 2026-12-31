export function DiveRoom() {
  return (
    <div className="dive-room" aria-hidden="true">
      <div className="dive-room-lamp" />
      <svg
        className="dive-room-threads"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
      >
        <path
          className="thread-a"
          d="M-60 610 C 240 520, 440 690, 720 570 S 1080 470, 1280 545"
          stroke="currentColor"
          strokeWidth="1"
          fill="none"
        />
        <path
          className="thread-b"
          d="M-50 215 C 250 305, 510 145, 815 245 S 1140 315, 1260 230"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 10"
          fill="none"
        />
        <path
          className="thread-b"
          d="M-40 430 C 290 385, 620 475, 920 398 S 1170 352, 1260 390"
          stroke="currentColor"
          strokeWidth="1"
          fill="none"
        />
        <circle
          className="thread-dot"
          cx="720"
          cy="570"
          r="2.5"
          fill="currentColor"
        />
        <circle
          className="thread-dot"
          cx="815"
          cy="245"
          r="2"
          fill="currentColor"
        />
        <circle
          className="thread-dot"
          cx="920"
          cy="398"
          r="2"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}
