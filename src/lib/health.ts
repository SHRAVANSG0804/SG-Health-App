// Core health calculations used across the app.

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  age: number | null;
  sex: "male" | "female" | "other" | null;
  height_cm: number | null;
  weight_kg: number | null;
  body_fat_pct: number | null;
  diet_pref: "veg" | "non_veg" | "eggetarian" | "vegan";
  activity_level: "sedentary" | "light" | "moderate" | "active" | "very_active";
  goal_type: "lose" | "gain" | "maintain" | "body_fat" | "healthy";
  goal_weight_kg: number | null;
  goal_body_fat_pct: number | null;
  goal_weeks: number | null;
  reference_image_path: string | null;
  reference_image_notes: string | null;
  plan_tier: "silver" | "gold" | "platinum";
  reward_points: number;
  emergency_hospital: string | null;
  emergency_hospital_phone: string | null;
};

export const ACTIVITY_FACTORS: Record<Profile["activity_level"], number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export function bmi(heightCm?: number | null, weightKg?: number | null) {
  if (!heightCm || !weightKg) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export function bmiCategory(v: number | null) {
  if (v == null) return "—";
  if (v < 18.5) return "Underweight";
  if (v < 25) return "Healthy";
  if (v < 30) return "Overweight";
  return "Obese";
}

/** Mifflin–St Jeor basal metabolic rate. */
export function bmr(p: Pick<Profile, "weight_kg" | "height_cm" | "age" | "sex">) {
  if (!p.weight_kg || !p.height_cm || !p.age) return null;
  const base = 10 * p.weight_kg + 6.25 * p.height_cm - 5 * p.age;
  return Math.round(p.sex === "female" ? base - 161 : p.sex === "male" ? base + 5 : base - 78);
}

export function tdee(p: Profile) {
  const b = bmr(p);
  return b ? Math.round(b * ACTIVITY_FACTORS[p.activity_level ?? "light"]) : null;
}

export type Targets = {
  bmi: number | null;
  bmr: number | null;
  tdee: number | null;
  calories: number;
  dailyAdjustment: number; // negative = deficit
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  steps: number;
  sleepHours: number;
  fastingHours: number;
  weeksToGoal: number | null;
  weeklyChangeKg: number | null;
};

/** Daily targets derived from the profile and goal. */
export function computeTargets(p: Profile): Targets {
  const t = tdee(p) ?? 2000;
  const weight = p.weight_kg ?? 70;
  const weeks = Math.max(p.goal_weeks ?? 12, 1);
  let adjustment = 0;
  let weeklyChange: number | null = null;

  if ((p.goal_type === "lose" || p.goal_type === "gain") && p.goal_weight_kg) {
    const diff = p.goal_weight_kg - weight; // negative to lose
    weeklyChange = diff / weeks;
    // 1 kg of body weight ~ 7700 kcal; clamp to safe rates
    const maxLoss = -Math.min(1000, t * 0.25);
    adjustment = Math.round(Math.max(maxLoss, Math.min(500, (diff * 7700) / (weeks * 7))));
  } else if (p.goal_type === "lose") {
    adjustment = -500;
  } else if (p.goal_type === "body_fat") {
    adjustment = -350;
  } else if (p.goal_type === "gain") {
    adjustment = 300;
  }

  const floor = p.sex === "female" ? 1200 : 1500;
  const calories = Math.max(floor, t + adjustment);
  const proteinPerKg = p.goal_type === "gain" || p.goal_type === "body_fat" ? 1.8 : 1.4;
  const proteinG = Math.round(weight * proteinPerKg);
  const fatG = Math.round((calories * 0.28) / 9);
  const carbsG = Math.max(0, Math.round((calories - proteinG * 4 - fatG * 9) / 4));
  const activityBonus = { sedentary: 0, light: 250, moderate: 500, active: 750, very_active: 1000 }[
    p.activity_level ?? "light"
  ];

  return {
    bmi: bmi(p.height_cm, p.weight_kg),
    bmr: bmr(p),
    tdee: tdee(p),
    calories,
    dailyAdjustment: calories - t,
    proteinG,
    carbsG,
    fatG,
    waterMl: Math.round((weight * 35 + activityBonus) / 50) * 50,
    steps: p.goal_type === "lose" || p.goal_type === "body_fat" ? 10000 : 8000,
    sleepHours: 8,
    fastingHours: p.goal_type === "lose" || p.goal_type === "body_fat" ? 16 : 12,
    weeksToGoal: p.goal_weight_kg ? weeks : null,
    weeklyChangeKg: weeklyChange != null ? Math.round(weeklyChange * 100) / 100 : null,
  };
}

/** Navy-method style rough estimate of a goal weight from a target body fat %. */
export function goalWeightFromBodyFat(weightKg: number, currentBf: number, targetBf: number) {
  const lean = weightKg * (1 - currentBf / 100);
  return Math.round((lean / (1 - targetBf / 100)) * 10) / 10;
}

// ---------------------------------------------------------------------------
// Meal plan
// ---------------------------------------------------------------------------
type Meal = { name: string; items: string; share: number };

const MEALS: Record<"veg" | "non_veg" | "eggetarian" | "vegan", Meal[][]> = {
  veg: [
    [
      { name: "Breakfast", items: "Vegetable poha with peanuts + 1 glass buttermilk", share: 0.25 },
      { name: "Lunch", items: "2 multigrain rotis, dal, mixed sabzi, salad, curd", share: 0.35 },
      { name: "Snack", items: "Roasted chana + green tea", share: 0.1 },
      { name: "Dinner", items: "Paneer bhurji, 1 roti, sautéed vegetables", share: 0.3 },
    ],
    [
      { name: "Breakfast", items: "Moong dal chilla with mint chutney", share: 0.25 },
      { name: "Lunch", items: "Brown rice, rajma, cucumber raita, salad", share: 0.35 },
      { name: "Snack", items: "Fruit bowl + handful of almonds", share: 0.1 },
      { name: "Dinner", items: "Vegetable daliya khichdi + curd", share: 0.3 },
    ],
    [
      { name: "Breakfast", items: "Oats upma with vegetables", share: 0.25 },
      { name: "Lunch", items: "2 jowar rotis, chole, salad", share: 0.35 },
      { name: "Snack", items: "Sprouts chaat", share: 0.1 },
      { name: "Dinner", items: "Tofu/paneer tikka, quinoa pulao", share: 0.3 },
    ],
  ],
  eggetarian: [
    [
      { name: "Breakfast", items: "2-egg vegetable omelette + 1 toast", share: 0.25 },
      { name: "Lunch", items: "2 rotis, dal, sabzi, salad, curd", share: 0.35 },
      { name: "Snack", items: "Boiled egg + fruit", share: 0.1 },
      { name: "Dinner", items: "Egg curry, brown rice, salad", share: 0.3 },
    ],
  ],
  non_veg: [
    [
      { name: "Breakfast", items: "3 egg whites + 1 whole egg scramble, toast", share: 0.25 },
      { name: "Lunch", items: "Grilled chicken, brown rice, dal, salad", share: 0.35 },
      { name: "Snack", items: "Greek yogurt + berries", share: 0.1 },
      { name: "Dinner", items: "Fish curry (light oil), 1 roti, vegetables", share: 0.3 },
    ],
    [
      { name: "Breakfast", items: "Chicken sandwich on multigrain bread", share: 0.25 },
      { name: "Lunch", items: "Chicken tikka, 2 rotis, salad, raita", share: 0.35 },
      { name: "Snack", items: "Roasted makhana + buttermilk", share: 0.1 },
      { name: "Dinner", items: "Grilled fish, quinoa, sautéed greens", share: 0.3 },
    ],
  ],
  vegan: [
    [
      { name: "Breakfast", items: "Overnight oats with soy milk, chia, banana", share: 0.25 },
      { name: "Lunch", items: "Brown rice, chana masala, salad", share: 0.35 },
      { name: "Snack", items: "Peanut butter on apple slices", share: 0.1 },
      { name: "Dinner", items: "Tofu stir-fry with vegetables, 1 roti", share: 0.3 },
    ],
  ],
};

export function mealPlanForDay(diet: Profile["diet_pref"], calories: number, dayIndex: number) {
  const plans = MEALS[diet] ?? MEALS.veg;
  const day = plans[dayIndex % plans.length];
  return day.map((m) => ({ ...m, kcal: Math.round(calories * m.share) }));
}

// ---------------------------------------------------------------------------
// Catch-up planning
// ---------------------------------------------------------------------------
export type DailyLog = {
  log_date: string;
  water_ml: number;
  calories_eaten: number;
  meals_completed: number;
  meals_missed: number;
  workout_done: boolean;
  workout_missed: boolean;
  weight_kg: number | null;
  reward_claimed?: boolean;
};

/**
 * Rebalances the next few days when meals/workouts were missed or calories overshot.
 * Spreads the calorie surplus over the next `days`, capped at 300 kcal/day so the
 * plan stays safe, and adds extra steps to make up missed workouts.
 */
export function catchUpPlan(targets: Targets, recent: DailyLog[], days = 3) {
  let surplus = 0;
  let missedWorkouts = 0;
  let missedMeals = 0;
  for (const d of recent) {
    if (d.calories_eaten > 0) surplus += d.calories_eaten - targets.calories;
    if (d.workout_missed) missedWorkouts++;
    missedMeals += d.meals_missed ?? 0;
  }
  const perDay = Math.max(-300, Math.min(300, Math.round(surplus / days)));
  const extraSteps = missedWorkouts * 2500;
  const plan = Array.from({ length: days }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i + 1);
    return {
      date: date.toISOString().slice(0, 10),
      calories: targets.calories - perDay,
      steps: targets.steps + Math.round(extraSteps / days),
      note:
        perDay > 0
          ? `Trim ~${perDay} kcal (smaller dinner portion, skip sugary snacks)`
          : perDay < 0
            ? `Add ~${-perDay} kcal (you under-ate; don't crash diet)`
            : "Stay on plan",
    };
  });
  return { surplus, missedWorkouts, missedMeals, perDay, extraSteps, plan, needed: surplus !== 0 || missedWorkouts > 0 || missedMeals > 0 };
}

// ---------------------------------------------------------------------------
// Subscription tiers
// ---------------------------------------------------------------------------
export const TIERS = {
  silver: {
    name: "Silver",
    price: "Free",
    features: [
      "Profile, BMI & goals",
      "Activity, sleep, water & fasting tracking",
      "Calorie-deficit diet plan",
      "Challenges & friends groups",
      "Weekly reports (CSV)",
    ],
  },
  gold: {
    name: "Gold",
    price: "₹299 / month",
    features: [
      "Everything in Silver",
      "AI health coach (text + voice)",
      "Catch-up planning",
      "Monthly reports + printable PDF",
      "Free consultation every fortnight",
      "2x reward points",
    ],
  },
  platinum: {
    name: "Platinum",
    price: "₹699 / month",
    features: [
      "Everything in Gold",
      "Free consultation every Sunday",
      "Reference-image goal setting",
      "Guardian access & emergency nurse/caretaker connect",
      "Priority community event booking",
      "3x reward points + partner discounts",
    ],
  },
} as const;

export type Tier = keyof typeof TIERS;
const TIER_RANK: Record<Tier, number> = { silver: 0, gold: 1, platinum: 2 };
export function hasTier(current: Tier, required: Tier) {
  return TIER_RANK[current] >= TIER_RANK[required];
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Current time in ms (server components render once per request). */
export function nowMs() {
  return Date.now();
}

/** ISO date (YYYY-MM-DD) `offset` days from today; negative for the past. */
export function isoDay(offset = 0) {
  return new Date(nowMs() + offset * 864e5).toISOString().slice(0, 10);
}
