import { createContext, useContext } from "react";
import { useThemeStore } from "@/store/useThemeStore";
import { staggerContainer } from "@/theme/motion";
import { lightStaggerContainer } from "@/theme/lightMotion";

/**
 * True while a dark pull or slide brings the page in. Its own pops
 * (stageDarkPage) then animate each heading and card once, so the tabs skip
 * their own entrance stagger. Never true in light.
 */
export const TabStaggerSilenced = createContext(false);

/** A tab's stagger container's `initial`: false skips its entrance. */
export const useTabStaggerInitial = () =>
  useContext(TabStaggerSilenced) ? false : "initial";

/**
 * A tab's stagger container's `variants`: light's items drift up softly
 * after the bar sweep (lightMotion.ts); dark keeps the shared container.
 */
export const useTabStaggerContainer = () =>
  useThemeStore((s) => s.theme) === "light" ? lightStaggerContainer : staggerContainer;
