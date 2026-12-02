import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PRIORITY, STAGES } from "@/lib/labels";
import { dueTone, fmtDate, fmtMoney, todayISO } from "@/lib/format";
import { updateTask } from "./demandas/actions";

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export default async function HojePage() {
  const supabase = await createClient();
  const today = todayISO();
  const horizon = addDays(today, 7);
  const nowIso = new Date().toISOString();

  const [{ data: tasks }, { data: noDate }, { data: prospects }, { count: dueReviews }, { data: projects }] =
    await Promise.all([
      supabase
        .from("tasks")
        .select("id,title,due_date,priority,project_id")
        .neq("status", "concluida")
        .lte("due_date", horizon)
        .order("due_date")
        .order("priority"),
      supabase
        .from("tasks")
        .select("id,title,due_date,priority,project_id")
        .neq("status", "concluida")
        .is("due_date", null)
        .eq("priority", 1)
        .limit(10),
      supabase
        .from("prospects")
        .select("id,name,company,stage,next_action,next_action_date,estimated_value")
        .not("stage", "in", "(ganho,perdido)")
        .lte("next_action_date", horizon)
        .order("next_action_date"),
      supabase.from("review_items").select("id", { count: "exact", head: true }).lte("due", nowIso),
      supabase.from("projects").select("id,name"),
    ]);

  const projectName = new Map((projects ?? []).map((p) => [p.id, p.name]));
  const overdue = (tasks ?? []).filter((t) => t.due_date! < today);
  const todayTasks = (tasks ?? []).filter((t) => t.due_date === today);
  const upcoming = (tasks ?? []).filter((t) => t.due_date! > today);
  const dateLabel = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Sao_Paulo",
  }).format(new Date());

  const TaskList = ({ items, empty }: { items: typeof overdue; empty: string }) =>
    items.length === 0 ? (
      <p className="text-sm muted">{empty}</p>
    ) : (
      <ul className="divide-y divide-[var(--line)]">
        {items.map((t) => {
          const tone = dueTone(t.due_date, today);
          return (
            <li key={t.id} className="py-2.5 flex items-center gap-3">
              <form action={updateTask}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="status" value="concluida" />
                <button
                  aria-label={`Concluir ${t.title}`}
                  title="Concluir"
                  className="size-5 rounded-full border border-[var(--line)] hover:border-[var(--ok)] hover:bg-[var(--ok)]/15"
                />
              </form>
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate">{t.title}</p>
                <p className="text-xs muted truncate">
                  {[t.project_id ? projectName.get(t.project_id) : null, PRIORITY[t.priority as 1 | 2 | 3]]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {t.due_date && (
                <span className={`pill ${tone ? `pill-${tone}` : ""}`}>{fmtDate(t.due_date)}</span>
              )}
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">{dateLabel}</p>
        <h1 className="serif text-3xl font-semibold">Hoje</h1>
      </header>

      <div className="grid sm:grid-cols-3 gap-3">
        <Link href="/demandas" className="card p-4">
          <p className="text-xs muted">Atrasadas</p>
          <p className={`text-2xl font-semibold ${overdue.length ? "text-[var(--danger)]" : ""}`}>{overdue.length}</p>
        </Link>
        <Link href="/demandas" className="card p-4">
          <p className="text-xs muted">Vencem hoje</p>
          <p className="text-2xl font-semibold">{todayTasks.length}</p>
        </Link>
        <Link href="/estudo/revisar" className="card p-4">
          <p className="text-xs muted">Revisões pendentes</p>
          <p className="text-2xl font-semibold">{dueReviews ?? 0}</p>
        </Link>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <section className="card p-5 space-y-5 min-w-0">
          <div className="flex justify-between items-baseline">
            <h2 className="font-semibold">Demandas</h2>
            <Link href="/demandas" className="text-xs muted hover:underline">Ver todas</Link>
          </div>
          {overdue.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-[var(--danger)] mb-1">Atrasadas</h3>
              <TaskList items={overdue} empty="" />
            </div>
          )}
          <div>
            <h3 className="text-xs font-semibold muted mb-1">Hoje</h3>
            <TaskList items={todayTasks} empty="Nada vencendo hoje." />
          </div>
          <div>
            <h3 className="text-xs font-semibold muted mb-1">Próximos 7 dias</h3>
            <TaskList items={upcoming} empty="Sem prazos na semana." />
          </div>
          {(noDate ?? []).length > 0 && (
            <div>
              <h3 className="text-xs font-semibold muted mb-1">Alta prioridade sem prazo</h3>
              <TaskList items={noDate ?? []} empty="" />
            </div>
          )}
        </section>

        <section className="card p-5 space-y-3 min-w-0">
          <div className="flex justify-between items-baseline">
            <h2 className="font-semibold">Follow-ups de prospecção</h2>
            <Link href="/prospeccoes" className="text-xs muted hover:underline">Ver funil</Link>
          </div>
          {(prospects ?? []).length === 0 ? (
            <p className="text-sm muted">Nenhuma próxima ação nos próximos 7 dias.</p>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {(prospects ?? []).map((p) => {
                const tone = dueTone(p.next_action_date, today);
                return (
                  <li key={p.id} className="py-2.5 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate">
                        {p.name}
                        {p.company ? <span className="muted"> · {p.company}</span> : null}
                      </p>
                      <p className="text-xs muted truncate">
                        {STAGES[p.stage as keyof typeof STAGES]} · {p.next_action ?? "—"}
                        {p.estimated_value ? ` · ${fmtMoney(p.estimated_value)}` : ""}
                      </p>
                    </div>
                    <span className={`pill ${tone ? `pill-${tone}` : ""}`}>{fmtDate(p.next_action_date)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
