import { cn } from "@/lib/utils";

/**
 * Entrance for above-the-fold hero content, done in CSS rather than JavaScript so the
 * headline paints straight away on slow connections instead of waiting for hydration.
 */
export function HeroReveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <div className={cn("animate-hero-in", className)} style={delay ? { animationDelay: `${delay}s` } : undefined}>
      {children}
    </div>
  );
}
