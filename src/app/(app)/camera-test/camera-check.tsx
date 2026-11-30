"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { th } from "@/messages/th";

type Status = "idle" | "working" | "insecure" | "denied" | "notFound" | "failed";

export function CameraCheck() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<Status>("idle");

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStatus("idle");
  };

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const start = async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus("insecure");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setStatus("working");
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setStatus(
        name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "notFound" : "failed",
      );
    }
  };

  const t = th.cameraTest;
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {status === "working" ? (
          <Button variant="outline" onClick={stop}>
            {t.stop}
          </Button>
        ) : (
          <Button onClick={start}>{t.start}</Button>
        )}
      </div>
      {status !== "idle" && (
        <p
          role="status"
          className={
            status === "working" ? "text-green-700 dark:text-green-400" : "text-destructive"
          }
        >
          {t[status]}
        </p>
      )}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={status === "working" ? "w-full max-w-md rounded-md border bg-black" : "hidden"}
      />
    </div>
  );
}
