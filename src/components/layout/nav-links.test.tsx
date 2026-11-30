import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { navItemsFor } from "@/lib/navigation";
import { th } from "@/messages/th";
import { NavLinks } from "./nav-links";

vi.mock("next/navigation", () => ({ usePathname: () => "/assets/42" }));

describe("NavLinks", () => {
  it("marks the current section as active", () => {
    render(<NavLinks items={navItemsFor("ADMIN")} />);
    expect(screen.getByRole("link", { name: th.nav.assets })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: th.nav.dashboard })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("does not render admin links for USER", () => {
    render(<NavLinks items={navItemsFor("USER")} />);
    expect(screen.queryByRole("link", { name: th.nav.users })).toBeNull();
  });
});
