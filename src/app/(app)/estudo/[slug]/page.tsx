import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fmtDate } from "@/lib/format";
import { createFlashcard, deleteFlashcard, enrollQuestion, toggleLesson } from "../actions";

type Json = unknown;

function asList(v: Json): unknown[] {
  return Array.isArray(v) ? v : [];
}

function textOf(x: unknown): string {
  if (typeof x === "string") return x;
  if (x && typeof x === "object") {
    const o = x as Record<string, unknown>;
    return String(o.title ?? o.citation ?? o.reference ?? o.name ?? o.text ?? JSON.stringify(o));
  }
  return String(x);
}

function Section({ s }: { s: unknown }) {
  if (s && typeof s === "object") {
    const o = s as Record<string, unknown>;
    const title = o.title ?? o.heading;
    const body = o.content ?? o.body ?? o.text;
    return (
      <div className="space-y-1">
        {title ? <h4 className="font-semibold">{String(title)}</h4> : null}
        {body ? <p className="whitespace-pre-wrap leading-relaxed">{String(body)}</p> : null}
      </div>
    );
  }
  return <p className="whitespace-pre-wrap leading-relaxed">{String(s)}</p>;
}

export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: topic } = await supabase
    .from("topics")
    .select("id,slug,module,title,description")
    .eq("slug", slug)
    .maybeSingle();
  if (!topic) notFound();

  const [{ data: lessons }, { data: cards }, { data: questions }, { data: enrolled }] = await Promise.all([
    supabase
      .from("lessons")
      .select("id,title,focus,summary,sections,legislation,jurisprudence,doctrine_refs,completed_at,created_at")
      .eq("topic_id", topic.id)
      .order("created_at"),
    supabase.from("flashcards").select("id,front,back").eq("topic_id", topic.id).order("created_at"),
    supabase
      .from("questions")
      .select("id,stem,options,correct_index,explanation,difficulty")
      .eq("topic_id", topic.id)
      .order("created_at"),
    supabase.from("review_items").select("item_id").eq("topic_id", topic.id).eq("item_type", "question"),
  ]);
  const enrolledSet = new Set((enrolled ?? []).map((e) => e.item_id));

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <Link href="/estudo" className="text-sm muted hover:underline">← Estudo</Link>
        <p className="eyebrow">{topic.module}</p>
        <h1 className="serif text-3xl font-semibold">{topic.title}</h1>
        {topic.description && <p className="muted max-w-3xl">{topic.description}</p>}
        <div className="pt-2">
          <Link href={`/estudo/revisar?t=${topic.id}`} className="btn-ghost">Revisar este tópico</Link>
        </div>
      </header>

      {(lessons ?? []).length > 0 && (
        <section className="space-y-3">
          <h2 className="serif text-xl font-semibold">Aulas</h2>
          {(lessons ?? []).map((l) => (
            <details key={l.id} className="card p-4">
              <summary className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{l.title}</span>
                {l.completed_at && <span className="pill pill-ok">Concluída em {fmtDate(l.completed_at)}</span>}
              </summary>
              <div className="mt-4 space-y-4 text-sm">
                {l.focus && <p className="muted">Foco: {l.focus}</p>}
                {l.summary && <p className="leading-relaxed">{l.summary}</p>}
                {asList(l.sections).map((s, i) => <Section key={i} s={s} />)}
                {[
                  ["Legislação", l.legislation],
                  ["Jurisprudência", l.jurisprudence],
                  ["Doutrina", l.doctrine_refs],
                ].map(([label, v]) =>
                  asList(v).length ? (
                    <div key={String(label)}>
                      <h4 className="font-semibold">{String(label)}</h4>
                      <ul className="list-disc pl-5 space-y-1">
                        {asList(v).map((x, i) => <li key={i}>{textOf(x)}</li>)}
                      </ul>
                    </div>
                  ) : null,
                )}
                <form action={toggleLesson}>
                  <input type="hidden" name="id" value={l.id} />
                  <input type="hidden" name="slug" value={slug} />
                  <input type="hidden" name="completed" value={l.completed_at ? "1" : "0"} />
                  <button className="btn-ghost">{l.completed_at ? "Marcar como não concluída" : "Marcar como concluída"}</button>
                </form>
              </div>
            </details>
          ))}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="serif text-xl font-semibold">Flashcards</h2>
        <form action={createFlashcard} className="card p-4 grid sm:grid-cols-2 gap-3">
          <input type="hidden" name="topic_id" value={topic.id} />
          <input type="hidden" name="slug" value={slug} />
          <label className="field"><span>Frente (pergunta)</span><textarea name="front" rows={3} required /></label>
          <label className="field"><span>Verso (resposta)</span><textarea name="back" rows={3} required /></label>
          <div className="sm:col-span-2"><button className="btn-primary">Adicionar flashcard</button></div>
        </form>
        <ul className="grid md:grid-cols-2 gap-3">
          {(cards ?? []).map((c) => (
            <li key={c.id} className="card p-4 text-sm space-y-2">
              <p className="font-medium whitespace-pre-wrap">{c.front}</p>
              <details>
                <summary className="text-xs muted">Ver resposta</summary>
                <p className="whitespace-pre-wrap mt-2">{c.back}</p>
              </details>
              <form action={deleteFlashcard}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="slug" value={slug} />
                <button className="btn-danger">Excluir</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      {(questions ?? []).length > 0 && (
        <section className="space-y-3">
          <h2 className="serif text-xl font-semibold">Questões</h2>
          <ol className="space-y-3">
            {(questions ?? []).map((q, qi) => (
              <li key={q.id} className="card p-4 text-sm space-y-2">
                <p className="font-medium whitespace-pre-wrap">{qi + 1}. {q.stem}</p>
                <ol className="list-[upper-alpha] pl-5 space-y-1">
                  {asList(q.options).map((o, i) => <li key={i}>{textOf(o)}</li>)}
                </ol>
                <details>
                  <summary className="text-xs muted">Ver gabarito</summary>
                  <p className="mt-2"><strong>Correta: {String.fromCharCode(65 + q.correct_index)}</strong></p>
                  <p className="whitespace-pre-wrap mt-1">{q.explanation}</p>
                </details>
                {!enrolledSet.has(q.id) && (
                  <form action={enrollQuestion}>
                    <input type="hidden" name="id" value={q.id} />
                    <input type="hidden" name="topic_id" value={topic.id} />
                    <input type="hidden" name="slug" value={slug} />
                    <button className="btn-ghost">Incluir na revisão</button>
                  </form>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
