import { cn } from "@/lib/utils";

/** House + checkmark — VistorIA brand mark */
function BrandIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* House fill */}
      <path
        d="M4 15L16 4L28 15V27C28 27.55 27.55 28 27 28H20V22H12V28H5C4.45 28 4 27.55 4 27V15Z"
        fill="currentColor"
        opacity="0.18"
      />
      {/* House outline */}
      <path
        d="M4 15L16 4L28 15V27C28 27.55 27.55 28 27 28H20V22H12V28H5C4.45 28 4 27.55 4 27V15Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Checkmark — IA verification */}
      <path
        d="M11 18L14.5 21.5L21 14"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({
  className,
  textClassName,
  showText = true,
  inverted = false,
}: {
  className?: string;
  textClassName?: string;
  showText?: boolean;
  /** Use on dark backgrounds (sidebar) */
  inverted?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-xl shadow-sm",
          inverted ? "bg-white/15 text-white" : "bg-primary text-primary-foreground"
        )}
      >
        <BrandIcon className="h-5 w-5" />
      </span>
      {showText ? (
        <span
          className={cn(
            "font-title text-lg font-bold tracking-tight",
            inverted ? "text-white" : "text-foreground",
            textClassName
          )}
        >
          Vistor
          <span className={inverted ? "text-purple-300" : "text-primary"}>IA</span>
        </span>
      ) : null}
    </div>
  );
}
