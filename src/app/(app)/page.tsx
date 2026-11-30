import { Gate } from "@/components/auth/gate";
import { th } from "@/messages/th";

export default function HomePage() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold">{th.home.title}</h1>
      <Gate>
        {(user) => (
          <>
            <p>
              {th.home.greeting} {user.fullName}
            </p>
            <p className="text-muted-foreground">{th.home.underConstruction}</p>
          </>
        )}
      </Gate>
    </div>
  );
}
