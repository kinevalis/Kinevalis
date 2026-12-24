import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
  writeBatch,
  documentId
} from "firebase/firestore";
// Adatta il percorso al tuo file di inizializzazione Firebase (es. "../firebase" o "./firebaseConfig")
import { db } from "../lib/firebase";
import { NutritionPlan, DailyFoodLog } from "../types/nutrition";

// 1. [KVO] Salva un nuovo piano nutrizionale e disattiva eventuali piani precedenti
export async function salvaPianoNutrizionale(
  kvcId: string,
  planData: Omit<NutritionPlan, "id" | "isActive" | "createdAt">
): Promise<string> {
  const plansCol = collection(db, "clients", kvcId, "nutrition_plans");
  const activeSnap = await getDocs(query(plansCol, where("isActive", "==", true)));

  const batch = writeBatch(db);

  // Disattiva i vecchi piani attivi conservandoli nello storico del cliente
  activeSnap.forEach((docSnap) => {
    batch.update(docSnap.ref, { isActive: false });
  });

  const newPlanId = `plan_${Date.now()}`;
  const newPlanRef = doc(plansCol, newPlanId);

  batch.set(newPlanRef, {
    ...planData,
    isActive: true,
    createdAt: new Date().toISOString()
  });

  await batch.commit();
  return newPlanId;
}

// 2. [KVO & KVC] Recupera il piano nutrizionale attualmente attivo per il cliente
export async function getPianoNutrizionaleAttivo(
  kvcId: string
): Promise<NutritionPlan | null> {
  const plansCol = collection(db, "clients", kvcId, "nutrition_plans");
  const snap = await getDocs(query(plansCol, where("isActive", "==", true)));

  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  return { id: docSnap.id, ...(docSnap.data() as NutritionPlan) };
}

// 3. [KVC] Salva o aggiorna parzialmente il diario di una data (formato "YYYY-MM-DD")
export async function salvaDiarioGiornaliero(
  kvcId: string,
  dateStr: string,
  partialLog: Partial<DailyFoodLog>
): Promise<void> {
  const logRef = doc(db, "clients", kvcId, "food_logs", dateStr);
  await setDoc(logRef, partialLog, { merge: true });
}

// 4. [KVO] Recupera lo storico dei log per il check-in 14-21 giorni
export async function getStoricoDiario(
  kvcId: string,
  startDate: string, // es. "2026-12-01"
  endDate: string    // es. "2026-12-24"
): Promise<Record<string, DailyFoodLog>> {
  const logsCol = collection(db, "clients", kvcId, "food_logs");
  const q = query(
    logsCol,
    where(documentId(), ">=", startDate),
    where(documentId(), "<=", endDate)
  );

  const snap = await getDocs(q);
  const storico: Record<string, DailyFoodLog> = {};
  snap.forEach((d) => {
    storico[d.id] = d.data() as DailyFoodLog;
  });
  return storico;
}