import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { aiEnabled, askClaude } from "@/lib/ai";
import { getProfile, getDailyLog } from "@/lib/data";
import { computeTargets, hasTier } from "@/lib/health";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { message } = (await request.json()) as { message?: string };
  const text = (message ?? "").trim().slice(0, 2000);
  if (!text) return NextResponse.json({ error: "Empty message" }, { status: 400 });

  const profile = await getProfile(supabase, user);
  const targets = computeTargets(profile);
  const log = await getDailyLog(supabase, user.id);
  const { data: history } = await supabase
    .from("coach_messages").select("role,content").eq("user_id", user.id)
    .order("created_at", { ascending: false }).limit(20);

  await supabase.from("coach_messages").insert({ user_id: user.id, role: "user", content: text });

  let reply: string;
  if (!hasTier(profile.plan_tier ?? "silver", "gold")) {
    reply = fallbackCoach(text, targets, log.water_ml) + "\n\n(Upgrade to Gold for the full AI coach.)";
  } else if (!aiEnabled()) {
    reply = fallbackCoach(text, targets, log.water_ml);
  } else {
    const system = `You are "Coach SG", a warm, practical health and fitness coach inside the SG Health app.
Keep replies short (under 150 words), conversational and actionable; they may be read aloud.
Prefer Indian food examples and respect the user's diet preference.
You are not a doctor: for symptoms, injuries, medication or anything urgent, advise seeing a professional, and for emergencies tell them to use the SOS button or call 112.

User profile: ${JSON.stringify({
      name: profile.full_name, age: profile.age, sex: profile.sex, height_cm: profile.height_cm, weight_kg: profile.weight_kg,
      body_fat_pct: profile.body_fat_pct, diet: profile.diet_pref, activity: profile.activity_level, goal: profile.goal_type,
      goal_weight_kg: profile.goal_weight_kg, goal_weeks: profile.goal_weeks,
    })}
Daily targets: ${JSON.stringify({ calories: targets.calories, protein_g: targets.proteinG, water_ml: targets.waterMl, steps: targets.steps, fasting_hours: targets.fastingHours })}
Today so far: ${JSON.stringify({ water_ml: log.water_ml, calories_eaten: log.calories_eaten, meals_completed: log.meals_completed, meals_missed: log.meals_missed, workout_done: log.workout_done })}`;

    const messages: Anthropic.Beta.BetaMessageParam[] = [
      ...(history ?? []).reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      { role: "user", content: text },
    ];
    // The API requires the first message to be from the user
    while (messages.length && messages[0].role !== "user") messages.shift();
    try {
      reply = await askClaude({ system, messages });
    } catch (e) {
      console.error("coach error", e);
      reply = fallbackCoach(text, targets, log.water_ml);
    }
  }

  await supabase.from("coach_messages").insert({ user_id: user.id, role: "assistant", content: reply });
  return NextResponse.json({ reply });
}

export async function DELETE() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  await supabase.from("coach_messages").delete().eq("user_id", user.id);
  return NextResponse.json({ ok: true });
}

function fallbackCoach(q: string, t: ReturnType<typeof computeTargets>, water: number) {
  const s = q.toLowerCase();
  if (/water|drink|hydrat/.test(s)) return `Your water target is ${t.waterMl} ml. You've had ${water} ml today — about ${Math.max(0, Math.ceil((t.waterMl - water) / 250))} more glasses to go.`;
  if (/calorie|eat|diet|food|meal/.test(s)) return `Aim for about ${t.calories} kcal today with ${t.proteinG} g protein. Check the Diet Plan page for meal ideas.`;
  if (/step|walk|cardio/.test(s)) return `Your step goal is ${t.steps.toLocaleString()}. A brisk 10-minute walk after each meal adds ~3,000 steps.`;
  if (/fast/.test(s)) return `Try a ${t.fastingHours}-hour fast. Start it after dinner and break it with a protein-rich meal.`;
  if (/sleep/.test(s)) return "Aim for 7–9 hours. Keep a fixed bedtime, avoid screens 30 minutes before bed and limit caffeine after 2 pm.";
  if (/pain|chest|breath|dizzy|faint|emergency/.test(s)) return "That could be serious. Please use the SOS button or call 112 right away, and consult a doctor.";
  return "I'm running in basic mode (no AI key configured). Ask me about water, calories, steps, fasting or sleep!";
}
