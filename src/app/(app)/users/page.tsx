import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Gate } from "@/components/auth/gate";
import type { SessionUser } from "@/lib/auth/session";
import { listUsers } from "@/lib/users/service";
import { formatDateTime } from "@/lib/format";
import { th } from "@/messages/th";

const t = th.users;

export default function UsersPage({ searchParams }: PageProps<"/users">) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <Link href="/users/new" className={buttonVariants()}>
          <Plus aria-hidden />
          {t.add}
        </Link>
      </div>
      <Gate admin>{(user) => <UsersTable user={user} searchParams={searchParams} />}</Gate>
    </div>
  );
}

async function UsersTable({
  user,
  searchParams,
}: {
  user: SessionUser;
  searchParams: PageProps<"/users">["searchParams"];
}) {
  const q = (await searchParams).q;
  const query = typeof q === "string" ? q : "";
  const users = await listUsers(user, { q: query });

  return (
    <div className="space-y-4">
      <form className="flex max-w-md gap-2" role="search">
        <Input
          name="q"
          defaultValue={query}
          placeholder={t.searchPlaceholder}
          aria-label={th.common.search}
        />
        <Button type="submit" variant="outline" aria-label={th.common.search}>
          <Search aria-hidden />
        </Button>
      </form>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.username}</TableHead>
              <TableHead>{t.fullName}</TableHead>
              <TableHead className="hidden md:table-cell">{t.department}</TableHead>
              <TableHead>{t.role}</TableHead>
              <TableHead>{t.status}</TableHead>
              <TableHead className="hidden lg:table-cell">{t.lastLogin}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground text-center">
                  {t.empty}
                </TableCell>
              </TableRow>
            )}
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <Link
                    href={`/users/${u.id}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {u.username}
                  </Link>
                </TableCell>
                <TableCell>{u.fullName}</TableCell>
                <TableCell className="hidden md:table-cell">
                  {u.department ?? th.common.none}
                </TableCell>
                <TableCell>
                  <Badge variant={u.role === "ADMIN" ? "default" : "secondary"}>
                    {th.role[u.role]}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={u.status === "ACTIVE" ? "outline" : "destructive"}>
                      {t.statusLabel[u.status]}
                    </Badge>
                    {u.loginLockedUntil && <Badge variant="destructive">{t.loginLocked}</Badge>}
                  </div>
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : th.common.none}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
