import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { gradeReview } from "../actions";

const RATINGS = [
  { v: 1, label: "Errei" },
  { v: 2, label: "Difícil" },
  { v: 3, label: "Bom" },
  { v: 4, label: "Fácil" },
];

export default async function RevisarPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  let q = supabase
    .from("review_items")
    .select("id,item_type,item_id,topic_id,state", { count: "exact" })
    .lte("due", nowIso)
    .order("due")
    .limit(1);
  if (t) q = q.eq("topic_id", t);
  const { data: items, count } = await q;
  const item = items?.[0];

  if (!item) {
    return (
      <div className="max-w-xl space-y-4">
        <p className="eyebrow">Revisão</p>
        <h1 className="serif text-3xl font-semibold">Tudo em dia</h1>
        <p className="muted">Não há itens pendentes de revisão{t ? " neste tópico" : ""}.</p>
        <Link href="/estudo" className="btn-ghost inline-block">Voltar ao estudo</Link>
      </div>
    );
  }

  const { data: topic } = await supabase.from("topics").select("title,slug").eq("id", item.topic_id).maybeSingle();

  let front = "";
  let back: React.ReactNode = null;
  if (item.item_type === "flashcard") {
    const { data } = await supabase.from("flashcards").select("front,back").eq("id", item.item_id).maybeSingle();
    front = data?.front ?? "(flashcard removido)";
    back = <p className="whitespace-pre-wrap">{data?.back}</p>;
  } else {
    const { data } = await supabase
      .from("questions")
      .select("stem,options,correct_index,explanation")
      .eq("id", item.item_id)
      .maybeSingle();
    front = data?.stem ?? "(questão removida)";
    const opts = Array.isArray(data?.options) ? (data.options as unknown[]) : [];
    back = (
      <div className="space-y-2">
        <ol className="list-[upper-alpha] pl-5 space-y-1">
          {opts.map((o, i) => (
            <li key={i} className={i === data?.correct_index ? "font-semibold text-[var(--ok)]" : ""}>{String(o)}</li>
          ))}
        </ol>
        <p className="whitespace-pre-wrap muted">{data?.explanation}</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Revisão · {count ?? 1} pendente{(count ?? 1) > 1 ? "s" : ""}</p>
          <h1 className="serif text-2xl font-semibold">{topic?.title}</h1>
        </div>
        <Link href="/estudo" className="text-sm muted hover:underline">Encerrar</Link>
      </header>

      <div className="card p-6 space-y-6">
        <p className="text-lg whitespace-pre-wrap leading-relaxed">{front}</p>
        <details className="group">
          <summary className="btn-ghost inline-block group-open:hidden">Mostrar resposta</summary>
          <div className="space-y-6">
            <div className="border-t border-[var(--line)] pt-4 leading-relaxed">{back}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {RATINGS.map((r) => (
                <form key={r.v} action={gradeReview}>
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="rating" value={r.v} />
                  {t && <input type="hidden" name="topic" value={t} />}
                  <button className={`w-full ${r.v === 3 ? "btn-primary" : "btn-ghost"}`}>{r.label}</button>
                </form>
              ))}
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
