"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { fsrs, Rating, type Card, type Grade } from "ts-fsrs";
import { createClient } from "@/lib/supabase/server";
import { str } from "@/lib/format";

const scheduler = fsrs();

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export async function createTopic(fd: FormData) {
  const title = str(fd, "title");
  const module = str(fd, "module");
  if (!title || !module) return;
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("topics")
    .select("position")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const slug = `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`;
  const { error } = await supabase.from("topics").insert({
    slug,
    module,
    title,
    description: str(fd, "description"),
    position: (last?.position ?? 0) + 10,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/estudo");
  redirect(`/estudo/${slug}`);
}

export async function createFlashcard(fd: FormData) {
  const topicId = str(fd, "topic_id");
  const slug = str(fd, "slug");
  const front = str(fd, "front");
  const back = str(fd, "back");
  if (!topicId || !front || !back) return;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("flashcards")
    .insert({ topic_id: topicId, front, back })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const { error: e2 } = await supabase
    .from("review_items")
    .insert({ item_type: "flashcard", item_id: data.id, topic_id: topicId });
  if (e2) throw new Error(e2.message);
  revalidatePath(`/estudo/${slug}`);
  revalidatePath("/estudo");
  revalidatePath("/");
}

export async function deleteFlashcard(fd: FormData) {
  const id = str(fd, "id");
  const slug = str(fd, "slug");
  if (!id) return;
  const supabase = await createClient();
  // review_logs referencia review_items; apaga em cadeia de forma explícita.
  const { data: items } = await supabase
    .from("review_items")
    .select("id")
    .eq("item_type", "flashcard")
    .eq("item_id", id);
  const ids = (items ?? []).map((i) => i.id);
  if (ids.length) {
    await supabase.from("review_logs").delete().in("review_item_id", ids);
    await supabase.from("review_items").delete().in("id", ids);
  }
  const { error } = await supabase.from("flashcards").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/estudo/${slug}`);
  revalidatePath("/estudo");
  revalidatePath("/");
}

export async function enrollQuestion(fd: FormData) {
  const id = str(fd, "id");
  const topicId = str(fd, "topic_id");
  const slug = str(fd, "slug");
  if (!id || !topicId) return;
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("review_items")
    .select("id")
    .eq("item_type", "question")
    .eq("item_id", id)
    .maybeSingle();
  if (!existing) {
    const { error } = await supabase
      .from("review_items")
      .insert({ item_type: "question", item_id: id, topic_id: topicId });
    if (error) throw new Error(error.message);
  }
  revalidatePath(`/estudo/${slug}`);
}

export async function toggleLesson(fd: FormData) {
  const id = str(fd, "id");
  const slug = str(fd, "slug");
  const completed = str(fd, "completed") === "1";
  if (!id) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("lessons")
    .update({ completed_at: completed ? null : new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath(`/estudo/${slug}`);
}

export async function gradeReview(fd: FormData) {
  const id = str(fd, "id");
  const rating = Number(str(fd, "rating"));
  if (!id || ![Rating.Again, Rating.Hard, Rating.Good, Rating.Easy].includes(rating)) return;
  const topic = str(fd, "topic");

  const supabase = await createClient();
  const { data: item, error } = await supabase
    .from("review_items")
    .select("id,due,stability,difficulty,elapsed_days,scheduled_days,learning_steps,reps,lapses,state,last_review")
    .eq("id", id)
    .single();
  if (error || !item) throw new Error(error?.message ?? "Item não encontrado");

  const card: Card = {
    due: new Date(item.due),
    stability: item.stability,
    difficulty: item.difficulty,
    elapsed_days: item.elapsed_days,
    scheduled_days: item.scheduled_days,
    learning_steps: item.learning_steps,
    reps: item.reps,
    lapses: item.lapses,
    state: item.state,
    last_review: item.last_review ? new Date(item.last_review) : undefined,
  };
  const now = new Date();
  const { card: next } = scheduler.next(card, now, rating as Grade);

  const { error: e1 } = await supabase
    .from("review_items")
    .update({
      due: next.due.toISOString(),
      stability: next.stability,
      difficulty: next.difficulty,
      elapsed_days: next.elapsed_days,
      scheduled_days: next.scheduled_days,
      learning_steps: next.learning_steps,
      reps: next.reps,
      lapses: next.lapses,
      state: next.state,
      last_review: now.toISOString(),
    })
    .eq("id", id);
  if (e1) throw new Error(e1.message);
  await supabase.from("review_logs").insert({ review_item_id: id, rating, state: card.state });

  revalidatePath("/estudo");
  revalidatePath("/");
  redirect(`/estudo/revisar${topic ? `?t=${encodeURIComponent(topic)}` : ""}`);
}
