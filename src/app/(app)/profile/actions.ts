"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { aiEnabled, askClaude } from "@/lib/ai";
import { goalWeightFromBodyFat } from "@/lib/health";

const num = (v: FormDataEntryValue | null) => {
  const n = parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : null;
};

export async function saveProfile(formData: FormData) {
  const { supabase, user } = await requireUser();
  const weight = num(formData.get("weight_kg"));
  const goalType = String(formData.get("goal_type") || "lose");
  let goalWeight = num(formData.get("goal_weight_kg"));
  const changeKg = num(formData.get("change_kg"));
  const bf = num(formData.get("body_fat_pct"));
  const goalBf = num(formData.get("goal_body_fat_pct"));

  // "How much to lose/gain" overrides goal weight if given
  if (weight && changeKg) goalWeight = goalType === "gain" ? weight + changeKg : weight - changeKg;
  // Body-fat goal -> derive goal weight
  if (goalType === "body_fat" && weight && bf && goalBf && !goalWeight) goalWeight = goalWeightFromBodyFat(weight, bf, goalBf);

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: String(formData.get("full_name") ?? ""),
      age: num(formData.get("age")),
      sex: formData.get("sex") || null,
      height_cm: num(formData.get("height_cm")),
      weight_kg: weight,
      body_fat_pct: bf,
      diet_pref: formData.get("diet_pref") || "veg",
      activity_level: formData.get("activity_level") || "light",
      goal_type: goalType,
      goal_weight_kg: goalWeight,
      goal_body_fat_pct: goalBf,
      goal_weeks: num(formData.get("goal_weeks")) ?? 12,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);
  if (error) redirect(`/profile?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/", "layout");
  redirect("/profile?saved=1");
}

/** Upload a "this is how I want to look" image and (optionally) let AI estimate the target. */
export async function uploadReferenceImage(formData: FormData) {
  const { supabase, user } = await requireUser();
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) redirect("/profile?error=Please+choose+an+image");
  if (file.size > 3.5 * 1024 * 1024) redirect("/profile?error=Image+must+be+under+3.5MB");
  const mediaType = file.type as "image/jpeg" | "image/png" | "image/webp" | "image/gif";
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mediaType)) redirect("/profile?error=Use+a+JPG,+PNG,+WEBP+or+GIF");

  const ext = file.name.split(".").pop() || "jpg";
  const path = `${user.id}/reference-${Date.now()}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const { error } = await supabase.storage.from("reference-images").upload(path, bytes, { contentType: mediaType, upsert: true });
  if (error) redirect(`/profile?error=${encodeURIComponent(error.message)}`);

  const update: Record<string, unknown> = { reference_image_path: path };
  if (aiEnabled()) {
    try {
      const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      const text = await askClaude({
        system:
          "You are a fitness assessment assistant. From a reference physique photo, estimate the visible body-fat percentage range and describe the physique briefly. Never identify people. Reply ONLY with JSON: {\"body_fat_pct\": number, \"summary\": string, \"suggested_goal_type\": \"lose\"|\"gain\"|\"body_fat\"|\"healthy\"}.",
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: mediaType, data: bytes.toString("base64") } },
              {
                type: "text",
                text: `This is how the user wants to look. User: ${profile?.sex ?? "unknown sex"}, ${profile?.height_cm ?? "?"} cm, ${profile?.weight_kg ?? "?"} kg, current body fat ${profile?.body_fat_pct ?? "unknown"}%.`,
              },
            ],
          },
        ],
        maxTokens: 1000,
      });
      const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
      if (typeof json.body_fat_pct === "number") {
        update.goal_body_fat_pct = json.body_fat_pct;
        update.goal_type = "body_fat";
        if (profile?.weight_kg && profile?.body_fat_pct) {
          update.goal_weight_kg = goalWeightFromBodyFat(profile.weight_kg, profile.body_fat_pct, json.body_fat_pct);
        }
      }
      update.reference_image_notes = String(json.summary ?? "");
    } catch {
      update.reference_image_notes = "Image saved. AI analysis was unavailable — set your target body fat manually.";
    }
  } else {
    update.reference_image_notes = "Image saved. Add ANTHROPIC_API_KEY to enable AI analysis of your reference image.";
  }
  await supabase.from("profiles").update(update).eq("id", user.id);
  revalidatePath("/profile");
  redirect("/profile?saved=1");
}
