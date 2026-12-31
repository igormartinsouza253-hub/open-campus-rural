import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      dynamic
      signInUrl="/entrar"
      signUpUrl="/cadastro"
      signInFallbackRedirectUrl="/app"
      signUpFallbackRedirectUrl="/app"
      afterSignOutUrl="/entrar"
      localization={ptBR}
    >
      {children}
    </ClerkProvider>
  );
}
