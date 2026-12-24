export interface MacroTargets {
  kcal: number;
  p: number; // Proteine (g)
  c: number; // Carboidrati (g)
  f: number; // Lipidi (g)
  fiber?: number; // Fibre (g)
}

export interface MealFoodItem {
  name: string;
  grams: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
  fiber?: number; // Fibre (g)
  per100g?: {
    kcal: number;
    p: number;
    c: number;
    f: number;
    fiber: number;
  };
  equivalents?: { name: string; grams: number }[];
}

export interface MealTemplate {
  id: string;
  name: string; // es. "Colazione", "Post-Workout"
  p: number;
  c: number;
  f: number;
  fiber?: number; // Fibre (g)
  items: MealFoodItem[];
}

// Documento: clients/{kvcId}/nutrition_plans/{planId}
export interface NutritionPlan {
  id?: string;
  isActive: boolean;
  createdAt: string; // ISO string
  mode: "structured_meals" | "macro_targets_only";
  metabolicProfile: {
    formula: "Katch-McArdle" | "Cunningham" | "Mifflin-St Jeor" | "LARN";
    weightKg: number;
    ffmKg?: number;
    bmr: number;
    lafOn: number;
    lafOff: number;
    lafWeeklyAvg: number;
    tdeeWeeklyAvg: number;
  };
  targets: {
    goal: "hypertrophy" | "recomp" | "cut" | "endurance";
    cyclingEnabled: boolean;
    dayOn: MacroTargets;
    dayOff: MacroTargets;
  };
  mealsTemplate: MealTemplate[];
}

export interface MealLogEntry {
  mealId: string;
  status: "completed_as_planned" | "custom_logged" | "skipped";
  kcal: number;
  p: number;
  c: number;
  f: number;
  fiber?: number;
}

// Documento: clients/{kvcId}/food_logs/{YYYY-MM-DD}
export interface DailyFoodLog {
  planId: string;
  dayType: "ON" | "OFF";
  morningCheckIn?: {
    weightKg?: number;
    energy?: number; // 1-5
    hunger?: number; // 1-5
    sleep?: number;  // 1-5
  };
  waterMl: number;
  mealsLog: MealLogEntry[];
  totalsConsumed: MacroTargets;
  adherenceScore: number; // 0-100%
}