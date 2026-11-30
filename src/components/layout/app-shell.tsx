import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { KeyRound, LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logoutAction } from "@/lib/auth/actions";
import { navItemsFor } from "@/lib/navigation";
import { th } from "@/messages/th";
import { MobileNav } from "./mobile-nav";
import { NavLinks } from "./nav-links";

/**
 * Static frame (prerendered) + per-request parts behind Suspense: the menu depends on the
 * signed-in user's role, so it streams in after the session check.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <aside className="bg-sidebar hidden w-64 shrink-0 flex-col gap-6 border-r p-4 md:flex">
        <p className="font-semibold">{th.app.name}</p>
        <Suspense fallback={<NavSkeleton />}>
          <SidebarContent />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-2 border-b px-4 md:hidden">
          <Suspense fallback={<div className="size-9" />}>
            <MobileMenu />
          </Suspense>
          <span className="font-semibold">{th.app.shortName}</span>
        </header>
        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}

async function SidebarContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="flex flex-1 flex-col gap-6">
      <NavLinks items={navItemsFor(user.role)} />
      <div className="mt-auto">
        <UserBox fullName={user.fullName} role={user.role} />
      </div>
    </div>
  );
}

async function MobileMenu() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <MobileNav items={navItemsFor(user.role)}>
      <UserBox fullName={user.fullName} role={user.role} />
    </MobileNav>
  );
}

function UserBox({ fullName, role }: { fullName: string; role: "ADMIN" | "USER" }) {
  return (
    <div className="space-y-2 border-t pt-4">
      <div>
        <p className="truncate text-sm font-medium">{fullName}</p>
        <p className="text-muted-foreground text-xs">{th.role[role]}</p>
      </div>
      <div className="flex flex-col gap-1">
        <Link
          href="/account/password"
          className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm"
        >
          <KeyRound className="size-4" aria-hidden />
          {th.auth.changePassword}
        </Link>
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="sm" className="-ml-2 px-2">
            <LogOut aria-hidden />
            {th.auth.logout}
          </Button>
        </form>
      </div>
    </div>
  );
}

function NavSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="bg-muted h-8 animate-pulse rounded-md" />
      ))}
    </div>
  );
}
