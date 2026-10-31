import { loadContext } from "@/lib/data";
import { bmiCategory } from "@/lib/health";
import { Card, Notice, PageHeader, Stat } from "@/components/ui";
import { VoiceProfileInput } from "@/components/VoiceProfileInput";
import { saveProfile, uploadReferenceImage } from "./actions";

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const sp = await searchParams;
  const { supabase, profile: p, targets } = await loadContext();
  let imageUrl: string | null = null;
  if (p.reference_image_path) {
    const { data } = await supabase.storage.from("reference-images").createSignedUrl(p.reference_image_path, 3600);
    imageUrl = data?.signedUrl ?? null;
  }

  const sel = (name: string, value: string | null, options: [string, string][]) => (
    <select className="input" name={name} id={name} defaultValue={value ?? ""}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
  const field = (name: string, label: string, value: unknown, props: Record<string, unknown> = {}) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input className="input" id={name} name={name} defaultValue={value == null ? "" : String(value)} {...props} />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Profile & goals" subtitle="Everything else in the app (diet, water, steps, fasting) is calculated from this." />
      {sp.welcome && <Notice tone="success">Welcome! Fill in your details to get your personalised plan.</Notice>}
      {sp.saved && <Notice tone="success">Saved. Your targets have been recalculated.</Notice>}
      {typeof sp.error === "string" && <Notice tone="error">{sp.error}</Notice>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="BMI" value={targets.bmi ?? "—"} sub={bmiCategory(targets.bmi)} />
        <Stat label="BMR / TDEE" value={targets.bmr ? `${targets.bmr} / ${targets.tdee}` : "—"} sub="kcal per day" />
        <Stat label="Daily calories" value={targets.calories} sub={`P ${targets.proteinG}g · C ${targets.carbsG}g · F ${targets.fatG}g`} />
        <Stat label="Goal" value={p.goal_weight_kg ? `${p.goal_weight_kg} kg` : p.goal_type} sub={targets.weeklyChangeKg != null ? `${targets.weeklyChangeKg} kg / week` : undefined} />
      </div>

      <Card title="Your details">
        <form id="profile-form" action={saveProfile} className="space-y-5">
          <VoiceProfileInput formId="profile-form" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {field("full_name", "Full name", p.full_name)}
            {field("age", "Age", p.age, { type: "number", min: 10, max: 110 })}
            <div>
              <label className="label" htmlFor="sex">Sex</label>
              {sel("sex", p.sex, [["", "Select"], ["male", "Male"], ["female", "Female"], ["other", "Other"]])}
            </div>
            {field("height_cm", "Height (cm)", p.height_cm, { type: "number", step: "0.1" })}
            {field("weight_kg", "Weight (kg)", p.weight_kg, { type: "number", step: "0.1" })}
            {field("body_fat_pct", "Body fat % (optional)", p.body_fat_pct, { type: "number", step: "0.1" })}
            <div>
              <label className="label" htmlFor="diet_pref">Food preference</label>
              {sel("diet_pref", p.diet_pref, [["veg", "Vegetarian"], ["non_veg", "Non-vegetarian"], ["eggetarian", "Eggetarian"], ["vegan", "Vegan"]])}
            </div>
            <div>
              <label className="label" htmlFor="activity_level">Activity level</label>
              {sel("activity_level", p.activity_level, [
                ["sedentary", "Sedentary (desk job)"],
                ["light", "Light (1–3 workouts/week)"],
                ["moderate", "Moderate (3–5/week)"],
                ["active", "Active (6–7/week)"],
                ["very_active", "Very active (athlete)"],
              ])}
            </div>
          </div>

          <h3 className="pt-2 font-semibold">Goal</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label" htmlFor="goal_type">Goal type</label>
              {sel("goal_type", p.goal_type, [
                ["lose", "Lose weight"],
                ["gain", "Gain weight"],
                ["body_fat", "Reach a body-fat %"],
                ["maintain", "Maintain"],
                ["healthy", "Just a healthier lifestyle"],
              ])}
            </div>
            {field("goal_weight_kg", "Goal weight (kg)", p.goal_weight_kg, { type: "number", step: "0.1" })}
            {field("change_kg", "…or how much to lose/gain (kg)", "", { type: "number", step: "0.1" })}
            {field("goal_body_fat_pct", "Target body fat %", p.goal_body_fat_pct, { type: "number", step: "0.1" })}
            {field("goal_weeks", "Timeframe (weeks)", p.goal_weeks ?? 12, { type: "number", min: 1 })}
          </div>
          <button className="btn" type="submit">Save profile</button>
        </form>
      </Card>

      <Card title="Reference image — “this is how I want to look”">
        <p className="mb-3 text-sm text-slate-500">
          Upload a photo (or an AI-generated image) of the physique you&apos;re aiming for. The AI estimates the target body-fat %
          and we calculate your goal weight and plan from it. Images are private to you.
        </p>
        <div className="flex flex-col gap-4 sm:flex-row">
          {imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="Your reference" className="h-48 w-48 rounded-xl object-cover" />
          )}
          <div className="flex-1 space-y-3">
            {p.reference_image_notes && <Notice>{p.reference_image_notes}</Notice>}
            <form action={uploadReferenceImage} className="flex flex-wrap items-center gap-3">
              <input type="file" name="image" accept="image/*" required className="text-sm" />
              <button className="btn" type="submit">Upload & analyse</button>
            </form>
          </div>
        </div>
      </Card>
    </div>
  );
}
