import { th } from "@/messages/th";

export default function HomePage() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold">{th.home.title}</h1>
      <p className="text-muted-foreground">{th.home.underConstruction}</p>
    </div>
  );
}
