import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Gate } from "@/components/auth/gate";
import { cn } from "@/lib/utils";
import {
  isReferenceKind,
  listReference,
  REFERENCE_KINDS,
  type ReferenceKind,
} from "@/lib/reference/service";
import { th } from "@/messages/th";
import { addReferenceAction, deleteReferenceAction, renameReferenceAction } from "./actions";
import { AddReferenceForm, DeleteButton, RenameForm } from "./reference-forms";

const t = th.reference;

export default function SettingsPage({ searchParams }: PageProps<"/settings">) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <p className="text-muted-foreground">{t.description}</p>
      </div>
      <Gate admin>{() => <ReferenceSection searchParams={searchParams} />}</Gate>
    </div>
  );
}

async function ReferenceSection({
  searchParams,
}: {
  searchParams: PageProps<"/settings">["searchParams"];
}) {
  const raw = (await searchParams).kind;
  const kind: ReferenceKind = typeof raw === "string" && isReferenceKind(raw) ? raw : "assetType";
  const rows = await listReference(kind);
  const isStatus = kind === "assetStatus";

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-1 border-b" aria-label={t.title}>
        {REFERENCE_KINDS.map((k) => (
          <Link
            key={k}
            href={`/settings?kind=${k}`}
            aria-current={k === kind ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm",
              k === kind
                ? "border-primary font-medium"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            {t.kinds[k]}
          </Link>
        ))}
      </nav>

      {isStatus ? (
        <p className="text-muted-foreground text-sm">{t.statusHint}</p>
      ) : (
        <AddReferenceForm action={addReferenceAction.bind(null, kind)} label={t.kinds[kind]} />
      )}

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-full min-w-56">{t.name}</TableHead>
              {isStatus && <TableHead>{t.systemMeaning}</TableHead>}
              <TableHead className="text-right whitespace-nowrap">{t.usage}</TableHead>
              {!isStatus && <TableHead className="w-10" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="text-muted-foreground text-center">
                  {t.empty}
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <RenameForm
                    action={renameReferenceAction.bind(null, kind, row.id)}
                    name={row.name}
                  />
                </TableCell>
                {isStatus && (
                  <TableCell>
                    <Badge variant="outline">
                      {t.meaning[row.systemMeaning as keyof typeof t.meaning]}
                    </Badge>
                  </TableCell>
                )}
                <TableCell className="text-right whitespace-nowrap">
                  {t.usageCount(row.assetCount)}
                </TableCell>
                {!isStatus && (
                  <TableCell>
                    <DeleteButton
                      action={deleteReferenceAction.bind(null, kind, row.id)}
                      name={row.name}
                    />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
