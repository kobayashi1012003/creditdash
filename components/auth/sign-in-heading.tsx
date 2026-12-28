"use client";

import { useSignedIn } from "@/components/landing/session-buttons";

/** The sign-in page's opening words, for a visitor or someone already in. */
export function SignInHeading() {
  const signedIn = useSignedIn();
  return (
    <>
      <h1 className="font-display text-[34px] leading-tight sm:text-[40px]">
        {signedIn ? "You are signed in." : "Sign in, or start free."}
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        {signedIn
          ? "Your wallet and Tracker follow you to every device you sign in on. To use a different account, sign out first."
          : "A free account saves your wallet and Tracker to every device. New here? Either option below creates one. Or try the demo, which is not saved to an account."}
      </p>
    </>
  );
}
