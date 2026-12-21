import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { PulseLogo } from "@/components/brand/pulse-logo";
import { Reveal } from "@/components/motion/reveal";
import { groupCompanies } from "@/content/pulse";
import { cn } from "@/lib/utils";

/** The two companies of the Primeresearch group, side by side. The current page's company has no link. */
export function GroupCompanies({ current }: { current: "primeresearch" | "pulseresearch" }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {groupCompanies.map((company) => {
        const isPulse = company.key === "pulseresearch";
        return (
          <Reveal key={company.key}>
            <div
              className={cn(
                "flex h-full flex-col rounded-card border p-8",
                isPulse ? "border-pulse/25 bg-pulse-tint/50" : "border-mist bg-white",
              )}
            >
              <p className={cn("text-xs font-bold tracking-[0.14em] uppercase", isPulse ? "text-pulse" : "text-blue")}>{company.role}</p>
              {isPulse ? (
                <h3 className="mt-4">
                  <PulseLogo size="lg" />
                </h3>
              ) : (
                <h3 className="mt-3 font-display text-2xl font-bold text-navy">{company.name}</h3>
              )}
              <p className="mt-3 text-slate">{company.summary}</p>
              <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                {company.serves.map((item) => (
                  <li key={item} className="flex gap-2.5 text-sm text-charcoal">
                    <Check className={cn("mt-0.5 size-4 shrink-0", isPulse ? "text-pulse" : "text-blue")} strokeWidth={2.25} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              {company.key !== current && (
                <Link
                  href={company.href}
                  className={cn(
                    "mt-auto inline-flex items-center gap-1.5 pt-7 font-display text-sm font-semibold",
                    isPulse ? "text-pulse hover:text-pulse-ink" : "text-blue hover:text-navy",
                  )}
                >
                  {company.cta}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </Reveal>
        );
      })}
    </div>
  );
}
