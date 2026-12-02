"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { STAGES, pick } from "@/lib/labels";
import { num, str } from "@/lib/format";

function done() {
  revalidatePath("/prospeccoes");
  revalidatePath("/");
}

function fields(fd: FormData) {
  const prob = num(fd, "probability");
  return {
    name: str(fd, "name"),
    company: str(fd, "company"),
    contact: str(fd, "contact"),
    source: str(fd, "source"),
    estimated_value: num(fd, "estimated_value"),
    probability: prob === null ? null : Math.max(0, Math.min(100, Math.round(prob))),
    next_action: str(fd, "next_action"),
    next_action_date: str(fd, "next_action_date"),
    notes: str(fd, "notes"),
  };
}

export async function createProspect(fd: FormData) {
  const data = fields(fd);
  if (!data.name) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("prospects")
    .insert({ ...data, stage: pick(STAGES, str(fd, "stage")) ?? "lead" });
  if (error) throw new Error(error.message);
  done();
}

export async function updateProspect(fd: FormData) {
  const id = str(fd, "id");
  const data = fields(fd);
  if (!id || !data.name) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("prospects")
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  done();
}

export async function moveProspect(fd: FormData) {
  const id = str(fd, "id");
  const stage = pick(STAGES, str(fd, "stage"));
  if (!id || !stage) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("prospects")
    .update({ stage, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  done();
}

export async function deleteProspect(fd: FormData) {
  const id = str(fd, "id");
  if (!id) return;
  const supabase = await createClient();
  const { error } = await supabase.from("prospects").delete().eq("id", id);
  if (error) throw new Error(error.message);
  done();
}
