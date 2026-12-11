/** The four main destinations. Everything else lives in "More" or on the screens that need it. */
export const NAV = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/jobs", label: "Discover", icon: "discover" },
  { href: "/applications", label: "Applications", icon: "applications" },
  { href: "/profile", label: "Profile", icon: "profile" },
] as const;

/** Advanced tools, kept out of the way until needed. */
export const MORE_NAV = [
  { href: "/resume", label: "Resume Studio", icon: "resume" },
  { href: "/assistant", label: "Career Assistant", icon: "assistant" },
  { href: "/sources", label: "Job sources", icon: "sources" },
  { href: "/settings", label: "Settings", icon: "settings" },
] as const;

/** Pages that belong to one of the main destinations, so the right tab stays highlighted. */
const OWNED_BY: Record<string, string> = { "/prepare": "/applications", "/welcome": "/profile", "/matches": "/jobs" };

export function isActive(pathname: string, href: string) {
  for (const [prefix, owner] of Object.entries(OWNED_BY)) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return owner === href;
  }
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
