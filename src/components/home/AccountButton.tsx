import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

export function AccountButton() {
  const { user, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleAccount() {
    if (busy) return;
    setBusy(true);
    try {
      if (user) {
        await queryClient.cancelQueries();
        queryClient.clear();
        const { error } = await supabase.auth.signOut();
        if (error) throw new Error("Sign-out failed. Please try again.");
        toast("Signed out", { description: "Your session has been ended." });
        await navigate({ to: "/auth", replace: true });
      } else {
        const { lovable } = await import("@/integrations/lovable/index");
        const result = await lovable.auth.signInWithOAuth("google", {
          redirect_uri: window.location.origin,
        });
        if (result.error) {
          toast("Sign-in was not completed", { description: "Please try Google sign-in again." });
        }
      }
    } catch (error) {
      toast("Account request failed", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  if (user) return (
    <div className="flex shrink-0 items-center gap-2">
      <Button asChild className="h-auto rounded-[10px] p-3"><Link to="/dashboard">My learning</Link></Button>
      <Button type="button" variant="outline" onClick={handleAccount} disabled={busy} className="h-auto rounded-[10px] p-3">{busy ? "Please wait…" : "Sign out"}</Button>
    </div>
  );
  return (
    <Button
      type="button"
      onClick={handleAccount}
      disabled={busy || loading}
      title="Sign in using Google only"
      aria-busy={busy || loading}
      className="h-auto w-[147px] shrink-0 rounded-[10px] border border-ink bg-ink p-3 text-sm font-normal leading-[21px] text-primary-foreground hover:bg-ink"
    >
      {busy ? "Please wait…" : user ? "Sign out" : "Google sign in"}
    </Button>
  );
}
