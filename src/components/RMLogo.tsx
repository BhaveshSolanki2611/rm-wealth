import Link from "next/link";

export function RMLogo({
  href = "/",
  compact = false,
}: {
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-purple-700 to-amber-500 p-[1.5px] shadow-[0_0_20px_rgba(139,92,246,0.35)] transition-transform duration-300 group-hover:scale-105">
        <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-[#090913]">
          <svg
            viewBox="0 0 32 32"
            className="h-5 w-5"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M6 23V9H14.5C17.2 9 19 10.6 19 13.2C19 15.6 17.5 17 15.2 17.4L19.5 23H15.8L12 17.8H9.2V23H6Z"
              fill="url(#rmGrad1)"
            />
            <path
              d="M17.5 23L21.5 9H25.2L26 23H22.9L22.5 15.2L20.1 23H17.5Z"
              fill="url(#rmGrad2)"
            />
            <defs>
              <linearGradient id="rmGrad1" x1="6" y1="9" x2="19.5" y2="23" gradientUnits="userSpaceOnUse">
                <stop stopColor="#A78BFA" />
                <stop offset="1" stopColor="#F59E0B" />
              </linearGradient>
              <linearGradient id="rmGrad2" x1="17.5" y1="9" x2="26" y2="23" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FBBF24" />
                <stop offset="1" stopColor="#8B5CF6" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-base font-extrabold tracking-tight text-white">
            RM <span className="bg-gradient-to-r from-violet-400 to-amber-300 bg-clip-text text-transparent">WEALTH</span>
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
            Perpetual Terminal
          </span>
        </div>
      )}
    </Link>
  );
}
