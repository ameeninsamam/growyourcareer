export const NAV = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/jobs", label: "Discover Jobs", icon: "discover" },
  { href: "/matches", label: "Top Matches", icon: "matches" },
  { href: "/applications", label: "My Applications", icon: "applications" },
  { href: "/resume", label: "Resume Studio", icon: "resume" },
  { href: "/assistant", label: "Career Assistant", icon: "assistant" },
  { href: "/sources", label: "Job Sources", icon: "sources" },
  { href: "/profile", label: "Profile & Preferences", icon: "profile" },
  { href: "/settings", label: "Settings", icon: "settings" },
] as const;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
