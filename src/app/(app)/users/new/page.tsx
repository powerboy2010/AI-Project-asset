import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Gate } from "@/components/auth/gate";
import { listDepartments } from "@/lib/users/service";
import { th } from "@/messages/th";
import { createUserAction } from "../actions";
import { UserForm } from "../user-form";

export default function NewUserPage() {
  return (
    <div className="space-y-4">
      <Link href="/users" className="text-muted-foreground inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden />
        {th.users.title}
      </Link>
      <h1 className="text-2xl font-semibold">{th.users.newTitle}</h1>
      <Gate admin>
        {async () => (
          <UserForm mode="create" action={createUserAction} departments={await listDepartments()} />
        )}
      </Gate>
    </div>
  );
}
