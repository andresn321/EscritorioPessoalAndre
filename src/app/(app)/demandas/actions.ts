"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { FEE_TYPE, PROJECT_KIND, PROJECT_STATUS, TASK_STATUS, pick } from "@/lib/labels";
import { num, str } from "@/lib/format";

function done() {
  revalidatePath("/demandas");
  revalidatePath("/");
}

export async function createTask(fd: FormData) {
  const title = str(fd, "title");
  if (!title) return;
  const priority = Number(str(fd, "priority") ?? 2);
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert({
    title,
    notes: str(fd, "notes"),
    due_date: str(fd, "due_date"),
    priority: [1, 2, 3].includes(priority) ? priority : 2,
    project_id: str(fd, "project_id"),
  });
  if (error) throw new Error(error.message);
  done();
}

export async function updateTask(fd: FormData) {
  const id = str(fd, "id");
  if (!id) return;
  const patch: Record<string, unknown> = {};
  if (fd.has("title")) {
    const title = str(fd, "title");
    if (title) patch.title = title;
  }
  if (fd.has("notes")) patch.notes = str(fd, "notes");
  if (fd.has("due_date")) patch.due_date = str(fd, "due_date");
  if (fd.has("project_id")) patch.project_id = str(fd, "project_id");
  if (fd.has("priority")) {
    const p = Number(str(fd, "priority"));
    if ([1, 2, 3].includes(p)) patch.priority = p;
  }
  if (fd.has("status")) {
    const status = pick(TASK_STATUS, str(fd, "status"));
    if (status) {
      patch.status = status;
      patch.completed_at = status === "concluida" ? new Date().toISOString() : null;
    }
  }
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
  done();
}

export async function deleteTask(fd: FormData) {
  const id = str(fd, "id");
  if (!id) return;
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) throw new Error(error.message);
  done();
}

export async function createProject(fd: FormData) {
  const name = str(fd, "name");
  if (!name) return;
  const supabase = await createClient();
  const { error } = await supabase.from("projects").insert({
    name,
    client: str(fd, "client"),
    kind: pick(PROJECT_KIND, str(fd, "kind")) ?? "consultivo",
    description: str(fd, "description"),
    start_date: str(fd, "start_date"),
    due_date: str(fd, "due_date"),
    fee_type: pick(FEE_TYPE, str(fd, "fee_type")),
    fee_value: num(fd, "fee_value"),
  });
  if (error) throw new Error(error.message);
  done();
}

export async function updateProjectStatus(fd: FormData) {
  const id = str(fd, "id");
  const status = pick(PROJECT_STATUS, str(fd, "status"));
  if (!id || !status) return;
  const supabase = await createClient();
  const { error } = await supabase.from("projects").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  done();
}
