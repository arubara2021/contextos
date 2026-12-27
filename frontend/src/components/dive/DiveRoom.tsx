export function DiveRoom() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      <svg
        className="hidden h-full w-full md:block"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
      >
        <path
          d="M-60 610 C 240 520, 440 690, 720 570 S 1080 470, 1280 545"
          stroke="currentColor"
          className="text-[#8C652D]/15 dark:text-[#C8A97E]/10"
          strokeWidth="1"
          fill="none"
        />
        <path
          d="M-50 215 C 250 305, 510 145, 815 245 S 1140 315, 1260 230"
          stroke="currentColor"
          className="text-[#03122B]/10 dark:text-[#E2D1BD]/10"
          strokeWidth="1"
          strokeDasharray="4 10"
          fill="none"
        />
        <path
          d="M-40 430 C 290 385, 620 475, 920 398 S 1170 352, 1260 390"
          stroke="currentColor"
          className="text-[#8C652D]/10 dark:text-[#C8A97E]/10"
          strokeWidth="1"
          fill="none"
        />
        <circle
          cx="720"
          cy="570"
          r="2.5"
          className="fill-[#8C652D]/35 dark:fill-[#C8A97E]/30"
        />
        <circle
          cx="815"
          cy="245"
          r="2"
          className="fill-[#03122B]/20 dark:fill-[#E2D1BD]/20"
        />
        <circle
          cx="920"
          cy="398"
          r="2"
          className="fill-[#8C652D]/25 dark:fill-[#C8A97E]/25"
        />
      </svg>

      <div
        className="absolute inset-0 md:hidden"
        style={{
          background:
            "radial-gradient(ellipse 90% 45% at 50% 0%, rgba(140, 101, 45, 0.05), transparent 70%)",
        }}
      />
    </div>
  );
}
