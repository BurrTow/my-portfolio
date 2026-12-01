import type { ReactNode } from "react";
import { BackgroundFX } from "@/components/layout/BackgroundFX";
import { Nav } from "@/components/layout/Nav";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function Shell({ children }: { children: ReactNode }) {
  return (
    // overflow-clip: transformed content (the dark deck's resting cards, a
    // page mid-pull or mid-slide) can never add scroll to the page. It is
    // the full viewport width, so only what is already off-screen is cut,
    // and clip (unlike hidden) makes no scroll container; fixed layers (nav,
    // background, map, lightbox) are not clipped by it.
    <div className="min-h-screen overflow-clip text-p3-white">
      <BackgroundFX />
      <Nav />
      <ThemeToggle />
      <main className="min-h-screen pb-24 pt-10 md:ml-56 md:pb-12 md:pt-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
