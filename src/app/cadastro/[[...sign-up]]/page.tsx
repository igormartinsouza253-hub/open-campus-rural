import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return <main className="grid min-h-dvh place-items-center p-5"><SignUp routing="path" path="/cadastro" signInUrl="/entrar" fallbackRedirectUrl="/app" /></main>;
}
