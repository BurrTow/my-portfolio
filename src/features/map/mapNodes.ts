import type { TabId } from "@/store/useUIStore";

export interface MapPin {
  id: TabId;
  label: string;
  /** One line describing the destination, shown on the detail card. */
  blurb: string;
  /** Percentage of the backdrop. Art-directed for balance, not geography. */
  x: number;
  y: number;
  /**
   * Percentage of the backdrop below `md`. The near plane is drawn at 1.09, so
   * a pin lands at 50 + 1.09 * (value - 50) percent. These keep every label and
   * diamond at least 16px inside a map of 328x219px or more (a 360px-wide
   * phone), without two pins overlapping. Recheck both if a value or label
   * changes.
   */
  mobileX: number;
  mobileY: number;
}

/**
 * Spread across the frame so no corner reads empty and no two pins collide
 * with each other's label callouts. Positions are arbitrary by design — the
 * backdrop is decorative, so nothing here maps to a real place.
 */
export const MAP_PINS: MapPin[] = [
  {
    id: "projects",
    label: "Projects",
    blurb: "Things built end to end, shipped or shelved.",
    x: 20,
    y: 40,
    mobileX: 23,
    mobileY: 28,
  },
  {
    id: "certificates",
    label: "Certificates",
    blurb: "Coursework and credentials, issuer on file.",
    x: 44,
    y: 22,
    mobileX: 50,
    mobileY: 47,
  },
  {
    id: "repos",
    label: "Repos",
    blurb: "Public source, where the code is readable.",
    x: 70,
    y: 36,
    mobileX: 77,
    mobileY: 28,
  },
  {
    id: "resume",
    label: "Resume",
    blurb: "The one-page version, kept current.",
    x: 80,
    y: 66,
    mobileX: 77,
    mobileY: 66.5,
  },
  {
    id: "about",
    label: "About",
    blurb: "Who is behind all of this, briefly.",
    x: 36,
    y: 70,
    mobileX: 23,
    mobileY: 66.5,
  },
];

export const pinById = (id: TabId) =>
  MAP_PINS.find((p) => p.id === id) ?? MAP_PINS[0];
