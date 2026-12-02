import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createTopic } from "./actions";

type Topic = { id: string; slug: string; module: string; title: string; description: string | null; position: number };

export default async function EstudoPage() {
  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  const [{ data: topics }, { data: cards }, { data: lessons }, { data: due }] = await Promise.all([
    supabase.from("topics").select("id,slug,module,title,description,position").order("position").returns<Topic[]>(),
    supabase.from("flashcards").select("topic_id"),
    supabase.from("lessons").select("topic_id,completed_at"),
    supabase.from("review_items").select("topic_id").lte("due", nowIso),
  ]);

  const count = (rows: { topic_id: string }[] | null) => {
    const m = new Map<string, number>();
    (rows ?? []).forEach((r) => m.set(r.topic_id, (m.get(r.topic_id) ?? 0) + 1));
    return m;
  };
  const cardCount = count(cards);
  const dueCount = count(due);
  const lessonCount = count(lessons);
  const doneCount = count((lessons ?? []).filter((l) => l.completed_at));

  const modules: { name: string; topics: Topic[] }[] = [];
  for (const t of topics ?? []) {
    let m = modules.find((x) => x.name === t.module);
    if (!m) modules.push((m = { name: t.module, topics: [] }));
    m.topics.push(t);
  }
  const totalDue = (due ?? []).length;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Formação</p>
          <h1 className="serif text-3xl font-semibold">Estudo</h1>
        </div>
        <Link href="/estudo/revisar" className={totalDue ? "btn-primary" : "btn-ghost"}>
          {totalDue ? `Revisar agora (${totalDue})` : "Nada para revisar hoje"}
        </Link>
      </header>

      {modules.map((m) => (
        <section key={m.name} className="space-y-3">
          <h2 className="serif text-xl font-semibold">{m.name}</h2>
          <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {m.topics.map((t) => {
              const lc = lessonCount.get(t.id) ?? 0;
              const dc = dueCount.get(t.id) ?? 0;
              return (
                <li key={t.id}>
                  <Link href={`/estudo/${t.slug}`} className="card p-4 block h-full hover:border-[var(--accent)] transition-colors">
                    <p className="font-medium leading-snug">{t.title}</p>
                    <div className="flex flex-wrap gap-2 mt-3 text-xs">
                      <span className="pill">{cardCount.get(t.id) ?? 0} flashcards</span>
                      {lc > 0 && <span className="pill">{doneCount.get(t.id) ?? 0}/{lc} aulas</span>}
                      {dc > 0 && <span className="pill pill-warn">{dc} para revisar</span>}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <details className="card p-4 max-w-xl">
        <summary className="font-semibold text-sm">+ Novo tópico</summary>
        <form action={createTopic} className="space-y-3 mt-3">
          <label className="field">
            <span>Módulo</span>
            <input name="module" required list="modules" placeholder="Ex.: Contratos, LGPD, Healthtech" />
            <datalist id="modules">
              {modules.map((m) => <option key={m.name} value={m.name} />)}
            </datalist>
          </label>
          <label className="field"><span>Título</span><input name="title" required /></label>
          <label className="field"><span>Descrição</span><textarea name="description" rows={2} /></label>
          <button className="btn-primary">Criar tópico</button>
        </form>
      </details>
    </div>
  );
}
