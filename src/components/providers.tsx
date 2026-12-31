"use client";

import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      {children}
      <Toaster
        // Not at the right, where it covered the article editor's save buttons on a laptop.
        position="bottom-center"
        toastOptions={{
          classNames: {
            toast: "!rounded-xl !border !border-mist !shadow-lift !font-sans",
            title: "!font-display !font-semibold !text-navy",
            description: "!text-slate",
          },
        }}
      />
    </MotionConfig>
  );
}
