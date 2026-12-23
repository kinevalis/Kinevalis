import { useEffect, useState } from 'react';
import type { EquipmentType, MuscleGroup } from '../types/training';
import { getTechnicalExerciseIllustrationPair } from './exerciseTechnicalIllustrations';

export const FREE_EXERCISE_DB_JSON_URL =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
export const FREE_EXERCISE_DB_IMG_BASE =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
export const EXERCISE_PHOTO_CACHE_KEY = 'kinevalis_free_exercise_db_index_v1';

const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

/**
 * Compact persisted representation:
 * - string: folder name when images follow standard [folder/0.jpg, folder/1.jpg]
 * - string[]: explicit relative image paths for any non-standard entry
 */
type CompactIndexEntry = string | string[];
type CompactExercisePhotoIndex = Record<string, CompactIndexEntry>;

interface PersistedPhotoCache {
  v: 1;
  fetchedAt: number;
  index: CompactExercisePhotoIndex;
}

export interface ExercisePhotoPair {
  startUrl: string | null;
  endUrl: string | null;
  matchedEnglishName: string | null;
  technicalStartUrl?: string | null;
  technicalEndUrl?: string | null;
}

function normalizeLookupText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, "'")
    .replace(/[^a-z0-9'\-\s°]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Verified exact Italian -> free-exercise-db English name dictionary
 * covering Kinevalis's full built-in catalog and common Italian aliases.
 * Every English value corresponds to an exact entry in yuhonas/free-exercise-db
 * that provides real 0.jpg (start) and 1.jpg (end) execution photos.
 */
export const EXACT_IT_TO_EN_MAP: Record<string, string> = {
  // === PETTO ===
  'panca piana bilanciere': 'Barbell Bench Press - Medium Grip',
  'panca piana': 'Barbell Bench Press - Medium Grip',
  'panca piana con bilanciere': 'Barbell Bench Press - Medium Grip',
  'panca inclinata bilanciere': 'Barbell Incline Bench Press - Medium Grip',
  'panca inclinata': 'Barbell Incline Bench Press - Medium Grip',
  'panca declinata bilanciere': 'Decline Barbell Bench Press',
  'panca declinata': 'Decline Barbell Bench Press',
  'floor press bilanciere': 'Floor Press',
  'spinte manubri su panca piana': 'Dumbbell Bench Press',
  'panca piana manubri': 'Dumbbell Bench Press',
  'spinte manubri su panca inclinata': 'Incline Dumbbell Press',
  'panca inclinata manubri': 'Incline Dumbbell Press',
  'spinte manubri su panca declinata': 'Decline Dumbbell Bench Press',
  'panca declinata manubri': 'Decline Dumbbell Bench Press',
  'croci manubri su panca piana': 'Dumbbell Flyes',
  'croci con manubri su panca piana': 'Dumbbell Flyes',
  'croci manubri': 'Dumbbell Flyes',
  'croci manubri su panca inclinata': 'Incline Dumbbell Flyes',
  'squeeze press manubri hex press': 'Dumbbell Bench Press with Neutral Grip',
  'croci ai cavi alti': 'Cable Crossover',
  'croci ai cavi': 'Cable Crossover',
  'croci ai cavi medi chest fly': 'Flat Bench Cable Flyes',
  'croci ai cavi bassi': 'Low Cable Crossover',
  'chest press macchina isotonica': 'Machine Bench Press',
  'chest press alla macchina': 'Machine Bench Press',
  'chest press': 'Machine Bench Press',
  'chest press convergente plate-loaded': 'Leverage Chest Press',
  'incline chest press plate-loaded': 'Leverage Incline Chest Press',
  'pectoral machine pec deck': 'Butterfly',
  'pec deck': 'Butterfly',
  'pectoral machine': 'Butterfly',
  'dip alle parallele focus petto': 'Dips - Chest Version',
  'dip alle parallele': 'Dips - Chest Version',
  'piegamenti sulle braccia push-up': 'Pushups',
  'piegamenti sulle braccia': 'Pushups',
  'piegamenti': 'Pushups',
  'push-up': 'Pushups',
  'push up': 'Pushups',
  'floor press con kettlebell': 'One-Arm Kettlebell Floor Press',

  // === DORSO ===
  'rematore bilanciere presa prona': 'Bent Over Barbell Row',
  'rematore bilanciere': 'Bent Over Barbell Row',
  'rematore con bilanciere': 'Bent Over Barbell Row',
  'rematore bilanciere presa supina yates row': 'Reverse Grip Bent-Over Rows',
  'yates row': 'Reverse Grip Bent-Over Rows',
  'pendlay row bilanciere': 'Bent Over Barbell Row',
  't-bar row con bilanciere landmine': 'Bent Over Two-Arm Long Bar Row',
  'seal row bilanciere su panca': 'Lying Cambered Barbell Row',
  'rack pull bilanciere': 'Rack Pulls',
  'rematore manubrio monolaterale': 'One-Arm Dumbbell Row',
  'rematore singolo con manubrio': 'One-Arm Dumbbell Row',
  'rematore manubrio': 'One-Arm Dumbbell Row',
  'rematore con manubrio': 'One-Arm Dumbbell Row',
  'rematore manubri su panca inclinata': 'Dumbbell Incline Row',
  'pullover manubrio su panca': 'Straight-Arm Dumbbell Pullover',
  'pullover con manubrio': 'Straight-Arm Dumbbell Pullover',
  'pullover manubrio': 'Straight-Arm Dumbbell Pullover',
  'scrollate manubri trapezio': 'Dumbbell Shrug',
  'scrollate con manubri': 'Dumbbell Shrug',
  'scrollate manubri': 'Dumbbell Shrug',
  'scrollate bilanciere': 'Barbell Shrug',
  'lat machine presa larga': 'Wide-Grip Lat Pulldown',
  'lat machine': 'Wide-Grip Lat Pulldown',
  'lat machine presa stretta triangolo': 'Close-Grip Front Lat Pulldown',
  'lat machine presa stretta': 'Close-Grip Front Lat Pulldown',
  'lat machine presa supina': 'Underhand Cable Pulldowns',
  'lat pulldown monolaterale al cavo': 'One Arm Lat Pulldown',
  'pulley basso presa stretta': 'Seated Cable Rows',
  'pulley basso': 'Seated Cable Rows',
  'pulley': 'Seated Cable Rows',
  'pulley basso presa larga upper back': 'Seated Cable Rows',
  'pulldown braccia tese ai cavi pushdown dorsali': 'Straight-Arm Pulldown',
  'pull-down a braccia tese': 'Straight-Arm Pulldown',
  'pulldown braccia tese': 'Straight-Arm Pulldown',
  't-bar row macchina chest supported': 'Lying T-Bar Row',
  't-bar row': 'T-Bar Row with Handle',
  'low row plate-loaded': 'Leverage Iso Row',
  'high row plate-loaded': 'Leverage High Row',
  'lat pulldown convergente plate-loaded': 'Full Range-Of-Motion Lat Pulldown',
  'vertical row macchina isotonica': 'Leverage Iso Row',
  'trazioni alla sbarra presa prona': 'Pullups',
  'trazioni alla sbarra': 'Pullups',
  'trazioni': 'Pullups',
  'trazioni presa supina chin-up': 'Chin-Up',
  'chin-up': 'Chin-Up',
  'inverted row australian pull-up': 'Inverted Row',
  'rematore gorilla con kettlebell': 'Alternating Kettlebell Row',

  // === SPALLE ===
  'military press bilanciere in piedi': 'Standing Military Press',
  'military press': 'Standing Military Press',
  'lento avanti bilanciere seduto': 'Seated Barbell Military Press',
  'lento avanti bilanciere': 'Seated Barbell Military Press',
  'lento avanti': 'Standing Military Press',
  'push press bilanciere': 'Push Press',
  'tirate al mento bilanciere': 'Upright Barbell Row',
  'tirate al mento con bilanciere': 'Upright Barbell Row',
  'tirate al mento': 'Upright Barbell Row',
  'landmine press monolaterale': 'Landmine Linear Jammer',
  'lento avanti manubri seduto': 'Dumbbell Shoulder Press',
  'lento avanti manubri': 'Dumbbell Shoulder Press',
  'spinte spalle manubri': 'Dumbbell Shoulder Press',
  'arnold press manubri': 'Arnold Dumbbell Press',
  'arnold press': 'Arnold Dumbbell Press',
  'alzate laterali manubri': 'Side Lateral Raise',
  'alzate laterali': 'Side Lateral Raise',
  'alzate frontali manubri': 'Front Dumbbell Raise',
  'alzate frontali': 'Front Dumbbell Raise',
  'alzate posteriori manubri busto a 90°': 'Seated Bent-Over Rear Delt Raise',
  'alzate posteriori su panca inclinata': 'Bent Over Dumbbell Rear Delt Raise With Head On Bench',
  'alzate posteriori manubri': 'Seated Bent-Over Rear Delt Raise',
  'alzate posteriori': 'Seated Bent-Over Rear Delt Raise',
  'y-raise manubri su panca inclinata': 'Front Incline Dumbbell Raise',
  'alzate laterali al cavo basso': 'Cable Seated Lateral Raise',
  'alzate laterali ai cavi': 'Cable Seated Lateral Raise',
  'face pull ai cavi con corda': 'Face Pull',
  'face pull ai cavi': 'Face Pull',
  'face pull': 'Face Pull',
  'alzate posteriori ai cavi incrociati': 'Cable Rear Delt Fly',
  'tirate al mento al cavo basso': 'Upright Cable Row',
  'shoulder press macchina isotonica': 'Machine Shoulder (Military) Press',
  'shoulder press': 'Machine Shoulder (Military) Press',
  'shoulder press plate-loaded': 'Leverage Shoulder Press',
  'lateral raise machine deltoidi laterali': 'Side Lateral Raise',
  'reverse pec deck deltoidi posteriori': 'Reverse Machine Flyes',
  'reverse pec deck': 'Reverse Machine Flyes',
  'pike push-up spalle corpo libero': 'Handstand Push-Ups',
  'overhead press con kettlebell': 'Alternating Kettlebell Press',
  'bottoms-up press con kettlebell': 'One-Arm Kettlebell Military Press To The Side',

  // === QUADRICIPITI ===
  'back squat bilanciere high bar': 'Barbell Full Squat',
  'back squat bilanciere low bar': 'Barbell Squat',
  'back squat': 'Barbell Squat',
  'squat bilanciere': 'Barbell Squat',
  'squat': 'Barbell Squat',
  'squat corpo libero': 'Bodyweight Squat',
  'front squat bilanciere': 'Front Squat (Clean Grip)',
  'front squat': 'Front Squat (Clean Grip)',
  'box squat bilanciere': 'Box Squat',
  'box squat': 'Box Squat',
  'affondi posteriori con bilanciere': 'Barbell Lunge',
  'affondi con bilanciere': 'Barbell Lunge',
  'goblet squat con manubrio': 'Goblet Squat',
  'goblet squat': 'Goblet Squat',
  'bulgarian split squat manubri': 'Split Squat with Dumbbells',
  'bulgarian split squat': 'Split Squat with Dumbbells',
  'affondi camminati manubri': 'Dumbbell Lunges',
  'affondi camminati': 'Dumbbell Lunges',
  'affondi inversi con manubri': 'Dumbbell Rear Lunge',
  'affondi inversi': 'Dumbbell Rear Lunge',
  'affondi manubri': 'Dumbbell Lunges',
  'affondi': 'Dumbbell Lunges',
  'step-up su box con manubri': 'Dumbbell Step Ups',
  'step-up su box': 'Dumbbell Step Ups',
  'step-up': 'Dumbbell Step Ups',
  'leg press 45° plate-loaded': 'Leg Press',
  'leg press orizzontale isotonica': 'Leg Press',
  'leg press': 'Leg Press',
  'hack squat macchina plate-loaded': 'Hack Squat',
  'hack squat': 'Hack Squat',
  'pendulum squat plate-loaded': 'Hack Squat',
  'belt squat macchina': 'Barbell Squat',
  'squat al multipower smith machine': 'Smith Machine Squat',
  'leg extension isotonica': 'Leg Extensions',
  'leg extension': 'Leg Extensions',
  'adductor machine adduttori': 'Thigh Adductor',
  'adductor machine': 'Thigh Adductor',
  'belt squat al cavo basso': 'Cable Deadlifts',
  'sissy squat corpo libero': 'Weighted Sissy Squat',
  'pistol squat squat monolaterale': 'Kettlebell Pistol Squat',
  'pistol squat': 'Kettlebell Pistol Squat',
  'goblet squat con kettlebell': 'Goblet Squat',
  'front squat con doppio kettlebell': 'Front Squats With Two Kettlebells',

  // === FEMORALI ===
  'stacco da terra convenzionale': 'Barbell Deadlift',
  'stacco da terra': 'Barbell Deadlift',
  'stacco bilanciere': 'Barbell Deadlift',
  'stacco rumeno bilanciere rdl': 'Romanian Deadlift',
  'stacco rumeno bilanciere': 'Romanian Deadlift',
  'stacco rumeno': 'Romanian Deadlift',
  'rdl': 'Romanian Deadlift',
  'stacco a gambe tese bilanciere': 'Stiff-Legged Barbell Deadlift',
  'stacco gambe tese': 'Stiff-Legged Barbell Deadlift',
  'good morning bilanciere': 'Good Morning',
  'good morning con bilanciere': 'Good Morning',
  'good morning': 'Good Morning',
  'stacco rumeno manubri rdl': 'Stiff-Legged Dumbbell Deadlift',
  'stacco rumeno con manubri': 'Stiff-Legged Dumbbell Deadlift',
  'stacco rumeno manubri': 'Stiff-Legged Dumbbell Deadlift',
  'stacco rumeno monolaterale manubrio': 'Stiff-Legged Dumbbell Deadlift',
  'leg curl sdraiato isotonica': 'Lying Leg Curls',
  'leg curl sdraiato': 'Lying Leg Curls',
  'leg curl': 'Lying Leg Curls',
  'leg curl seduto isotonica': 'Seated Leg Curl',
  'leg curl seduto': 'Seated Leg Curl',
  'leg curl in piedi monolaterale': 'Standing Leg Curl',
  'glute-ham raise ghd': 'Glute Ham Raise',
  'leg curl al cavo con cavigliera': 'Standing Leg Curl',
  'nordic hamstring curl': 'Natural Glute Ham Raise',
  'slider leg curl a terra': 'Ball Leg Curl',
  'kettlebell swing due mani': 'One-Arm Kettlebell Swings',
  'kettlebell swing': 'One-Arm Kettlebell Swings',
  'stacco rumeno con kettlebell': 'Romanian Deadlift',

  // === GLUTEI ===
  'hip thrust bilanciere': 'Barbell Hip Thrust',
  'hip thrust': 'Barbell Hip Thrust',
  'ponte glutei bilanciere glute bridge': 'Barbell Glute Bridge',
  'ponte glutei a terra glute bridge': 'Butt Lift (Bridge)',
  'ponte glutei a terra': 'Butt Lift (Bridge)',
  'ponte glutei': 'Butt Lift (Bridge)',
  'stacco sumo bilanciere': 'Sumo Deadlift',
  'stacco sumo': 'Sumo Deadlift',
  'hip thrust con manubrio': 'Barbell Hip Thrust',
  'sumo squat con manubrio': 'Plie Dumbbell Squat',
  'sumo squat': 'Plie Dumbbell Squat',
  'frog pump con manubrio': 'Butt Lift (Bridge)',
  'hip thrust macchina glute drive plate-loaded': 'Barbell Hip Thrust',
  'abductor machine medio gluteo': 'Thigh Abductor',
  'abductor machine': 'Thigh Abductor',
  'glute kickback machine isotonica': 'Glute Kickback',
  'hyperextension 45° focus glutei': 'Hyperextensions (Back Extensions)',
  'hyperextension': 'Hyperextensions (Back Extensions)',
  'slanci glutei al cavo basso kickback': 'One-Legged Cable Kickback',
  'slanci glutei al cavo': 'One-Legged Cable Kickback',
  'abduzioni anca al cavo basso': 'Cable Hip Adduction',
  'cable pull-through ai cavi': 'Pull Through',
  'ponte glutei monolaterale corpo libero': 'Single Leg Glute Bridge',
  'sumo deadlift con kettlebell': 'Kettlebell Sumo High Pull',

  // === BICIPITI ===
  'curl bilanciere ez': 'EZ-Bar Curl',
  'curl bilanciere dritto': 'Barbell Curl',
  'curl bilanciere': 'Barbell Curl',
  'curl alla panca scott bilanciere ez': 'Preacher Curl',
  'curl alla panca scott': 'Preacher Curl',
  'panca scott': 'Preacher Curl',
  'drag curl bilanciere': 'Drag Curl',
  'curl manubri alternato': 'Dumbbell Alternate Bicep Curl',
  'curl manubri': 'Dumbbell Bicep Curl',
  'curl con manubri': 'Dumbbell Bicep Curl',
  'curl manubri su panca inclinata': 'Alternate Incline Dumbbell Curl',
  'curl su panca inclinata': 'Incline Dumbbell Curl',
  'hammer curl manubri': 'Hammer Curls',
  'hammer curl con manubri': 'Hammer Curls',
  'hammer curl': 'Hammer Curls',
  'curl a martello': 'Hammer Curls',
  'curl concentrato manubrio': 'Concentration Curls',
  'curl concentrato': 'Concentration Curls',
  'spider curl manubri su panca': 'Spider Curl',
  'curl al cavo basso con barra': 'Standing Biceps Cable Curl',
  'curl ai cavi': 'Standing Biceps Cable Curl',
  'bayesian cable curl monolaterale': 'Standing One-Arm Cable Curl',
  'hammer curl ai cavi con corda': 'Cable Hammer Curls - Rope Attachment',
  'preacher curl scott machine isotonica': 'Machine Preacher Curls',
  'biceps curl plate-loaded': 'Machine Bicep Curl',
  'curl agli anelli trx corpo libero': 'Standing Biceps Cable Curl',
  'crush curl con kettlebell': 'Dumbbell Bicep Curl',

  // === TRICIPITI ===
  'panca presa stretta bilanciere': 'Close-Grip Barbell Bench Press',
  'panca piana presa stretta': 'Close-Grip Barbell Bench Press',
  'panca presa stretta': 'Close-Grip Barbell Bench Press',
  'french press bilanciere ez su piana': 'EZ-Bar Skullcrusher',
  'french press bilanciere': 'EZ-Bar Skullcrusher',
  'french press': 'EZ-Bar Skullcrusher',
  'jm press bilanciere': 'JM Press',
  'french press manubri su panca piana': 'Lying Triceps Press',
  'french press manubri': 'Lying Triceps Press',
  'estensioni manubrio sopra la testa': 'Dumbbell One-Arm Triceps Extension',
  'kickback tricipiti con manubrio': 'Tricep Dumbbell Kickback',
  'pushdown ai cavi con corda': 'Triceps Pushdown - Rope Attachment',
  'pushdown tricipiti con corda': 'Triceps Pushdown - Rope Attachment',
  'pushdown tricipiti': 'Triceps Pushdown - Rope Attachment',
  'pushdown ai cavi con barra v-bar': 'Triceps Pushdown - V-Bar Attachment',
  'pushdown barra': 'Triceps Pushdown',
  'pushdown monolaterale al cavo': 'Cable One Arm Tricep Extension',
  'estensioni sopra la testa ai cavi con corda': 'Cable Rope Overhead Triceps Extension',
  'estensioni tricipiti sopra la testa al cavo': 'Cable Rope Overhead Triceps Extension',
  'katana extension ai cavi incrociati': 'Cable Rope Overhead Triceps Extension',
  'dip machine isotonica tricipiti': 'Dip Machine',
  'triceps extension machine plate-loaded': 'Machine Triceps Extension',
  'dip alle parallele focus tricipiti': 'Dips - Triceps Version',
  'dip': 'Dips - Triceps Version',
  'diamond push-up piegamenti presa stretta': 'Close-Grip Push-Up off of a Dumbbell',
  'diamond push-up': 'Close-Grip Push-Up off of a Dumbbell',
  'estensioni tricipiti sopra la testa con kettlebell': 'Dumbbell One-Arm Triceps Extension',

  // === POLPACCI ===
  'calf raise in piedi con bilanciere': 'Standing Calf Raises',
  'calf raise in piedi': 'Standing Calf Raises',
  'calf raise': 'Standing Calf Raises',
  'calf raise monolaterale con manubrio': 'Calf Raise On A Dumbbell',
  'standing calf raise macchina': 'Standing Calf Raises',
  'seated calf raise plate-loaded': 'Seated Calf Raise',
  'calf raise seduto': 'Seated Calf Raise',
  'calf seduto': 'Seated Calf Raise',
  'calf alla leg press 45°': 'Calf Press On The Leg Press Machine',
  'calf raise al multipower su gradino': 'Smith Machine Calf Raise',
  'calf raise al cavo basso': 'Standing Calf Raises',
  'calf monolaterale corpo libero su gradino': 'Calf Raise On A Dumbbell',
  'tibialis raise al muro': 'Standing Calf Raises',
  'calf raise su gradino con kettlebell': 'Calf Raise On A Dumbbell',

  // === AVAMBRACCI ===
  'curl inverso bilanciere ez brachioradiale': 'Reverse Barbell Curl',
  'curl inverso': 'Reverse Barbell Curl',
  'wrist curl bilanciere su panca': 'Palms-Up Barbell Wrist Curl Over A Bench',
  'reverse wrist curl bilanciere': 'Palms-Down Wrist Curl Over A Bench',
  'wrist curl manubri su panca': 'Palms-Up Dumbbell Wrist Curl Over A Bench',
  "farmer's walk con manubri": "Farmer's Walk",
  "farmer's walk": "Farmer's Walk",
  'zottman curl manubri': 'Zottman Curl',
  'reverse curl al cavo basso': 'Reverse Cable Curl',
  'wrist curl al cavo basso': 'Cable Wrist Curl',
  'grip machine wrist roller': 'Wrist Roller',
  'dead hang alla sbarra presa isometrica': 'Pullups',
  "farmer's walk con kettlebell": "Farmer's Walk",

  // === CORE / ADDOME ===
  'landmine rotation obliqui bilanciere': "Landmine 180's",
  'ab rollout con bilanciere': 'Ab Roller',
  'side bend con manubrio obliqui': 'Dumbbell Side Bend',
  'russian twist con manubrio': 'Russian Twist',
  'russian twist': 'Russian Twist',
  'crunch ai cavi alti con corda': 'Cable Crunch',
  'crunch ai cavi': 'Cable Crunch',
  'crunch': 'Crunches',
  'crunch a terra': 'Crunches',
  'pallof press ai cavi anti-rotazione': 'Pallof Press',
  'pallof press': 'Pallof Press',
  'woodchopper ai cavi taglialegna': 'Standing Cable Wood Chop',
  'abdominal crunch machine isotonica': 'Ab Crunch Machine',
  'torso rotation machine': 'Torso Rotation',
  "leg raise alla sedia romana captain's chair": 'Knee/Hip Raise On Parallel Bars',
  'leg raise': 'Flat Bench Lying Leg Raise',
  'hanging leg raise alla sbarra': 'Hanging Leg Raise',
  'hanging leg raise': 'Hanging Leg Raise',
  'plank isometrico': 'Plank',
  'plank': 'Plank',
  'side plank plank laterale': 'Side Bridge',
  'side plank': 'Side Bridge',
  'ab wheel rollout': 'Ab Roller',
  'ab wheel': 'Ab Roller',
  'dead bug stabilita core': 'Dead Bug',
  'dead bug': 'Dead Bug',
  'hollow body hold': 'Plank',
  'mountain climbers': 'Mountain Climbers',
  'mountain climber': 'Mountain Climbers',
  'suitcase carry monolaterale con kettlebell': "Farmer's Walk",
  'turkish get-up con kettlebell': 'Kettlebell Turkish Get-Up (Lunge style)',

  // === CIRCUIT TRAINING / HIIT — CARDIO & STEP ===
  'butt kicks calciata dietro': 'Butt Kicks',
  'butt kicks': 'Butt Kicks',
  'grapevine passo incrociato laterale': 'Carioca Quick Step',
  'grapevine': 'Carioca Quick Step',
  'high knees skip alto sul posto': 'High Knees',
  'high knees': 'High Knees',
  'jumping jacks': 'Jumping Jacks',
  'shadow boxing pugni alternati in guardia': 'Shadow Boxing',
  'shadow boxing': 'Shadow Boxing',
  'squat thrust burpee senza piegamento': 'Burpees',
  'squat thrust': 'Burpees',
  'star jumps': 'Star Jump',
  'step knee lift salita su step con ginocchio alto': 'Step-up with Knee Raise',
  'step over scavalcamento laterale dello step': 'Side to Side Box Shuffle',

  // === POTENZA / PLIOMETRIA ===
  'alternate leg bounding balzi alternati in avanzamento': 'Alternate Leg Diagonal Bound',
  'alternate leg bounding': 'Alternate Leg Diagonal Bound',
  'box jump': 'Front Box Jump',
  'broad jump salto in lungo da fermo': 'Standing Long Jump',
  'broad jump': 'Standing Long Jump',
  'clap push-up piegamenti pliometrici': 'Plyo Push-up',
  'clap push-up': 'Plyo Push-up',
  'countermovement jump cmj salto verticale con contromovimento': 'Rocket Jump',
  'depth jump salto in basso con rimbalzo rapido': 'Depth Jump Leap',
  'depth jump': 'Depth Jump Leap',
  'drop jump atterraggio controllato da rialzo': 'Linear Depth Jump',
  'drop jump': 'Linear Depth Jump',
  'half squat jump half squat esplosivo': 'Freehand Jump Squat',
  'half squat jump': 'Freehand Jump Squat',
  'hurdle hop balzi continui oltre ostacolo': 'Hurdle Hops',
  'hurdle hop': 'Hurdle Hops',
  'lateral box jump salto laterale su box': 'Lateral Box Jump',
  'lateral box jump': 'Lateral Box Jump',
  'lateral skater bound balzo laterale esplosivo monopodalico': 'Lateral Bound',
  'lateral skater bound': 'Lateral Bound',
  'medicine ball chest pass lancio esplosivo al petto con palla medica': 'Medicine Ball Chest Pass',
  'medicine ball chest pass': 'Medicine Ball Chest Pass',
  'medicine ball overhead slam lancio esplosivo a terra con palla medica': 'Overhead Slam',
  'medicine ball overhead slam': 'Overhead Slam',
  'single-leg hop balzo monopodalico in avanzamento': 'Single-Leg Hop Progression',
  'single-leg hop': 'Single-Leg Hop Progression',
  'split squat jump affondi saltati alternati': 'Alternating Split Squat Jumps',
  'split squat jump': 'Alternating Split Squat Jumps',
  'tuck jump salto con raccolta ginocchia al petto': 'Knee Tuck Jump',
  'tuck jump': 'Knee Tuck Jump',
};

/**
 * Pattern rules for custom/variant Italian exercise names (ordered specific -> general).
 * Avoids false matches on specialized custom equipment such as elastic bands unless
 * the exercise name itself matches an explicit English entry in free-exercise-db.
 */
const ITALIAN_PATTERN_RULES: Array<{
  test: (n: string, equipment?: EquipmentType, muscle?: MuscleGroup) => boolean;
  englishName: string;
}> = [
  // Chest
  {
    test: (n) => /panca\s+inclinat|spinte.*inclinat/.test(n) && /manubr|db/.test(n),
    englishName: 'Incline Dumbbell Press',
  },
  {
    test: (n) => /panca\s+inclinat|incline\s+bench/.test(n),
    englishName: 'Barbell Incline Bench Press - Medium Grip',
  },
  {
    test: (n) => /panca\s+declinat|spinte.*declinat/.test(n) && /manubr|db/.test(n),
    englishName: 'Decline Dumbbell Bench Press',
  },
  {
    test: (n) => /panca\s+declinat|decline\s+bench/.test(n),
    englishName: 'Decline Barbell Bench Press',
  },
  {
    test: (n) => /panca\s+presa\s+stretta|close[\s-]*grip\s+bench/.test(n),
    englishName: 'Close-Grip Barbell Bench Press',
  },
  {
    test: (n) => /(panca\s+piana|spinte.*piana|chest\s+press)/.test(n) && /manubr|db/.test(n),
    englishName: 'Dumbbell Bench Press',
  },
  {
    test: (n) => /panca\s+piana|bench\s+press/.test(n),
    englishName: 'Barbell Bench Press - Medium Grip',
  },
  {
    test: (n) => /croc|chest\s+fly|flyes?/.test(n) && /cav/.test(n) && /bass/.test(n),
    englishName: 'Low Cable Crossover',
  },
  {
    test: (n) => /croc|chest\s+fly|crossover/.test(n) && /cav/.test(n),
    englishName: 'Cable Crossover',
  },
  {
    test: (n) => /croc/.test(n) && /inclinat/.test(n),
    englishName: 'Incline Dumbbell Flyes',
  },
  {
    test: (n) => /croc|dumbbell\s+fly/.test(n),
    englishName: 'Dumbbell Flyes',
  },
  {
    test: (n) => /pec\s*deck|pectoral/.test(n),
    englishName: 'Butterfly',
  },
  {
    test: (n) => /chest\s+press/.test(n),
    englishName: 'Machine Bench Press',
  },
  {
    test: (n) => /diamond\s+push|piegamenti\s+presa\s+stretta/.test(n),
    englishName: 'Close-Grip Push-Up off of a Dumbbell',
  },
  {
    test: (n) => /piegament|push[\s-]*up/.test(n),
    englishName: 'Pushups',
  },

  // Back
  {
    test: (n) => /lat\s*(machine|pulldown)/.test(n) && /strett|triangol|neutr/.test(n),
    englishName: 'Close-Grip Front Lat Pulldown',
  },
  {
    test: (n) => /lat\s*(machine|pulldown)/.test(n) && /supin|invers/.test(n),
    englishName: 'Underhand Cable Pulldowns',
  },
  {
    test: (n) => /lat\s*(machine|pulldown)/.test(n),
    englishName: 'Wide-Grip Lat Pulldown',
  },
  {
    test: (n) => /chin[\s-]*up|trazion.*supin/.test(n),
    englishName: 'Chin-Up',
  },
  {
    test: (n) => /trazion|pull[\s-]*up/.test(n),
    englishName: 'Pullups',
  },
  {
    test: (n) => /pulley|seated\s+cable\s+row/.test(n),
    englishName: 'Seated Cable Rows',
  },
  {
    test: (n) => /t[\s-]*bar\s+row/.test(n),
    englishName: 'T-Bar Row with Handle',
  },
  {
    test: (n) => /remator/.test(n) && /manubr|db|monolateral/.test(n),
    englishName: 'One-Arm Dumbbell Row',
  },
  {
    test: (n) => /remator|barbell\s+row/.test(n),
    englishName: 'Bent Over Barbell Row',
  },
  {
    test: (n) => /pullover/.test(n),
    englishName: 'Straight-Arm Dumbbell Pullover',
  },
  {
    test: (n) => /scrollat|shrug/.test(n),
    englishName: 'Dumbbell Shrug',
  },

  // Shoulders
  {
    test: (n) => /arnold\s+press/.test(n),
    englishName: 'Arnold Dumbbell Press',
  },
  {
    test: (n) => /(military\s+press|lento\s+avanti|shoulder\s+press)/.test(n) && /manubr|db/.test(n),
    englishName: 'Dumbbell Shoulder Press',
  },
  {
    test: (n) => /shoulder\s+press/.test(n) && /macchin|iso|plate/.test(n),
    englishName: 'Machine Shoulder (Military) Press',
  },
  {
    test: (n) => /military\s+press|lento\s+avanti|overhead\s+press/.test(n),
    englishName: 'Standing Military Press',
  },
  {
    test: (n) => /face\s+pull/.test(n),
    englishName: 'Face Pull',
  },
  {
    test: (n) => /alzat.*posterior|rear\s+delt/.test(n) && /cav/.test(n),
    englishName: 'Cable Rear Delt Fly',
  },
  {
    test: (n) => /alzat.*posterior|rear\s+delt|reverse\s+pec/.test(n),
    englishName: 'Seated Bent-Over Rear Delt Raise',
  },
  {
    test: (n) => /alzat.*frontal|front\s+raise/.test(n),
    englishName: 'Front Dumbbell Raise',
  },
  {
    test: (n) => /alzat.*lateral|lateral\s+raise/.test(n) && /cav/.test(n),
    englishName: 'Cable Seated Lateral Raise',
  },
  {
    test: (n) => /alzat.*lateral|lateral\s+raise/.test(n),
    englishName: 'Side Lateral Raise',
  },
  {
    test: (n) => /tirat.*mento|upright\s+row/.test(n),
    englishName: 'Upright Barbell Row',
  },

  // Quads & Legs
  {
    test: (n) => /bulgarian|split\s+squat/.test(n),
    englishName: 'Split Squat with Dumbbells',
  },
  {
    test: (n) => /front\s+squat/.test(n),
    englishName: 'Front Squat (Clean Grip)',
  },
  {
    test: (n) => /goblet\s+squat/.test(n),
    englishName: 'Goblet Squat',
  },
  {
    test: (n) => /hack\s+squat/.test(n),
    englishName: 'Hack Squat',
  },
  {
    test: (n) => /box\s+squat/.test(n),
    englishName: 'Box Squat',
  },
  {
    test: (n) => /sumo\s+squat/.test(n),
    englishName: 'Plie Dumbbell Squat',
  },
  {
    test: (n) => /squat/.test(n) && /corpo\s+libero|bodyweight/.test(n),
    englishName: 'Bodyweight Squat',
  },
  {
    test: (n) => /squat/.test(n),
    englishName: 'Barbell Squat',
  },
  {
    test: (n) => /leg\s+press/.test(n) && !/calf|polpacc/.test(n),
    englishName: 'Leg Press',
  },
  {
    test: (n) => /leg\s+ext/.test(n),
    englishName: 'Leg Extensions',
  },
  {
    test: (n) => /affond|lunge/.test(n) && /bilanc/.test(n),
    englishName: 'Barbell Lunge',
  },
  {
    test: (n) => /affond|lunge/.test(n),
    englishName: 'Dumbbell Lunges',
  },
  {
    test: (n) => /step[\s-]*up/.test(n),
    englishName: 'Dumbbell Step Ups',
  },

  // Posterior chain & Glutes
  {
    test: (n) => /stacco\s+sumo|sumo\s+deadlift/.test(n),
    englishName: 'Sumo Deadlift',
  },
  {
    test: (n) => /(stacco\s+rumeno|rdl|romanian)/.test(n) && /manubr|db/.test(n),
    englishName: 'Stiff-Legged Dumbbell Deadlift',
  },
  {
    test: (n) => /stacco\s+rumeno|\brdl\b|romanian\s+deadlift/.test(n),
    englishName: 'Romanian Deadlift',
  },
  {
    test: (n) => /stacco\s+a?\s*gambe\s+tese|stiff[\s-]*leg/.test(n),
    englishName: 'Stiff-Legged Barbell Deadlift',
  },
  {
    test: (n) => /stacco|deadlift/.test(n),
    englishName: 'Barbell Deadlift',
  },
  {
    test: (n) => /hip\s+thrust/.test(n),
    englishName: 'Barbell Hip Thrust',
  },
  {
    test: (n) => /ponte\s+glute|glute\s+bridge/.test(n),
    englishName: 'Barbell Glute Bridge',
  },
  {
    test: (n) => /leg\s+curl/.test(n) && /sedut|seated/.test(n),
    englishName: 'Seated Leg Curl',
  },
  {
    test: (n) => /leg\s+curl/.test(n) && /pied|standing/.test(n),
    englishName: 'Standing Leg Curl',
  },
  {
    test: (n) => /leg\s+curl/.test(n),
    englishName: 'Lying Leg Curls',
  },
  {
    test: (n) => /good\s+morning/.test(n),
    englishName: 'Good Morning',
  },
  {
    test: (n) => /hyperextension|back\s+ext/.test(n),
    englishName: 'Hyperextensions (Back Extensions)',
  },
  {
    test: (n) => /abductor/.test(n),
    englishName: 'Thigh Abductor',
  },
  {
    test: (n) => /kickback|slanci\s+glute/.test(n) && /cav/.test(n),
    englishName: 'One-Legged Cable Kickback',
  },
  {
    test: (n) => /kettlebell\s+swing|\bswing\b/.test(n),
    englishName: 'One-Arm Kettlebell Swings',
  },

  // Calves
  {
    test: (n) => /calf|polpacc/.test(n) && /leg\s+press/.test(n),
    englishName: 'Calf Press On The Leg Press Machine',
  },
  {
    test: (n) => /calf|polpacc/.test(n) && /sedut|seated/.test(n),
    englishName: 'Seated Calf Raise',
  },
  {
    test: (n) => /calf|polpacc/.test(n),
    englishName: 'Standing Calf Raises',
  },

  // Biceps & Triceps
  {
    test: (n) => /hammer\s+curl|curl\s+a\s+martello/.test(n) && /cav/.test(n),
    englishName: 'Cable Hammer Curls - Rope Attachment',
  },
  {
    test: (n) => /hammer\s+curl|curl\s+a\s+martello/.test(n),
    englishName: 'Hammer Curls',
  },
  {
    test: (n) => /scott|preacher/.test(n),
    englishName: 'Preacher Curl',
  },
  {
    test: (n) => /curl.*concentrat|concentration\s+curl/.test(n),
    englishName: 'Concentration Curls',
  },
  {
    test: (n) => /curl/.test(n) && /cav/.test(n),
    englishName: 'Standing Biceps Cable Curl',
  },
  {
    test: (n) => /curl/.test(n) && /ez/.test(n),
    englishName: 'EZ-Bar Curl',
  },
  {
    test: (n) => /curl/.test(n) && /bilanc/.test(n),
    englishName: 'Barbell Curl',
  },
  {
    test: (n) => /curl/.test(n) && /inclinat/.test(n),
    englishName: 'Alternate Incline Dumbbell Curl',
  },
  {
    test: (n) => /curl/.test(n) && /manubr|db/.test(n),
    englishName: 'Dumbbell Alternate Bicep Curl',
  },
  {
    test: (n) => /french\s+press|skull\s*crush/.test(n) && /manubr|db/.test(n),
    englishName: 'Lying Triceps Press',
  },
  {
    test: (n) => /french\s+press|skull\s*crush/.test(n),
    englishName: 'EZ-Bar Skullcrusher',
  },
  {
    test: (n) => /pushdown/.test(n) && /cord|rope/.test(n),
    englishName: 'Triceps Pushdown - Rope Attachment',
  },
  {
    test: (n) => /pushdown/.test(n) && /v[\s-]*bar/.test(n),
    englishName: 'Triceps Pushdown - V-Bar Attachment',
  },
  {
    test: (n) => /pushdown/.test(n),
    englishName: 'Triceps Pushdown',
  },
  {
    test: (n) => /estensioni.*sopra\s+la\s+testa|overhead.*tricep/.test(n) && /cav/.test(n),
    englishName: 'Cable Rope Overhead Triceps Extension',
  },
  {
    test: (n) => /estensioni.*tricipit|overhead.*tricep/.test(n),
    englishName: 'Dumbbell One-Arm Triceps Extension',
  },
  {
    test: (n) => /\bdip\b|parallele/.test(n) && /petto|chest/.test(n),
    englishName: 'Dips - Chest Version',
  },
  {
    test: (n) => /\bdip\b|parallele/.test(n),
    englishName: 'Dips - Triceps Version',
  },

  // Core
  {
    test: (n) => /side\s+plank|plank\s+lateral/.test(n),
    englishName: 'Side Bridge',
  },
  {
    test: (n) => /\bplank\b/.test(n),
    englishName: 'Plank',
  },
  {
    test: (n) => /crunch/.test(n) && /cav/.test(n),
    englishName: 'Cable Crunch',
  },
  {
    test: (n) => /crunch/.test(n) && /macchin|machine/.test(n),
    englishName: 'Ab Crunch Machine',
  },
  {
    test: (n) => /crunch/.test(n),
    englishName: 'Crunches',
  },
  {
    test: (n) => /hanging\s+leg\s+raise|leg\s+raise.*sbarra/.test(n),
    englishName: 'Hanging Leg Raise',
  },
  {
    test: (n) => /leg\s+raise|alzate\s+gambe/.test(n),
    englishName: 'Flat Bench Lying Leg Raise',
  },
  {
    test: (n) => /russian\s+twist/.test(n),
    englishName: 'Russian Twist',
  },
  {
    test: (n) => /ab\s*(wheel|roller)|rollout/.test(n),
    englishName: 'Ab Roller',
  },
  {
    test: (n) => /pallof/.test(n),
    englishName: 'Pallof Press',
  },
  {
    test: (n) => /adductor|adduttor/.test(n),
    englishName: 'Thigh Adductor',
  },
  {
    test: (n) => /mountain\s+climber/.test(n),
    englishName: 'Mountain Climbers',
  },
  {
    test: (n) => /dead\s+bug/.test(n),
    englishName: 'Dead Bug',
  },
];

// Specialized custom/miniband variants without a public band photo cleanly show the minimalist fallback
const CUSTOM_BAND_EXCLUSION_REGEX =
  /\b(elastic[oia]|banda|bande|loop\s*band|mini\s*band|miniband|theraband|clamshell)\b/i;

// --- In-memory singleton state for the lightweight free-exercise-db index ---
let memoryIndex: CompactExercisePhotoIndex | null = null;
let fetchPromise: Promise<CompactExercisePhotoIndex | null> | null = null;
let fetchFailed = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const fn of listeners) {
    fn();
  }
}

function loadCachedIndexFromStorage(): {
  index: CompactExercisePhotoIndex | null;
  isFresh: boolean;
} {
  try {
    const raw = localStorage.getItem(EXERCISE_PHOTO_CACHE_KEY);
    if (!raw) return { index: null, isFresh: false };
    const parsed = JSON.parse(raw) as Partial<PersistedPhotoCache>;
    if (
      parsed &&
      parsed.v === 1 &&
      parsed.index &&
      typeof parsed.index === 'object' &&
      !Array.isArray(parsed.index) &&
      Object.keys(parsed.index).length > 50
    ) {
      const age = Date.now() - (typeof parsed.fetchedAt === 'number' ? parsed.fetchedAt : 0);
      return {
        index: parsed.index as CompactExercisePhotoIndex,
        isFresh: age >= 0 && age < CACHE_TTL_MS,
      };
    }
  } catch {
    // Ignore storage read/parse errors
  }
  return { index: null, isFresh: false };
}

function saveCompactIndexToStorage(index: CompactExercisePhotoIndex): void {
  try {
    const payload: PersistedPhotoCache = {
      v: 1,
      fetchedAt: Date.now(),
      index,
    };
    localStorage.setItem(EXERCISE_PHOTO_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Storage quota exceeded or unavailable; keep in memory only
  }
}

interface RawFreeExerciseDbItem {
  id?: unknown;
  name?: unknown;
  images?: unknown;
}

function buildCompactIndex(rawList: unknown): CompactExercisePhotoIndex {
  if (!Array.isArray(rawList)) return {};
  const result: CompactExercisePhotoIndex = {};

  for (const entry of rawList as RawFreeExerciseDbItem[]) {
    if (!entry || typeof entry !== 'object') continue;
    if (typeof entry.name !== 'string' || !Array.isArray(entry.images)) continue;

    const validImages = entry.images.filter(
      (img): img is string => typeof img === 'string' && img.trim().length > 0
    );
    if (validImages.length === 0) continue;

    const key = normalizeLookupText(entry.name);
    if (!key) continue;

    const idStr = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (
      idStr &&
      validImages.length === 2 &&
      validImages[0] === `${idStr}/0.jpg` &&
      validImages[1] === `${idStr}/1.jpg`
    ) {
      result[key] = idStr;
    } else {
      result[key] = validImages.slice(0, 2);
    }
  }

  return result;
}

function expandEntryToUrls(entry: CompactIndexEntry): {
  startUrl: string | null;
  endUrl: string | null;
} {
  if (typeof entry === 'string') {
    return {
      startUrl: `${FREE_EXERCISE_DB_IMG_BASE}${entry}/0.jpg`,
      endUrl: `${FREE_EXERCISE_DB_IMG_BASE}${entry}/1.jpg`,
    };
  }
  const [p0, p1] = entry;
  return {
    startUrl: p0 ? `${FREE_EXERCISE_DB_IMG_BASE}${p0}` : null,
    endUrl: p1 ? `${FREE_EXERCISE_DB_IMG_BASE}${p1}` : null,
  };
}

/**
 * Ensures the lightweight free-exercise-db photo index is loaded from localStorage cache
 * or fetched once from GitHub Raw and persisted in compact form.
 */
export function ensureFreeExerciseDbIndex(): Promise<CompactExercisePhotoIndex | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);

  if (!memoryIndex) {
    const cached = loadCachedIndexFromStorage();
    if (cached.index) {
      memoryIndex = cached.index;
      if (cached.isFresh) {
        return Promise.resolve(memoryIndex);
      }
    }
  } else if (!fetchPromise) {
    return Promise.resolve(memoryIndex);
  }

  if (fetchPromise) return fetchPromise;
  if (fetchFailed && !memoryIndex) return Promise.resolve(null);

  fetchPromise = fetch(FREE_EXERCISE_DB_JSON_URL, { mode: 'cors' })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((data) => {
      const compact = buildCompactIndex(data);
      if (Object.keys(compact).length > 0) {
        memoryIndex = compact;
        fetchFailed = false;
        saveCompactIndexToStorage(compact);
        notifyListeners();
        return compact;
      }
      return memoryIndex;
    })
    .catch(() => {
      fetchFailed = true;
      notifyListeners();
      return memoryIndex;
    })
    .finally(() => {
      fetchPromise = null;
    });

  return fetchPromise;
}

// Synchronously warm memory cache on module evaluation if already cached in localStorage
if (typeof window !== 'undefined') {
  const initialCached = loadCachedIndexFromStorage();
  if (initialCached.index) {
    memoryIndex = initialCached.index;
  }
}

export function resolveMatchedEnglishName(
  italianOrEnglishName: string,
  equipment?: EquipmentType,
  muscleGroup?: MuscleGroup,
  index: CompactExercisePhotoIndex | null = memoryIndex
): string | null {
  const normalized = normalizeLookupText(italianOrEnglishName);
  if (!normalized) return null;

  // 1. Direct match against free-exercise-db English index (supports English custom names & Band exercises)
  if (index && index[normalized]) {
    return italianOrEnglishName.trim();
  }

  // 2. Exact Italian -> English curated dictionary
  const exactMapped = EXACT_IT_TO_EN_MAP[normalized];
  if (exactMapped) {
    return exactMapped;
  }

  // 3. Respect specialized custom elastic/band exercises so they cleanly use the minimalist fallback
  if (CUSTOM_BAND_EXCLUSION_REGEX.test(normalized)) {
    return null;
  }

  // 4. Pattern-based Italian -> English rules for custom variations
  for (const rule of ITALIAN_PATTERN_RULES) {
    if (rule.test(normalized, equipment, muscleGroup)) {
      return rule.englishName;
    }
  }

  return null;
}

export function resolveExerciseRealPhotosSync(
  exerciseName: string,
  muscleGroup?: MuscleGroup,
  equipment?: EquipmentType
): ExercisePhotoPair {
  const technical = getTechnicalExerciseIllustrationPair(exerciseName);

  if (!memoryIndex) {
    return {
      startUrl: technical?.startUrl ?? null,
      endUrl: technical?.endUrl ?? null,
      matchedEnglishName: null,
      technicalStartUrl: technical?.startUrl ?? null,
      technicalEndUrl: technical?.endUrl ?? null,
    };
  }

  const matchedName = resolveMatchedEnglishName(
    exerciseName,
    equipment,
    muscleGroup,
    memoryIndex
  );
  if (!matchedName) {
    return {
      startUrl: technical?.startUrl ?? null,
      endUrl: technical?.endUrl ?? null,
      matchedEnglishName: null,
      technicalStartUrl: technical?.startUrl ?? null,
      technicalEndUrl: technical?.endUrl ?? null,
    };
  }

  const lookupKey = normalizeLookupText(matchedName);
  const entry = memoryIndex[lookupKey];
  if (!entry) {
    return {
      startUrl: technical?.startUrl ?? null,
      endUrl: technical?.endUrl ?? null,
      matchedEnglishName: null,
      technicalStartUrl: technical?.startUrl ?? null,
      technicalEndUrl: technical?.endUrl ?? null,
    };
  }

  const urls = expandEntryToUrls(entry);
  return {
    startUrl: urls.startUrl ?? technical?.startUrl ?? null,
    endUrl: urls.endUrl ?? technical?.endUrl ?? null,
    matchedEnglishName: matchedName,
    technicalStartUrl: technical?.startUrl ?? null,
    technicalEndUrl: technical?.endUrl ?? null,
  };
}

/**
 * React hook returning the real free-exercise-db Start (0.jpg) and End (1.jpg) photo URLs
 * for any exercise name. Triggers a single shared background fetch if the compact cache
 * is not yet present in localStorage.
 */
export function useExerciseRealPhotos(
  exerciseName: string,
  muscleGroup?: MuscleGroup,
  equipment?: EquipmentType
): ExercisePhotoPair & { isLoading: boolean } {
  const [, setVersion] = useState(0);

  useEffect(() => {
    const onUpdate = () => setVersion((v) => v + 1);
    listeners.add(onUpdate);
    if (!memoryIndex && !fetchFailed) {
      void ensureFreeExerciseDbIndex();
    }
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const resolved = resolveExerciseRealPhotosSync(exerciseName, muscleGroup, equipment);
  const isLoading = !memoryIndex && !fetchFailed;

  return {
    ...resolved,
    isLoading,
  };
}
