"use client";

import { useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { NavItem } from "@/lib/navigation";
import { th } from "@/messages/th";
import { NavLinks } from "./nav-links";

export function MobileNav({ items, children }: { items: NavItem[]; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label={th.nav.openMenu} />}>
        <Menu />
      </SheetTrigger>
      <SheetContent side="left" className="flex w-72 flex-col p-4">
        <SheetHeader className="p-0">
          <SheetTitle>{th.app.name}</SheetTitle>
        </SheetHeader>
        <NavLinks items={items} onNavigate={() => setOpen(false)} />
        <div className="mt-auto">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
