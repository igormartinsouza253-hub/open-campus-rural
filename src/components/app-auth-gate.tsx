"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { LoaderCircle } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { hasOfflineAccess } from "@/lib/offline-storage";

export function AppAuthGate({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowLocalNotesPreview = process.env.NODE_ENV === "development" && pathname.startsWith("/app/notas");
  const [offlineReady, setOfflineReady] = useState(false);

  useEffect(() => {
    let active = true;
    const check = () => {
      if (navigator.onLine) { if (active) setOfflineReady(false); return; }
      void hasOfflineAccess().then((allowed) => { if (active) setOfflineReady(allowed); }).catch(() => undefined);
    };
    const timer = window.setTimeout(check, 0);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    return () => { active = false; window.clearTimeout(timer); window.removeEventListener("online", check); window.removeEventListener("offline", check); };
  }, []);

  useEffect(() => {
    if (!allowLocalNotesPreview && navigator.onLine && !offlineReady && isLoaded && !isSignedIn) {
      router.replace("/entrar");
    }
  }, [allowLocalNotesPreview, offlineReady, isLoaded, isSignedIn, router]);

  if (allowLocalNotesPreview || offlineReady) return children;
  if (!isLoaded || !isSignedIn) {
    return (
      <main className="grid min-h-dvh place-items-center p-5">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin text-primary" />
          Verificando seu acesso…
        </div>
      </main>
    );
  }

  return children;
}
