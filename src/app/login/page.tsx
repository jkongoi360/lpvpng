"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthShell, authButtonClass, authErrorClass } from "@/components/auth/auth-shell";

// Direct sign-in is closed: no password, email code, Google or password
// reset. The only way in is the LPV Simulator link inside SmartVoter, which
// signs in the admin account (see /api/auth/sso).
const SMARTVOTER_LINK = "https://smartvoterpng.com/go/lpv";

const ERRORS: Record<string, string> = {
  sso_failed: "Sign-in from SmartVoter didn't work. Go back to SmartVoter and try the link again.",
  not_authorised: "This account isn't authorised.",
};

function Closed() {
  const error = useSearchParams().get("error");
  return (
    <AuthShell title="Sign-in closed" subtitle="This site can only be opened from SmartVoter.">
      <div className="space-y-4">
        {error && <div className={authErrorClass}>{ERRORS[error] ?? "Sign-in is closed."}</div>}
        <a href={SMARTVOTER_LINK} className={`${authButtonClass} block text-center`}>
          Open from SmartVoter
        </a>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthShell title="Sign-in closed">{null}</AuthShell>}>
      <Closed />
    </Suspense>
  );
}
