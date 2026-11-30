import { Alert, AlertDescription } from "@/components/ui/alert";
import { Gate } from "@/components/auth/gate";
import { th } from "@/messages/th";
import { PasswordForm } from "./password-form";

export default function ChangePasswordPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{th.account.passwordTitle}</h1>
      <Gate allowPasswordChange>
        {(user) => (
          <div className="space-y-4">
            {user.mustChangePassword && (
              <Alert className="max-w-sm">
                <AlertDescription>{th.account.mustChange}</AlertDescription>
              </Alert>
            )}
            <PasswordForm />
          </div>
        )}
      </Gate>
    </div>
  );
}
