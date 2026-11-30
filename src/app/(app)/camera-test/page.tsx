import { Gate } from "@/components/auth/gate";
import { th } from "@/messages/th";
import { CameraCheck } from "./camera-check";

export default function CameraTestPage() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">{th.cameraTest.title}</h1>
        <p className="text-muted-foreground">{th.cameraTest.description}</p>
      </div>
      <Gate>{() => <CameraCheck />}</Gate>
    </div>
  );
}
