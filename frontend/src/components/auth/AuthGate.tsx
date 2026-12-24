"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Scale } from "lucide-react";
import {
  fetchCurrentUser,
  signOut,
  type UserProfile,
} from "@/services/auth/authClient";
import { clearTemplateCache } from "@/services/templates/templateClient";
import { DocumentWorkspace } from "@/components/documents/DocumentWorkspace";
import { AuthScreen } from "./AuthScreen";

export function AuthGate() {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCurrentUser(controller.signal)
      .then((currentUser) => {
        if (controller.signal.aborted) return;
        setUser(currentUser);
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        if (controller.signal.aborted) return;
        setUser(null);
        setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut();
    } catch {
      // Clear local session state even if network sign-out fails
    } finally {
      clearTemplateCache();
      setUser(null);
    }
  }, []);

  const handleUnauthorized = useCallback(() => {
    setUser(null);
  }, []);

  if (isLoading) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100 p-6">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-navy text-white">
          <Scale className="h-6 w-6 text-brand-yellow" aria-hidden="true" />
        </div>
        <div className="flex items-center gap-2 text-sm text-brand-gray">
          <Loader2
            className="h-4 w-4 animate-spin text-brand-blue"
            aria-hidden="true"
          />
          <span>Loading Prelegal...</span>
        </div>
      </main>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={setUser} />;
  }

  return (
    <DocumentWorkspace
      key={user.id}
      user={user}
      onSignOut={handleSignOut}
      onUnauthorized={handleUnauthorized}
    />
  );
}
