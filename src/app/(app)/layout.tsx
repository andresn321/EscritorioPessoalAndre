import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[220px_1fr]">
      <aside className="md:min-h-dvh border-b md:border-b-0 md:border-r border-[var(--line)] bg-[var(--surface)] px-4 py-4 md:py-6 flex md:flex-col gap-4 md:gap-8 items-center md:items-stretch">
        <div className="shrink-0 hidden sm:block md:block">
          <p className="eyebrow">Central</p>
          <p className="serif text-lg font-semibold leading-tight">Advocatícia</p>
        </div>
        <Nav />
        <div className="ml-auto md:ml-0 md:mt-auto text-xs muted space-y-2 shrink-0">
          <p className="hidden md:block truncate" title={user?.email ?? ""}>{user?.email}</p>
          <form action="/auth/signout" method="post">
            <button className="btn-ghost w-full">Sair</button>
          </form>
        </div>
      </aside>
      <main className="px-4 md:px-10 py-6 md:py-10 max-w-6xl w-full min-w-0">{children}</main>
    </div>
  );
}
