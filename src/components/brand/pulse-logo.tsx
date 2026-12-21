import { cn } from "@/lib/utils";

/**
 * The PulseResearch logo: a teal disc with a pulse line, and the wordmark
 * "Pulse" in ink plus "Research" in teal. Matches public/brand/pulseresearch-logo.svg;
 * drawn inline so it can sit on light or dark backgrounds.
 */
export function PulseLogo({
  tone = "light",
  size = "md",
  className,
}: {
  tone?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span role="img" aria-label="PulseResearch" className={cn("inline-flex shrink-0 items-center", size === "sm" ? "gap-2" : "gap-2.5", className)}>
      <svg viewBox="0 0 48 48" aria-hidden="true" className={cn("shrink-0", size === "sm" ? "size-7" : size === "lg" ? "size-11" : "size-9")}>
        <circle cx="24" cy="24" r="20" fill="#0D7A6B" />
        <path d="M9 24h6l3-8 4.5 16 3.5-11 2 3H39" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span
        aria-hidden="true"
        className={cn(
          "font-pulse leading-none font-bold tracking-[-0.01em]",
          size === "sm" ? "text-[1.05rem]" : size === "lg" ? "text-[1.7rem]" : "text-[1.35rem]",
        )}
      >
        <span className={tone === "dark" ? "text-white" : "text-pulse-ink"}>Pulse</span>
        <span className={tone === "dark" ? "text-pulse-light" : "text-pulse"}>Research</span>
      </span>
    </span>
  );
}
