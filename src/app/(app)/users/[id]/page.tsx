import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Gate } from "@/components/auth/gate";
import type { SessionUser } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { getUserDetail, listDepartments, ServiceError } from "@/lib/users/service";
import { th } from "@/messages/th";
import { resetPasswordAction, updateUserAction, userCommandAction } from "../actions";
import { UserForm } from "../user-form";
import { CommandButton, ResetPasswordForm } from "./account-actions";

const t = th.users;

export default function UserDetailPage({ params, searchParams }: PageProps<"/users/[id]">) {
  return (
    <div className="space-y-4">
      <Link href="/users" className="text-muted-foreground inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden />
        {t.title}
      </Link>
      <h1 className="text-2xl font-semibold">{t.editTitle}</h1>
      <Gate admin>
        {(user) => <UserDetail actor={user} params={params} searchParams={searchParams} />}
      </Gate>
    </div>
  );
}

async function UserDetail({
  actor,
  params,
  searchParams,
}: {
  actor: SessionUser;
  params: PageProps<"/users/[id]">["params"];
  searchParams: PageProps<"/users/[id]">["searchParams"];
}) {
  const { id } = await params;
  const created = (await searchParams).created === "1";

  let detail: Awaited<ReturnType<typeof getUserDetail>>;
  try {
    detail = await getUserDetail(actor, id);
  } catch (err) {
    if (err instanceof ServiceError && err.code === "NOT_FOUND") notFound();
    throw err;
  }
  const { user, loginLockedUntil, recentLogs } = detail;
  const departments = await listDepartments();
  const isSelf = user.id === actor.id;
  const cmd = (c: "block" | "unblock" | "unlock" | "delete") => userCommandAction.bind(null, id, c);

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="space-y-6">
        {created && (
          <Alert role="status">
            <AlertDescription>{t.created}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap gap-2">
          <Badge variant={user.role === "ADMIN" ? "default" : "secondary"}>
            {th.role[user.role]}
          </Badge>
          <Badge variant={user.status === "ACTIVE" ? "outline" : "destructive"}>
            {t.statusLabel[user.status]}
          </Badge>
          {loginLockedUntil && <Badge variant="destructive">{t.loginLocked}</Badge>}
        </div>
        <UserForm
          mode="edit"
          action={updateUserAction.bind(null, id)}
          departments={departments}
          defaults={{
            username: user.username,
            fullName: user.fullName,
            email: user.email,
            departmentId: user.departmentId,
            role: user.role,
          }}
        />
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t.actionsTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {user.authSource === "LOCAL" && (
              <ResetPasswordForm action={resetPasswordAction.bind(null, id)} />
            )}
            {loginLockedUntil && (
              <CommandButton
                action={cmd("unlock")}
                label={t.unlock}
                hint={t.unlockHint(formatDateTime(loginLockedUntil))}
              />
            )}
            {!isSelf &&
              (user.status === "ACTIVE" ? (
                <CommandButton
                  action={cmd("block")}
                  label={t.block}
                  hint={t.blockHint}
                  destructive
                />
              ) : (
                <CommandButton action={cmd("unblock")} label={t.unblock} />
              ))}
            {!isSelf && (
              <CommandButton
                action={cmd("delete")}
                label={t.delete}
                confirmText={t.deleteConfirm}
                destructive
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.historyTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            {recentLogs.length === 0 ? (
              <p className="text-muted-foreground text-sm">{t.historyEmpty}</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {recentLogs.map((log) => (
                  <li key={String(log.id)} className="flex flex-wrap justify-between gap-x-4">
                    <span>
                      {t.auditAction[log.action] ?? log.action}
                      {log.actor && log.actor.username !== user.username && (
                        <span className="text-muted-foreground"> · {log.actor.username}</span>
                      )}
                    </span>
                    <span className="text-muted-foreground">{formatDateTime(log.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
