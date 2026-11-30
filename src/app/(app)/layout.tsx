import { AppShell } from "@/components/layout/app-shell";
import type { Role } from "@/lib/navigation";

// TODO(ขั้น 2): อ่านบทบาทจาก session ของผู้ที่ login อยู่ ตอนนี้แสดงเมนูของ Admin ไว้ก่อน
const PLACEHOLDER_ROLE: Role = "ADMIN";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppShell role={PLACEHOLDER_ROLE}>{children}</AppShell>;
}
