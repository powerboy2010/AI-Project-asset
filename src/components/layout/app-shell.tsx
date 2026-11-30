import type { ReactNode } from "react";
import { navItemsFor, type Role } from "@/lib/navigation";
import { th } from "@/messages/th";
import { MobileNav } from "./mobile-nav";
import { NavLinks } from "./nav-links";

export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  const items = navItemsFor(role);
  return (
    <div className="flex min-h-dvh">
      <aside className="bg-sidebar hidden w-64 shrink-0 flex-col gap-6 border-r p-4 md:flex">
        <div>
          <p className="font-semibold">{th.app.name}</p>
          <p className="text-muted-foreground text-xs">{th.role[role]}</p>
        </div>
        <NavLinks items={items} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-2 border-b px-4 md:hidden">
          <MobileNav items={items} />
          <span className="font-semibold">{th.app.shortName}</span>
        </header>
        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
