"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { initialActionState, type ActionState } from "@/lib/action-types";
import { th } from "@/messages/th";

const t = th.assets.photos;
const MAX_BYTES = 10 * 1024 * 1024;

type Photo = { id: number; originalName: string };

export function PhotoManager({
  assetId,
  photos,
  deleteActions,
}: {
  assetId: number;
  photos: Photo[];
  /** One bound server action per photo id. */
  deleteActions: Record<number, (prev: ActionState) => Promise<ActionState>>;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  async function upload(files: FileList) {
    const list = Array.from(files);
    setErrors([]);
    setProgress({ done: 0, total: list.length });
    const problems: string[] = [];
    // One request per file: keeps each under the size limit and lets us show progress.
    for (const [i, file] of list.entries()) {
      if (file.size > MAX_BYTES) {
        problems.push(`${file.name}: ${t.tooLarge}`);
      } else {
        const body = new FormData();
        body.append("file", file);
        try {
          const res = await fetch(`/api/assets/${assetId}/photos`, { method: "POST", body });
          if (!res.ok) {
            const data = (await res.json().catch(() => ({}))) as { error?: string };
            problems.push(`${file.name}: ${data.error ?? t.failed}`);
          }
        } catch {
          problems.push(`${file.name}: ${t.failed}`);
        }
      }
      setProgress({ done: i + 1, total: list.length });
    }
    setErrors(problems);
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          multiple
          className="sr-only"
          id="photo-input"
          onChange={(e) => e.target.files?.length && upload(e.target.files)}
        />
        <Button
          type="button"
          variant="outline"
          disabled={!!progress}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus aria-hidden />
          {progress ? t.uploading(progress.done, progress.total) : t.upload}
        </Button>
        <p className="text-muted-foreground text-xs">{t.hint}</p>
      </div>
      {errors.length > 0 && (
        <ul role="alert" className="text-destructive space-y-1 text-sm">
          {errors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      )}
      {photos.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.empty}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo) => (
            <li key={photo.id} className="group relative">
              <a href={`/api/photos/${photo.id}`} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- served by a protected route */}
                <img
                  src={`/api/photos/${photo.id}?size=thumb`}
                  alt={photo.originalName}
                  className="aspect-square w-full rounded-md border object-cover"
                  loading="lazy"
                />
              </a>
              <DeletePhotoButton action={deleteActions[photo.id]} name={photo.originalName} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DeletePhotoButton({
  action,
  name,
}: {
  action: (prev: ActionState) => Promise<ActionState>;
  name: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm(t.deleteConfirm)) e.preventDefault();
      }}
      className="absolute top-1 right-1"
    >
      <Button
        type="submit"
        size="icon-sm"
        variant="secondary"
        disabled={pending}
        aria-label={`${t.delete} ${name}`}
      >
        <Trash2 aria-hidden />
      </Button>
      {state.error && <p className="text-destructive bg-background text-xs">{state.error}</p>}
    </form>
  );
}
