import { th } from "@/messages/th";

export type Role = "ADMIN" | "USER";

export type NavItem = {
  href: string;
  label: string;
  icon:
    "dashboard" | "assets" | "catalog" | "requests" | "loans" | "stocktake" | "users" | "settings";
  roles: readonly Role[];
};

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: th.nav.dashboard, icon: "dashboard", roles: ["ADMIN", "USER"] },
  { href: "/catalog", label: th.nav.catalog, icon: "catalog", roles: ["ADMIN", "USER"] },
  { href: "/my-requests", label: th.nav.myRequests, icon: "requests", roles: ["ADMIN", "USER"] },
  { href: "/assets", label: th.nav.assets, icon: "assets", roles: ["ADMIN"] },
  { href: "/loans", label: th.nav.loanAdmin, icon: "loans", roles: ["ADMIN"] },
  { href: "/stocktake", label: th.nav.stocktake, icon: "stocktake", roles: ["ADMIN"] },
  { href: "/users", label: th.nav.users, icon: "users", roles: ["ADMIN"] },
  { href: "/settings", label: th.nav.settings, icon: "settings", roles: ["ADMIN"] },
];

export function navItemsFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
