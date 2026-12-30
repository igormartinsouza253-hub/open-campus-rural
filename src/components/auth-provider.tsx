import { ClerkProvider } from "@clerk/nextjs";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      dynamic
      signInUrl="/entrar"
      signUpUrl="/cadastro"
      signInFallbackRedirectUrl="/app"
      signUpFallbackRedirectUrl="/app"
      afterSignOutUrl="/entrar"
      localization={{ signIn: { start: { title: "Acesse o Campus Rural", subtitle: "Use sua conta para continuar" } } }}
    >
      {children}
    </ClerkProvider>
  );
}
