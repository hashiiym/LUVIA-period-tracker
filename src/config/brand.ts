export const BRAND = {
  name: "luvia.",
  title: "Luvia",
  tagline: "Love in every phase.",
  personalSubtitle: "Track your cycle. Understand your body. Care for yourself.",
  togetherName: "Luvia Together",
  togetherSubtitle: "Two hearts. Every phase. Help partners communicate, understand and support one another.",
  medicalDisclaimer:
    "Luvia provides educational information and estimates based on your recorded data. Predictions may be inaccurate and are not intended for diagnosis, medical treatment or contraception.",
  sharedBadgeLabel: "Shared with permission",
  previewBannerLabel: "Synthetic Preview — Not Real Health Data",
  privacyLockScreenCopy: "You have a Luvia update.",
} as const;

export const PALETTE = {
  deepLove: "#850E35",
  roseBloom: "#EE6983",
  softEmbrace: "#FFC4C4",
  warmCare: "#FFF5E4",
  surface: "#FFFCFA",
  ink: "#301C25",
  inkMuted: "#75636B",
  border: "#EEDFE3",
  luteal: "#B7A1CF",
  ovulation: "#C8A46A",
  wellness: "#91B4A1",
} as const;

export interface NavItem {
  href: string;
  label: string;
  icon:
    | "sun"
    | "calendar"
    | "plus-circle"
    | "bar-chart-3"
    | "heart-handshake"
    | "heart"
    | "sparkles"
    | "settings"
    | "users";
}

/** Personal mode: 5-item bottom bar (PRD §2.1). */
export const PERSONAL_BOTTOM_NAV: readonly NavItem[] = [
  { href: "/today", label: "Today", icon: "sun" },
  { href: "/calendar", label: "Calendar", icon: "calendar" },
  { href: "/log", label: "Log", icon: "plus-circle" },
  { href: "/insights", label: "Insights", icon: "bar-chart-3" },
  { href: "/care", label: "Care", icon: "heart-handshake" },
] as const;

/** Personal desktop sidebar adds Together and Settings entries. */
export const PERSONAL_SECONDARY_NAV: readonly NavItem[] = [
  { href: "/together", label: "Together", icon: "users" },
  { href: "/settings", label: "Settings", icon: "settings" },
] as const;

/** Partner mode: 4-item bottom bar, Settings in header (PRD §2.1). */
export const PARTNER_BOTTOM_NAV: readonly NavItem[] = [
  { href: "/partner/today", label: "Today", icon: "sun" },
  { href: "/partner/cycle", label: "Cycle", icon: "calendar" },
  { href: "/partner/care", label: "Care", icon: "heart-handshake" },
  { href: "/partner/love", label: "Love", icon: "heart" },
] as const;

export const PARTNER_SECONDARY_NAV: readonly NavItem[] = [
  { href: "/partner/settings", label: "Settings", icon: "settings" },
] as const;
