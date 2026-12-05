export type TourPlacement = "auto" | "top" | "bottom" | "left" | "right";

export interface TourStep {
  id: string;
  target: string;
  title: string;
  category?: string;
  what: string;
  source: string;
  purpose: string;
  placement?: TourPlacement;
}

export interface PageTourConfig {
  path: string;
  pageTitle: string;
  steps: TourStep[];
}
