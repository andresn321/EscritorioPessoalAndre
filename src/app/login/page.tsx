import { signIn } from "./actions";

const ERRORS: Record<string, string> = {
  credenciais: "E-mail ou senha incorretos.",
  "nao-autorizado": "Este e-mail não tem acesso à central.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const { erro } = await searchParams;
  return (
    <main className="min-h-dvh grid place-items-center px-4">
      <form action={signIn} className="card w-full max-w-sm p-8 space-y-5">
        <div>
          <p className="eyebrow">Central Advocatícia</p>
          <h1 className="text-2xl font-semibold mt-1">Entrar</h1>
        </div>
        {erro && ERRORS[erro] && <p className="alert">{ERRORS[erro]}</p>}
        <label className="field">
          <span>E-mail</span>
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label className="field">
          <span>Senha</span>
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        <button className="btn-primary w-full">Entrar</button>
      </form>
    </main>
  );
}
