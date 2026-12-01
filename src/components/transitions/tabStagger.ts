import { createContext, useContext } from "react";

/**
 * True while a dark pull or slide brings the page in. Its own pops
 * (stageDarkPage) then animate each heading and card once, so the tabs skip
 * their own entrance stagger. Never true in light.
 */
export const TabStaggerSilenced = createContext(false);

/** A tab's stagger container's `initial`: false skips its entrance. */
export const useTabStaggerInitial = () =>
  useContext(TabStaggerSilenced) ? false : "initial";
