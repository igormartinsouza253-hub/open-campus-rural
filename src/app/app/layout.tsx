import { AppShell } from "@/components/app-shell";
import { AppAuthGate } from "@/components/app-auth-gate";
import { PwaRegister } from "@/components/pwa-register";
import { AcademicProvider } from "@/components/academic-provider";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return <AppAuthGate><PwaRegister /><AcademicProvider><AppShell>{children}</AppShell></AcademicProvider></AppAuthGate>;
}
