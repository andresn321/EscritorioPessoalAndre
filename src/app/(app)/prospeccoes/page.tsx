import { createClient } from "@/lib/supabase/server";
import { AutoSubmitSelect } from "@/components/AutoSubmitSelect";
import { STAGES } from "@/lib/labels";
import { dueTone, fmtDate, fmtMoney, todayISO } from "@/lib/format";
import { createProspect, deleteProspect, moveProspect, updateProspect } from "./actions";

type Prospect = {
  id: string;
  name: string;
  company: string | null;
  contact: string | null;
  source: string | null;
  stage: keyof typeof STAGES;
  estimated_value: number | null;
  probability: number | null;
  next_action: string | null;
  next_action_date: string | null;
  notes: string | null;
};

const OPEN_STAGES = ["lead", "contato", "reuniao", "proposta", "negociacao"] as const;

function ProspectFields({ p }: { p?: Prospect }) {
  return (
    <>
      <label className="field sm:col-span-2"><span>Nome</span><input name="name" required defaultValue={p?.name} /></label>
      <label className="field"><span>Empresa</span><input name="company" defaultValue={p?.company ?? ""} /></label>
      <label className="field"><span>Contato</span><input name="contact" defaultValue={p?.contact ?? ""} placeholder="E-mail, telefone, LinkedIn" /></label>
      <label className="field"><span>Origem</span><input name="source" defaultValue={p?.source ?? ""} placeholder="Indicação, evento…" /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="field"><span>Valor estimado (R$)</span><input name="estimated_value" inputMode="decimal" defaultValue={p?.estimated_value ?? ""} /></label>
        <label className="field"><span>Probabilidade (%)</span><input name="probability" type="number" min={0} max={100} defaultValue={p?.probability ?? ""} /></label>
      </div>
      <label className="field"><span>Próxima ação</span><input name="next_action" defaultValue={p?.next_action ?? ""} /></label>
      <label className="field"><span>Data da próxima ação</span><input name="next_action_date" type="date" defaultValue={p?.next_action_date ?? ""} /></label>
      <label className="field sm:col-span-2"><span>Notas</span><textarea name="notes" rows={2} defaultValue={p?.notes ?? ""} /></label>
    </>
  );
}

function ProspectCard({ p, today }: { p: Prospect; today: string }) {
  const tone = dueTone(p.next_action_date, today);
  return (
    <li className="card p-3 text-sm space-y-2">
      <div>
        <p className="font-medium leading-snug">{p.name}</p>
        {p.company && <p className="text-xs muted">{p.company}</p>}
      </div>
      {(p.estimated_value || p.probability !== null) && (
        <p className="text-xs muted">
          {fmtMoney(p.estimated_value)}
          {p.probability !== null ? ` · ${p.probability}%` : ""}
        </p>
      )}
      {p.next_action && (
        <p className="text-xs">
          <span className={`pill ${tone ? `pill-${tone}` : ""}`}>{fmtDate(p.next_action_date)}</span>{" "}
          {p.next_action}
        </p>
      )}
      <form action={moveProspect}>
        <input type="hidden" name="id" value={p.id} />
        <AutoSubmitSelect name="stage" label="Etapa" defaultValue={p.stage} options={STAGES} className="!py-1 !text-xs" />
      </form>
      <details>
        <summary className="text-xs muted">Editar</summary>
        <form action={updateProspect} className="grid gap-2 mt-2">
          <input type="hidden" name="id" value={p.id} />
          <ProspectFields p={p} />
          <div className="flex items-center gap-4">
            <button className="btn-primary">Salvar</button>
            <button formAction={deleteProspect} className="btn-danger">Excluir</button>
          </div>
        </form>
      </details>
    </li>
  );
}

export default async function ProspeccoesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("prospects")
    .select("id,name,company,contact,source,stage,estimated_value,probability,next_action,next_action_date,notes")
    .order("next_action_date", { ascending: true, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .returns<Prospect[]>();

  const all = data ?? [];
  const today = todayISO();
  const open = all.filter((p) => (OPEN_STAGES as readonly string[]).includes(p.stage));
  const pipeline = open.reduce((s, p) => s + Number(p.estimated_value ?? 0), 0);
  const weighted = open.reduce(
    (s, p) => s + Number(p.estimated_value ?? 0) * ((p.probability ?? 0) / 100),
    0,
  );
  const won = all.filter((p) => p.stage === "ganho");
  const lost = all.filter((p) => p.stage === "perdido");

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Negócios</p>
          <h1 className="serif text-3xl font-semibold">Prospecções</h1>
        </div>
        <dl className="flex gap-6 text-sm">
          <div><dt className="muted text-xs">Em aberto</dt><dd className="font-semibold">{open.length}</dd></div>
          <div><dt className="muted text-xs">Pipeline</dt><dd className="font-semibold">{fmtMoney(pipeline)}</dd></div>
          <div><dt className="muted text-xs">Ponderado</dt><dd className="font-semibold">{fmtMoney(weighted)}</dd></div>
        </dl>
      </header>

      <details className="card p-4" open={all.length === 0}>
        <summary className="font-semibold">+ Nova prospecção</summary>
        <form action={createProspect} className="grid sm:grid-cols-2 gap-3 mt-4">
          <ProspectFields />
          <label className="field">
            <span>Etapa</span>
            <select name="stage" defaultValue="lead">
              {Object.entries(STAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <div className="sm:col-span-2"><button className="btn-primary">Adicionar</button></div>
        </form>
      </details>

      <div className="flex gap-4 overflow-x-auto pb-4 -mx-4 px-4 md:mx-0 md:px-0">
        {OPEN_STAGES.map((stage) => {
          const items = open.filter((p) => p.stage === stage);
          return (
            <section key={stage} className="w-64 shrink-0">
              <h2 className="text-sm font-semibold mb-2 flex justify-between">
                {STAGES[stage]} <span className="muted font-normal">{items.length}</span>
              </h2>
              <ul className="space-y-2">
                {items.map((p) => <ProspectCard key={p.id} p={p} today={today} />)}
              </ul>
            </section>
          );
        })}
      </div>

      {(won.length > 0 || lost.length > 0) && (
        <div className="grid sm:grid-cols-2 gap-6">
          {[
            { title: "Ganhos", items: won },
            { title: "Perdidos", items: lost },
          ].map((g) => (
            <details key={g.title} className="card p-4">
              <summary className="font-semibold text-sm">{g.title} ({g.items.length})</summary>
              <ul className="space-y-2 mt-3">
                {g.items.map((p) => <ProspectCard key={p.id} p={p} today={today} />)}
              </ul>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
