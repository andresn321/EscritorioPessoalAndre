import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AutoSubmitSelect } from "@/components/AutoSubmitSelect";
import { FEE_TYPE, PRIORITY, PROJECT_KIND, PROJECT_STATUS, TASK_STATUS } from "@/lib/labels";
import { dueTone, fmtDate, fmtMoney, todayISO } from "@/lib/format";
import {
  createProject,
  createTask,
  deleteTask,
  updateProjectStatus,
  updateTask,
} from "./actions";

type Project = {
  id: string;
  name: string;
  client: string | null;
  kind: keyof typeof PROJECT_KIND;
  status: keyof typeof PROJECT_STATUS;
  due_date: string | null;
  fee_type: keyof typeof FEE_TYPE | null;
  fee_value: number | null;
};

type Task = {
  id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  priority: 1 | 2 | 3;
  status: keyof typeof TASK_STATUS;
  project_id: string | null;
  completed_at: string | null;
};

const VIEWS = { abertas: "Em aberto", concluidas: "Concluídas", todas: "Todas" } as const;

export default async function DemandasPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string; p?: string }>;
}) {
  const sp = await searchParams;
  const view = (sp.v && sp.v in VIEWS ? sp.v : "abertas") as keyof typeof VIEWS;
  const projectFilter = sp.p ?? null;

  const supabase = await createClient();
  let q = supabase
    .from("tasks")
    .select("id,title,notes,due_date,priority,status,project_id,completed_at")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("priority", { ascending: true })
    .order("created_at", { ascending: true });
  if (view === "abertas") q = q.neq("status", "concluida");
  if (view === "concluidas") q = q.eq("status", "concluida");
  if (projectFilter) q = q.eq("project_id", projectFilter);

  const [{ data: tasks }, { data: projects }] = await Promise.all([
    q.limit(300).returns<Task[]>(),
    supabase
      .from("projects")
      .select("id,name,client,kind,status,due_date,fee_type,fee_value")
      .order("status")
      .order("name")
      .returns<Project[]>(),
  ]);

  const projectById = new Map((projects ?? []).map((p) => [p.id, p]));
  const activeProjects = (projects ?? []).filter((p) => p.status === "ativo" || p.status === "pausado");
  const today = todayISO();

  const href = (v: string, p: string | null) => {
    const params = new URLSearchParams();
    if (v !== "abertas") params.set("v", v);
    if (p) params.set("p", p);
    const s = params.toString();
    return `/demandas${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">Gestão</p>
        <h1 className="serif text-3xl font-semibold">Demandas</h1>
      </header>

      <div className="grid lg:grid-cols-[1fr_300px] gap-8 items-start">
        <section className="space-y-4 min-w-0">
          <details className="card p-4" open={(tasks ?? []).length === 0}>
            <summary className="font-semibold">+ Nova demanda</summary>
            <form action={createTask} className="grid sm:grid-cols-2 gap-3 mt-4">
              <label className="field sm:col-span-2">
                <span>Título</span>
                <input name="title" required placeholder="Ex.: Revisar SHA da rodada seed" />
              </label>
              <label className="field">
                <span>Prazo</span>
                <input name="due_date" type="date" />
              </label>
              <label className="field">
                <span>Prioridade</span>
                <select name="priority" defaultValue="2">
                  {Object.entries(PRIORITY).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </label>
              <label className="field sm:col-span-2">
                <span>Projeto / cliente</span>
                <select name="project_id" defaultValue={projectFilter ?? ""}>
                  <option value="">— Sem projeto —</option>
                  {activeProjects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}{p.client ? ` · ${p.client}` : ""}</option>
                  ))}
                </select>
              </label>
              <label className="field sm:col-span-2">
                <span>Notas</span>
                <textarea name="notes" rows={2} />
              </label>
              <div className="sm:col-span-2">
                <button className="btn-primary">Adicionar</button>
              </div>
            </form>
          </details>

          <div className="flex flex-wrap gap-2 items-center text-sm">
            {Object.entries(VIEWS).map(([k, v]) => (
              <Link key={k} href={href(k, projectFilter)} className={`pill ${view === k ? "pill-accent" : ""}`}>
                {v}
              </Link>
            ))}
            {projectFilter && (
              <Link href={href(view, null)} className="pill">
                {projectById.get(projectFilter)?.name ?? "Projeto"} ✕
              </Link>
            )}
          </div>

          <ul className="space-y-2">
            {(tasks ?? []).length === 0 && (
              <li className="card p-6 text-sm muted">Nenhuma demanda nesta visão.</li>
            )}
            {(tasks ?? []).map((t) => {
              const tone = t.status === "concluida" ? "" : dueTone(t.due_date, today);
              const project = t.project_id ? projectById.get(t.project_id) : null;
              return (
                <li key={t.id} className="card p-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="flex-1 min-w-[12rem]">
                      <p className={`font-medium ${t.status === "concluida" ? "line-through muted" : ""}`}>{t.title}</p>
                      <div className="flex flex-wrap gap-2 mt-1.5 text-xs">
                        {project && <span className="pill">{project.name}</span>}
                        <span className={`pill ${tone ? `pill-${tone}` : ""}`}>
                          {t.due_date ? `Prazo ${fmtDate(t.due_date)}` : "Sem prazo"}
                        </span>
                        <span className={`pill ${t.priority === 1 ? "pill-danger" : ""}`}>
                          {PRIORITY[t.priority]}
                        </span>
                      </div>
                      {t.notes && <p className="text-sm muted mt-2 whitespace-pre-wrap">{t.notes}</p>}
                    </div>
                    <form action={updateTask} className="w-40">
                      <input type="hidden" name="id" value={t.id} />
                      <AutoSubmitSelect name="status" label="Status" defaultValue={t.status} options={TASK_STATUS} />
                    </form>
                  </div>
                  <details className="mt-3">
                    <summary className="text-xs muted">Editar</summary>
                    <form action={updateTask} className="grid sm:grid-cols-2 gap-3 mt-3">
                      <input type="hidden" name="id" value={t.id} />
                      <label className="field sm:col-span-2">
                        <span>Título</span>
                        <input name="title" defaultValue={t.title} required />
                      </label>
                      <label className="field">
                        <span>Prazo</span>
                        <input name="due_date" type="date" defaultValue={t.due_date ?? ""} />
                      </label>
                      <label className="field">
                        <span>Prioridade</span>
                        <select name="priority" defaultValue={String(t.priority)}>
                          {Object.entries(PRIORITY).map(([k, v]) => (
                            <option key={k} value={k}>{v}</option>
                          ))}
                        </select>
                      </label>
                      <label className="field sm:col-span-2">
                        <span>Projeto</span>
                        <select name="project_id" defaultValue={t.project_id ?? ""}>
                          <option value="">— Sem projeto —</option>
                          {(projects ?? []).map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="field sm:col-span-2">
                        <span>Notas</span>
                        <textarea name="notes" rows={3} defaultValue={t.notes ?? ""} />
                      </label>
                      <div className="sm:col-span-2 flex items-center gap-4">
                        <button className="btn-primary">Salvar</button>
                        <button formAction={deleteTask} className="btn-danger">Excluir</button>
                      </div>
                    </form>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="space-y-4">
          <h2 className="font-semibold">Projetos e clientes</h2>
          <ul className="space-y-2">
            {(projects ?? []).map((p) => (
              <li key={p.id} className="card p-3">
                <Link href={href(view, p.id)} className="font-medium hover:underline">{p.name}</Link>
                <p className="text-xs muted mt-0.5">
                  {[p.client, PROJECT_KIND[p.kind], p.fee_type ? `${FEE_TYPE[p.fee_type]} ${p.fee_value ? fmtMoney(p.fee_value) : ""}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <form action={updateProjectStatus} className="mt-2">
                  <input type="hidden" name="id" value={p.id} />
                  <AutoSubmitSelect name="status" label="Status do projeto" defaultValue={p.status} options={PROJECT_STATUS} className="!py-1 !text-xs" />
                </form>
              </li>
            ))}
          </ul>
          <details className="card p-4">
            <summary className="font-semibold text-sm">+ Novo projeto</summary>
            <form action={createProject} className="space-y-3 mt-3">
              <label className="field"><span>Nome</span><input name="name" required /></label>
              <label className="field"><span>Cliente</span><input name="client" /></label>
              <label className="field">
                <span>Tipo</span>
                <select name="kind" defaultValue="consultivo">
                  {Object.entries(PROJECT_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="field"><span>Início</span><input name="start_date" type="date" /></label>
                <label className="field"><span>Prazo</span><input name="due_date" type="date" /></label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="field">
                  <span>Honorários</span>
                  <select name="fee_type" defaultValue="">
                    <option value="">—</option>
                    {Object.entries(FEE_TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label className="field"><span>Valor (R$)</span><input name="fee_value" inputMode="decimal" /></label>
              </div>
              <label className="field"><span>Descrição</span><textarea name="description" rows={2} /></label>
              <button className="btn-primary w-full">Criar projeto</button>
            </form>
          </details>
        </aside>
      </div>
    </div>
  );
}
