import type { ExerciseCatalogItem } from '../types/training';

/**
 * Libreria completa di esercizi reali di resistance training in italiano (195 esercizi),
 * ordinati alfabeticamente A -> Z all'interno di ciascuna categoria muscolare
 * e distribuiti su 6 tipologie di attrezzo (Bilanciere, Manubri, Cavi, Macchine, Corpo Libero, Kettlebell).
 */
export const EXERCISES_DATABASE: ExerciseCatalogItem[] = [
  // =========================================================================
  // PETTO (20)
  // =========================================================================
  { id: 'ex_chest_press_pl', name: 'Chest Press Convergente Plate-Loaded', muscleGroup: 'Petto', equipment: 'Macchine' },
  { id: 'ex_chest_press', name: 'Chest Press Macchina Isotonica', muscleGroup: 'Petto', equipment: 'Macchine' },
  { id: 'ex_cable_fly', name: 'Croci ai Cavi Alti', muscleGroup: 'Petto', equipment: 'Cavi' },
  { id: 'ex_cable_fly_low', name: 'Croci ai Cavi Bassi', muscleGroup: 'Petto', equipment: 'Cavi' },
  { id: 'ex_cable_fly_mid', name: 'Croci ai Cavi Medi (Chest Fly)', muscleGroup: 'Petto', equipment: 'Cavi' },
  { id: 'ex_incline_db_fly', name: 'Croci Manubri su Panca Inclinata', muscleGroup: 'Petto', equipment: 'Manubri' },
  { id: 'ex_db_fly', name: 'Croci Manubri su Panca Piana', muscleGroup: 'Petto', equipment: 'Manubri' },
  { id: 'ex_dips', name: 'Dip alle Parallele (Focus Petto)', muscleGroup: 'Petto', equipment: 'Corpo Libero' },
  { id: 'ex_barbell_floor_press', name: 'Floor Press Bilanciere', muscleGroup: 'Petto', equipment: 'Bilanciere' },
  { id: 'ex_kb_floor_press', name: 'Floor Press con Kettlebell', muscleGroup: 'Petto', equipment: 'Kettlebell' },
  { id: 'ex_incline_chest_pl', name: 'Incline Chest Press Plate-Loaded', muscleGroup: 'Petto', equipment: 'Macchine' },
  { id: 'ex_decline_barbell', name: 'Panca Declinata Bilanciere', muscleGroup: 'Petto', equipment: 'Bilanciere' },
  { id: 'ex_incline_barbell', name: 'Panca Inclinata Bilanciere', muscleGroup: 'Petto', equipment: 'Bilanciere' },
  { id: 'ex_bench_barbell', name: 'Panca Piana Bilanciere', muscleGroup: 'Petto', equipment: 'Bilanciere' },
  { id: 'ex_pec_deck', name: 'Pectoral Machine (Pec Deck)', muscleGroup: 'Petto', equipment: 'Macchine' },
  { id: 'ex_pushups', name: 'Piegamenti sulle Braccia (Push-up)', muscleGroup: 'Petto', equipment: 'Corpo Libero' },
  { id: 'ex_decline_db_press', name: 'Spinte Manubri su Panca Declinata', muscleGroup: 'Petto', equipment: 'Manubri' },
  { id: 'ex_incline_db', name: 'Spinte Manubri su Panca Inclinata', muscleGroup: 'Petto', equipment: 'Manubri' },
  { id: 'ex_flat_db_press', name: 'Spinte Manubri su Panca Piana', muscleGroup: 'Petto', equipment: 'Manubri' },
  { id: 'ex_db_squeeze_press', name: 'Squeeze Press Manubri (Hex Press)', muscleGroup: 'Petto', equipment: 'Manubri' },

  // =========================================================================
  // DORSO (26)
  // =========================================================================
  { id: 'ex_high_row_machine', name: 'High Row Plate-Loaded', muscleGroup: 'Dorso', equipment: 'Macchine' },
  { id: 'ex_inverted_row', name: 'Inverted Row / Australian Pull-up', muscleGroup: 'Dorso', equipment: 'Corpo Libero' },
  { id: 'ex_lat_pulldown', name: 'Lat Machine Presa Larga', muscleGroup: 'Dorso', equipment: 'Cavi' },
  { id: 'ex_lat_neutral', name: 'Lat Machine Presa Stretta / Triangolo', muscleGroup: 'Dorso', equipment: 'Cavi' },
  { id: 'ex_lat_supinated', name: 'Lat Machine Presa Supina', muscleGroup: 'Dorso', equipment: 'Cavi' },
  { id: 'ex_lat_machine_pl', name: 'Lat Pulldown Convergente Plate-Loaded', muscleGroup: 'Dorso', equipment: 'Macchine' },
  { id: 'ex_single_arm_lat_cable', name: 'Lat Pulldown Monolaterale al Cavo', muscleGroup: 'Dorso', equipment: 'Cavi' },
  { id: 'ex_low_row_machine', name: 'Low Row Plate-Loaded', muscleGroup: 'Dorso', equipment: 'Macchine' },
  { id: 'ex_pendlay_row', name: 'Pendlay Row Bilanciere', muscleGroup: 'Dorso', equipment: 'Bilanciere' },
  { id: 'ex_pulldown_straight', name: 'Pulldown Braccia Tese ai Cavi (Pushdown Dorsali)', muscleGroup: 'Dorso', equipment: 'Cavi' },
  { id: 'ex_seated_row_wide', name: 'Pulley Basso Presa Larga (Upper Back)', muscleGroup: 'Dorso', equipment: 'Cavi' },
  { id: 'ex_seated_row', name: 'Pulley Basso Presa Stretta', muscleGroup: 'Dorso', equipment: 'Cavi' },
  { id: 'ex_db_pullover', name: 'Pullover Manubrio su Panca', muscleGroup: 'Dorso', equipment: 'Manubri' },
  { id: 'ex_rack_pull', name: 'Rack Pull Bilanciere', muscleGroup: 'Dorso', equipment: 'Bilanciere' },
  { id: 'ex_barbell_row', name: 'Rematore Bilanciere Presa Prona', muscleGroup: 'Dorso', equipment: 'Bilanciere' },
  { id: 'ex_yates_row', name: 'Rematore Bilanciere Presa Supina (Yates Row)', muscleGroup: 'Dorso', equipment: 'Bilanciere' },
  { id: 'ex_kb_gorilla_row', name: 'Rematore Gorilla con Kettlebell', muscleGroup: 'Dorso', equipment: 'Kettlebell' },
  { id: 'ex_chest_supported_db_row', name: 'Rematore Manubri su Panca Inclinata', muscleGroup: 'Dorso', equipment: 'Manubri' },
  { id: 'ex_db_row', name: 'Rematore Manubrio Monolaterale', muscleGroup: 'Dorso', equipment: 'Manubri' },
  { id: 'ex_db_shrugs', name: 'Scrollate Manubri (Trapezio)', muscleGroup: 'Dorso', equipment: 'Manubri' },
  { id: 'ex_seal_row_barbell', name: 'Seal Row Bilanciere su Panca', muscleGroup: 'Dorso', equipment: 'Bilanciere' },
  { id: 'ex_landmine_tbar_row', name: 'T-Bar Row con Bilanciere (Landmine)', muscleGroup: 'Dorso', equipment: 'Bilanciere' },
  { id: 'ex_tbar_row', name: 'T-Bar Row Macchina (Chest Supported)', muscleGroup: 'Dorso', equipment: 'Macchine' },
  { id: 'ex_pullups', name: 'Trazioni alla Sbarra Presa Prona', muscleGroup: 'Dorso', equipment: 'Corpo Libero' },
  { id: 'ex_chinups', name: 'Trazioni Presa Supina (Chin-up)', muscleGroup: 'Dorso', equipment: 'Corpo Libero' },
  { id: 'ex_vertical_row_iso', name: 'Vertical Row Macchina Isotonica', muscleGroup: 'Dorso', equipment: 'Macchine' },

  // =========================================================================
  // SPALLE (23)
  // =========================================================================
  { id: 'ex_front_raise_db', name: 'Alzate Frontali Manubri', muscleGroup: 'Spalle', equipment: 'Manubri' },
  { id: 'ex_lat_raise_cable', name: 'Alzate Laterali al Cavo Basso', muscleGroup: 'Spalle', equipment: 'Cavi' },
  { id: 'ex_lat_raise', name: 'Alzate Laterali Manubri', muscleGroup: 'Spalle', equipment: 'Manubri' },
  { id: 'ex_cable_rear_delt_cross', name: 'Alzate Posteriori ai Cavi Incrociati', muscleGroup: 'Spalle', equipment: 'Cavi' },
  { id: 'ex_rear_delt_db_fly', name: 'Alzate Posteriori Manubri Busto a 90°', muscleGroup: 'Spalle', equipment: 'Manubri' },
  { id: 'ex_incline_rear_delt_fly', name: 'Alzate Posteriori su Panca Inclinata', muscleGroup: 'Spalle', equipment: 'Manubri' },
  { id: 'ex_arnold_press', name: 'Arnold Press Manubri', muscleGroup: 'Spalle', equipment: 'Manubri' },
  { id: 'ex_kb_bottoms_up_press', name: 'Bottoms-Up Press con Kettlebell', muscleGroup: 'Spalle', equipment: 'Kettlebell' },
  { id: 'ex_face_pull', name: 'Face Pull ai Cavi con Corda', muscleGroup: 'Spalle', equipment: 'Cavi' },
  { id: 'ex_landmine_press', name: 'Landmine Press Monolaterale', muscleGroup: 'Spalle', equipment: 'Bilanciere' },
  { id: 'ex_lateral_raise_machine', name: 'Lateral Raise Machine (Deltoidi Laterali)', muscleGroup: 'Spalle', equipment: 'Macchine' },
  { id: 'ex_seated_ohp_barbell', name: 'Lento Avanti Bilanciere Seduto', muscleGroup: 'Spalle', equipment: 'Bilanciere' },
  { id: 'ex_db_shoulder', name: 'Lento Avanti Manubri Seduto', muscleGroup: 'Spalle', equipment: 'Manubri' },
  { id: 'ex_ohp', name: 'Military Press Bilanciere in Piedi', muscleGroup: 'Spalle', equipment: 'Bilanciere' },
  { id: 'ex_kb_overhead_press', name: 'Overhead Press con Kettlebell', muscleGroup: 'Spalle', equipment: 'Kettlebell' },
  { id: 'ex_pike_pushup', name: 'Pike Push-up (Spalle Corpo Libero)', muscleGroup: 'Spalle', equipment: 'Corpo Libero' },
  { id: 'ex_push_press', name: 'Push Press Bilanciere', muscleGroup: 'Spalle', equipment: 'Bilanciere' },
  { id: 'ex_rear_delt', name: 'Reverse Pec Deck (Deltoidi Posteriori)', muscleGroup: 'Spalle', equipment: 'Macchine' },
  { id: 'ex_shoulder_press_machine', name: 'Shoulder Press Macchina Isotonica', muscleGroup: 'Spalle', equipment: 'Macchine' },
  { id: 'ex_shoulder_press_pl', name: 'Shoulder Press Plate-Loaded', muscleGroup: 'Spalle', equipment: 'Macchine' },
  { id: 'ex_cable_upright_row', name: 'Tirate al Mento al Cavo Basso', muscleGroup: 'Spalle', equipment: 'Cavi' },
  { id: 'ex_upright_row', name: 'Tirate al Mento Bilanciere', muscleGroup: 'Spalle', equipment: 'Bilanciere' },
  { id: 'ex_incline_y_raise', name: 'Y-Raise Manubri su Panca Inclinata', muscleGroup: 'Spalle', equipment: 'Manubri' },

  // =========================================================================
  // BICIPITI (16)
  // =========================================================================
  { id: 'ex_bayesian_curl', name: 'Bayesian Cable Curl Monolaterale', muscleGroup: 'Bicipiti', equipment: 'Cavi' },
  { id: 'ex_biceps_machine_pl', name: 'Biceps Curl Plate-Loaded', muscleGroup: 'Bicipiti', equipment: 'Macchine' },
  { id: 'ex_kb_crush_curl', name: 'Crush Curl con Kettlebell', muscleGroup: 'Bicipiti', equipment: 'Kettlebell' },
  { id: 'ex_ring_biceps_curl', name: 'Curl agli Anelli / TRX (Corpo Libero)', muscleGroup: 'Bicipiti', equipment: 'Corpo Libero' },
  { id: 'ex_cable_curl', name: 'Curl al Cavo Basso con Barra', muscleGroup: 'Bicipiti', equipment: 'Cavi' },
  { id: 'ex_scott_ez_curl', name: 'Curl alla Panca Scott Bilanciere EZ', muscleGroup: 'Bicipiti', equipment: 'Bilanciere' },
  { id: 'ex_straight_bar_curl', name: 'Curl Bilanciere Dritto', muscleGroup: 'Bicipiti', equipment: 'Bilanciere' },
  { id: 'ex_barbell_curl', name: 'Curl Bilanciere EZ', muscleGroup: 'Bicipiti', equipment: 'Bilanciere' },
  { id: 'ex_concentration_curl', name: 'Curl Concentrato Manubrio', muscleGroup: 'Bicipiti', equipment: 'Manubri' },
  { id: 'ex_db_curl', name: 'Curl Manubri Alternato', muscleGroup: 'Bicipiti', equipment: 'Manubri' },
  { id: 'ex_incline_curl', name: 'Curl Manubri su Panca Inclinata', muscleGroup: 'Bicipiti', equipment: 'Manubri' },
  { id: 'ex_drag_curl', name: 'Drag Curl Bilanciere', muscleGroup: 'Bicipiti', equipment: 'Bilanciere' },
  { id: 'ex_cable_hammer_curl', name: 'Hammer Curl ai Cavi con Corda', muscleGroup: 'Bicipiti', equipment: 'Cavi' },
  { id: 'ex_hammer_curl', name: 'Hammer Curl Manubri', muscleGroup: 'Bicipiti', equipment: 'Manubri' },
  { id: 'ex_preacher_machine', name: 'Preacher Curl / Scott Machine Isotonica', muscleGroup: 'Bicipiti', equipment: 'Macchine' },
  { id: 'ex_spider_curl_db', name: 'Spider Curl Manubri su Panca', muscleGroup: 'Bicipiti', equipment: 'Manubri' },

  // =========================================================================
  // TRICIPITI (16)
  // =========================================================================
  { id: 'ex_diamond_pushups', name: 'Diamond Push-up (Piegamenti Presa Stretta)', muscleGroup: 'Tricipiti', equipment: 'Corpo Libero' },
  { id: 'ex_bench_dips', name: 'Dip alle Parallele (Focus Tricipiti)', muscleGroup: 'Tricipiti', equipment: 'Corpo Libero' },
  { id: 'ex_dip_machine', name: 'Dip Machine Isotonica (Tricipiti)', muscleGroup: 'Tricipiti', equipment: 'Macchine' },
  { id: 'ex_db_overhead_tricep', name: 'Estensioni Manubrio Sopra la Testa', muscleGroup: 'Tricipiti', equipment: 'Manubri' },
  { id: 'ex_overhead_ext', name: 'Estensioni Sopra la Testa ai Cavi con Corda', muscleGroup: 'Tricipiti', equipment: 'Cavi' },
  { id: 'ex_kb_overhead_tricep', name: 'Estensioni Tricipiti Sopra la Testa con Kettlebell', muscleGroup: 'Tricipiti', equipment: 'Kettlebell' },
  { id: 'ex_french_press', name: 'French Press Bilanciere EZ su Piana', muscleGroup: 'Tricipiti', equipment: 'Bilanciere' },
  { id: 'ex_db_french_press', name: 'French Press Manubri su Panca Piana', muscleGroup: 'Tricipiti', equipment: 'Manubri' },
  { id: 'ex_jm_press', name: 'JM Press Bilanciere', muscleGroup: 'Tricipiti', equipment: 'Bilanciere' },
  { id: 'ex_katana_cable_ext', name: 'Katana Extension ai Cavi Incrociati', muscleGroup: 'Tricipiti', equipment: 'Cavi' },
  { id: 'ex_db_tricep_kickback', name: 'Kickback Tricipiti con Manubrio', muscleGroup: 'Tricipiti', equipment: 'Manubri' },
  { id: 'ex_close_grip_bench', name: 'Panca Presa Stretta Bilanciere', muscleGroup: 'Tricipiti', equipment: 'Bilanciere' },
  { id: 'ex_pushdown_vbar', name: 'Pushdown ai Cavi con Barra / V-Bar', muscleGroup: 'Tricipiti', equipment: 'Cavi' },
  { id: 'ex_pushdown', name: 'Pushdown ai Cavi con Corda', muscleGroup: 'Tricipiti', equipment: 'Cavi' },
  { id: 'ex_single_arm_pushdown', name: 'Pushdown Monolaterale al Cavo', muscleGroup: 'Tricipiti', equipment: 'Cavi' },
  { id: 'ex_tricep_ext_machine', name: 'Triceps Extension Machine Plate-Loaded', muscleGroup: 'Tricipiti', equipment: 'Macchine' },

  // =========================================================================
  // AVAMBRACCI (11)
  // =========================================================================
  { id: 'ex_reverse_barbell_curl', name: 'Curl Inverso Bilanciere EZ (Brachioradiale)', muscleGroup: 'Avambracci', equipment: 'Bilanciere' },
  { id: 'ex_dead_hang', name: 'Dead Hang alla Sbarra (Presa Isometrica)', muscleGroup: 'Avambracci', equipment: 'Corpo Libero' },
  { id: 'ex_kb_farmers_walk', name: 'Farmer’s Walk con Kettlebell', muscleGroup: 'Avambracci', equipment: 'Kettlebell' },
  { id: 'ex_db_farmers_walk', name: 'Farmer’s Walk con Manubri', muscleGroup: 'Avambracci', equipment: 'Manubri' },
  { id: 'ex_grip_machine', name: 'Grip Machine / Wrist Roller', muscleGroup: 'Avambracci', equipment: 'Macchine' },
  { id: 'ex_cable_reverse_curl', name: 'Reverse Curl al Cavo Basso', muscleGroup: 'Avambracci', equipment: 'Cavi' },
  { id: 'ex_barbell_rev_wrist_curl', name: 'Reverse Wrist Curl Bilanciere', muscleGroup: 'Avambracci', equipment: 'Bilanciere' },
  { id: 'ex_cable_wrist_curl', name: 'Wrist Curl al Cavo Basso', muscleGroup: 'Avambracci', equipment: 'Cavi' },
  { id: 'ex_barbell_wrist_curl', name: 'Wrist Curl Bilanciere su Panca', muscleGroup: 'Avambracci', equipment: 'Bilanciere' },
  { id: 'ex_db_wrist_curl', name: 'Wrist Curl Manubri su Panca', muscleGroup: 'Avambracci', equipment: 'Manubri' },
  { id: 'ex_zottman_curl', name: 'Zottman Curl Manubri', muscleGroup: 'Avambracci', equipment: 'Manubri' },

  // =========================================================================
  // QUADRICIPITI (23)
  // =========================================================================
  { id: 'ex_adductor_machine', name: 'Adductor Machine (Adduttori)', muscleGroup: 'Quadricipiti', equipment: 'Macchine' },
  { id: 'ex_walking_lunges', name: 'Affondi Camminati Manubri', muscleGroup: 'Quadricipiti', equipment: 'Manubri' },
  { id: 'ex_db_reverse_lunge', name: 'Affondi Inversi con Manubri', muscleGroup: 'Quadricipiti', equipment: 'Manubri' },
  { id: 'ex_barbell_reverse_lunge', name: 'Affondi Posteriori con Bilanciere', muscleGroup: 'Quadricipiti', equipment: 'Bilanciere' },
  { id: 'ex_back_squat', name: 'Back Squat Bilanciere (High Bar)', muscleGroup: 'Quadricipiti', equipment: 'Bilanciere' },
  { id: 'ex_low_bar_squat', name: 'Back Squat Bilanciere (Low Bar)', muscleGroup: 'Quadricipiti', equipment: 'Bilanciere' },
  { id: 'ex_cable_belt_squat', name: 'Belt Squat al Cavo Basso', muscleGroup: 'Quadricipiti', equipment: 'Cavi' },
  { id: 'ex_belt_squat_machine', name: 'Belt Squat Macchina', muscleGroup: 'Quadricipiti', equipment: 'Macchine' },
  { id: 'ex_box_squat', name: 'Box Squat Bilanciere', muscleGroup: 'Quadricipiti', equipment: 'Bilanciere' },
  { id: 'ex_bulgarian', name: 'Bulgarian Split Squat Manubri', muscleGroup: 'Quadricipiti', equipment: 'Manubri' },
  { id: 'ex_front_squat', name: 'Front Squat Bilanciere', muscleGroup: 'Quadricipiti', equipment: 'Bilanciere' },
  { id: 'ex_kb_double_front_squat', name: 'Front Squat con Doppio Kettlebell', muscleGroup: 'Quadricipiti', equipment: 'Kettlebell' },
  { id: 'ex_kb_goblet_squat', name: 'Goblet Squat con Kettlebell', muscleGroup: 'Quadricipiti', equipment: 'Kettlebell' },
  { id: 'ex_goblet_squat', name: 'Goblet Squat con Manubrio', muscleGroup: 'Quadricipiti', equipment: 'Manubri' },
  { id: 'ex_hack_squat', name: 'Hack Squat Macchina Plate-Loaded', muscleGroup: 'Quadricipiti', equipment: 'Macchine' },
  { id: 'ex_leg_ext', name: 'Leg Extension Isotonica', muscleGroup: 'Quadricipiti', equipment: 'Macchine' },
  { id: 'ex_leg_press', name: 'Leg Press 45° Plate-Loaded', muscleGroup: 'Quadricipiti', equipment: 'Macchine' },
  { id: 'ex_leg_press_horizontal', name: 'Leg Press Orizzontale Isotonica', muscleGroup: 'Quadricipiti', equipment: 'Macchine' },
  { id: 'ex_pendulum_squat', name: 'Pendulum Squat Plate-Loaded', muscleGroup: 'Quadricipiti', equipment: 'Macchine' },
  { id: 'ex_pistol_squat', name: 'Pistol Squat (Squat Monolaterale)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero' },
  { id: 'ex_sissy_squat', name: 'Sissy Squat Corpo Libero', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero' },
  { id: 'ex_smith_squat', name: 'Squat al Multipower (Smith Machine)', muscleGroup: 'Quadricipiti', equipment: 'Macchine' },
  { id: 'ex_db_step_up', name: 'Step-Up su Box con Manubri', muscleGroup: 'Quadricipiti', equipment: 'Manubri' },

  // =========================================================================
  // FEMORALI (15)
  // =========================================================================
  { id: 'ex_ghd_raise', name: 'Glute-Ham Raise (GHD)', muscleGroup: 'Femorali', equipment: 'Macchine' },
  { id: 'ex_good_morning', name: 'Good Morning Bilanciere', muscleGroup: 'Femorali', equipment: 'Bilanciere' },
  { id: 'ex_kb_swing', name: 'Kettlebell Swing (Due Mani)', muscleGroup: 'Femorali', equipment: 'Kettlebell' },
  { id: 'ex_cable_leg_curl', name: 'Leg Curl al Cavo con Cavigliera', muscleGroup: 'Femorali', equipment: 'Cavi' },
  { id: 'ex_leg_curl_standing', name: 'Leg Curl in Piedi Monolaterale', muscleGroup: 'Femorali', equipment: 'Macchine' },
  { id: 'ex_leg_curl_lying', name: 'Leg Curl Sdraiato Isotonica', muscleGroup: 'Femorali', equipment: 'Macchine' },
  { id: 'ex_leg_curl_seated', name: 'Leg Curl Seduto Isotonica', muscleGroup: 'Femorali', equipment: 'Macchine' },
  { id: 'ex_nordic_curl', name: 'Nordic Hamstring Curl', muscleGroup: 'Femorali', equipment: 'Corpo Libero' },
  { id: 'ex_slider_leg_curl', name: 'Slider Leg Curl a Terra', muscleGroup: 'Femorali', equipment: 'Corpo Libero' },
  { id: 'ex_stiff_leg_dl', name: 'Stacco a Gambe Tese Bilanciere', muscleGroup: 'Femorali', equipment: 'Bilanciere' },
  { id: 'ex_deadlift', name: 'Stacco da Terra Convenzionale', muscleGroup: 'Femorali', equipment: 'Bilanciere' },
  { id: 'ex_rdl', name: 'Stacco Rumeno Bilanciere (RDL)', muscleGroup: 'Femorali', equipment: 'Bilanciere' },
  { id: 'ex_kb_rdl', name: 'Stacco Rumeno con Kettlebell', muscleGroup: 'Femorali', equipment: 'Kettlebell' },
  { id: 'ex_rdl_db', name: 'Stacco Rumeno Manubri (RDL)', muscleGroup: 'Femorali', equipment: 'Manubri' },
  { id: 'ex_single_leg_rdl_db', name: 'Stacco Rumeno Monolaterale Manubrio', muscleGroup: 'Femorali', equipment: 'Manubri' },

  // =========================================================================
  // GLUTEI (16)
  // =========================================================================
  { id: 'ex_abductor', name: 'Abductor Machine (Medio Gluteo)', muscleGroup: 'Glutei', equipment: 'Macchine' },
  { id: 'ex_cable_hip_abduction', name: 'Abduzioni Anca al Cavo Basso', muscleGroup: 'Glutei', equipment: 'Cavi' },
  { id: 'ex_cable_pullthrough', name: 'Cable Pull-Through ai Cavi', muscleGroup: 'Glutei', equipment: 'Cavi' },
  { id: 'ex_db_frog_pump', name: 'Frog Pump con Manubrio', muscleGroup: 'Glutei', equipment: 'Manubri' },
  { id: 'ex_glute_kickback_machine', name: 'Glute Kickback Machine Isotonica', muscleGroup: 'Glutei', equipment: 'Macchine' },
  { id: 'ex_hip_thrust', name: 'Hip Thrust Bilanciere', muscleGroup: 'Glutei', equipment: 'Bilanciere' },
  { id: 'ex_db_hip_thrust', name: 'Hip Thrust con Manubrio', muscleGroup: 'Glutei', equipment: 'Manubri' },
  { id: 'ex_hip_thrust_machine', name: 'Hip Thrust Macchina (Glute Drive Plate-Loaded)', muscleGroup: 'Glutei', equipment: 'Macchine' },
  { id: 'ex_back_ext_glute', name: 'Hyperextension 45° Focus Glutei', muscleGroup: 'Glutei', equipment: 'Macchine' },
  { id: 'ex_glute_bridge_floor', name: 'Ponte Glutei a Terra (Glute Bridge)', muscleGroup: 'Glutei', equipment: 'Corpo Libero' },
  { id: 'ex_barbell_glute_bridge', name: 'Ponte Glutei Bilanciere (Glute Bridge)', muscleGroup: 'Glutei', equipment: 'Bilanciere' },
  { id: 'ex_glute_bridge', name: 'Ponte Glutei Monolaterale Corpo Libero', muscleGroup: 'Glutei', equipment: 'Corpo Libero' },
  { id: 'ex_glute_kickback', name: 'Slanci Glutei al Cavo Basso (Kickback)', muscleGroup: 'Glutei', equipment: 'Cavi' },
  { id: 'ex_sumo_deadlift', name: 'Stacco Sumo Bilanciere', muscleGroup: 'Glutei', equipment: 'Bilanciere' },
  { id: 'ex_kb_sumo_deadlift', name: 'Sumo Deadlift con Kettlebell', muscleGroup: 'Glutei', equipment: 'Kettlebell' },
  { id: 'ex_db_sumo_squat', name: 'Sumo Squat con Manubrio', muscleGroup: 'Glutei', equipment: 'Manubri' },

  // =========================================================================
  // POLPACCI (10)
  // =========================================================================
  { id: 'ex_leg_press_calf', name: 'Calf alla Leg Press 45°', muscleGroup: 'Polpacci', equipment: 'Macchine' },
  { id: 'ex_bw_calf', name: 'Calf Monolaterale Corpo Libero su Gradino', muscleGroup: 'Polpacci', equipment: 'Corpo Libero' },
  { id: 'ex_cable_calf_raise', name: 'Calf Raise al Cavo Basso', muscleGroup: 'Polpacci', equipment: 'Cavi' },
  { id: 'ex_smith_calf_raise', name: 'Calf Raise al Multipower su Gradino', muscleGroup: 'Polpacci', equipment: 'Macchine' },
  { id: 'ex_barbell_standing_calf', name: 'Calf Raise in Piedi con Bilanciere', muscleGroup: 'Polpacci', equipment: 'Bilanciere' },
  { id: 'ex_db_single_calf', name: 'Calf Raise Monolaterale con Manubrio', muscleGroup: 'Polpacci', equipment: 'Manubri' },
  { id: 'ex_kb_calf_raise', name: 'Calf Raise su Gradino con Kettlebell', muscleGroup: 'Polpacci', equipment: 'Kettlebell' },
  { id: 'ex_seated_calf', name: 'Seated Calf Raise Plate-Loaded', muscleGroup: 'Polpacci', equipment: 'Macchine' },
  { id: 'ex_standing_calf', name: 'Standing Calf Raise Macchina', muscleGroup: 'Polpacci', equipment: 'Macchine' },
  { id: 'ex_tibialis_raise', name: 'Tibialis Raise al Muro', muscleGroup: 'Polpacci', equipment: 'Corpo Libero' },

  // =========================================================================
  // CORE / ADDOME (19)
  // =========================================================================
  { id: 'ex_barbell_rollout', name: 'Ab Rollout con Bilanciere', muscleGroup: 'Core', equipment: 'Bilanciere' },
  { id: 'ex_ab_wheel', name: 'Ab Wheel Rollout', muscleGroup: 'Core', equipment: 'Corpo Libero' },
  { id: 'ex_ab_machine', name: 'Abdominal Crunch Machine Isotonica', muscleGroup: 'Core', equipment: 'Macchine' },
  { id: 'ex_cable_crunch', name: 'Crunch ai Cavi Alti con Corda', muscleGroup: 'Core', equipment: 'Cavi' },
  { id: 'ex_dead_bug', name: 'Dead Bug (Stabilità Core)', muscleGroup: 'Core', equipment: 'Corpo Libero' },
  { id: 'ex_hanging_leg_raise', name: 'Hanging Leg Raise alla Sbarra', muscleGroup: 'Core', equipment: 'Corpo Libero' },
  { id: 'ex_hollow_body', name: 'Hollow Body Hold', muscleGroup: 'Core', equipment: 'Corpo Libero' },
  { id: 'ex_landmine_rotation', name: 'Landmine Rotation (Obliqui Bilanciere)', muscleGroup: 'Core', equipment: 'Bilanciere' },
  { id: 'ex_captains_chair_raise', name: 'Leg Raise alla Sedia Romana (Captain’s Chair)', muscleGroup: 'Core', equipment: 'Macchine' },
  { id: 'ex_pallof_press', name: 'Pallof Press ai Cavi (Anti-Rotazione)', muscleGroup: 'Core', equipment: 'Cavi' },
  { id: 'ex_plank', name: 'Plank Isometrico', muscleGroup: 'Core', equipment: 'Corpo Libero' },
  { id: 'ex_db_russian_twist', name: 'Russian Twist con Manubrio', muscleGroup: 'Core', equipment: 'Manubri' },
  { id: 'ex_db_side_bend', name: 'Side Bend con Manubrio (Obliqui)', muscleGroup: 'Core', equipment: 'Manubri' },
  { id: 'ex_side_plank', name: 'Side Plank (Plank Laterale)', muscleGroup: 'Core', equipment: 'Corpo Libero' },
  { id: 'ex_kb_suitcase_carry', name: 'Suitcase Carry Monolaterale con Kettlebell', muscleGroup: 'Core', equipment: 'Kettlebell' },
  { id: 'ex_torso_rotation_machine', name: 'Torso Rotation Machine', muscleGroup: 'Core', equipment: 'Macchine' },
  { id: 'ex_kb_turkish_getup', name: 'Turkish Get-Up con Kettlebell', muscleGroup: 'Core', equipment: 'Kettlebell' },
  { id: 'ex_cable_woodchopper', name: 'Woodchopper ai Cavi (Taglialegna)', muscleGroup: 'Core', equipment: 'Cavi' },

  // =========================================================================
  // CIRCUIT TRAINING / HIIT — CARDIO & STEP A CORPO LIBERO (19)
  // =========================================================================
  { id: 'ex_cardio_butt_kicks', name: 'Butt Kicks (Calciata dietro)', muscleGroup: 'Femorali', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_grapevine', name: 'Grapevine (Passo incrociato laterale)', muscleGroup: 'Glutei', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_high_knees', name: 'High Knees (Skip alto sul posto)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_hiit_jumping_jacks', name: 'Jumping Jacks', muscleGroup: 'Polpacci', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_lateral_shuffle', name: 'Lateral Shuffle (Scivolamento laterale)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_mambo_step', name: 'Mambo Step', muscleGroup: 'Polpacci', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_marching_in_place', name: 'Marching in Place (Marcia dinamica)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_mountain_climbers', name: 'Mountain Climbers', muscleGroup: 'Core', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_seal_jacks', name: 'Seal Jacks', muscleGroup: 'Spalle', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_shadow_boxing', name: 'Shadow Boxing (Pugni alternati in guardia)', muscleGroup: 'Spalle', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_skater_steps', name: 'Skater Steps (Passo del pattinatore)', muscleGroup: 'Glutei', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_split_jacks', name: 'Split Jacks', muscleGroup: 'Polpacci', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_squat_thrust', name: 'Squat Thrust (Burpee senza piegamento)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_star_jumps', name: 'Star Jumps', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_step_knee_lift', name: 'Step Knee Lift (Salita su step con ginocchio alto)', muscleGroup: 'Glutei', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_step_over', name: 'Step Over (Scavalcamento laterale dello step)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_step_tap', name: 'Step Tap (Tocco alternato sullo step)', muscleGroup: 'Polpacci', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_step_touch', name: 'Step Touch', muscleGroup: 'Polpacci', equipment: 'Corpo Libero', category: 'circuit' },
  { id: 'ex_cardio_v_step', name: 'V-Step', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'circuit' },

  // =========================================================================
  // CORSA / ENDURANCE (5)
  // =========================================================================
  { id: 'ex_run_easy', name: 'Corsa — Fondo Lento', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'corsa' },
  { id: 'ex_run_intervals', name: 'Corsa — Interval Training', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'corsa' },
  { id: 'ex_run_repeats', name: 'Corsa — Ripetute in Pista / Strada', muscleGroup: 'Femorali', equipment: 'Corpo Libero', category: 'corsa' },
  { id: 'ex_run_tempo', name: 'Corsa — Tempo Run', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'corsa' },
  { id: 'ex_run_treadmill', name: 'Tapis Roulant — Endurance', muscleGroup: 'Quadricipiti', equipment: 'Macchine', category: 'corsa' },

  // =========================================================================
  // POTENZA / PLIOMETRIA (18)
  // =========================================================================
  { id: 'ex_plyo_alt_leg_bounding', name: 'Alternate Leg Bounding (Balzi alternati in avanzamento)', muscleGroup: 'Glutei', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_box_jump', name: 'Box Jump', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_broad_jump', name: 'Broad Jump (Salto in lungo da fermo)', muscleGroup: 'Glutei', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_pushup_clap', name: 'Clap Push-Up (Piegamenti pliometrici)', muscleGroup: 'Petto', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_cmj', name: 'Countermovement Jump – CMJ (Salto verticale con contromovimento)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_depth_jump', name: 'Depth Jump (Salto in basso con rimbalzo rapido)', muscleGroup: 'Polpacci', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_drop_jump', name: 'Drop Jump (Atterraggio controllato da rialzo)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_half_squat_jump', name: 'Half Squat Jump (Half Squat esplosivo)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_hurdle_hop', name: 'Hurdle Hop (Balzi continui oltre ostacolo)', muscleGroup: 'Polpacci', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_lateral_box_jump', name: 'Lateral Box Jump (Salto laterale su box)', muscleGroup: 'Glutei', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_lateral_skater_bound', name: 'Lateral Skater Bound (Balzo laterale esplosivo monopodalico)', muscleGroup: 'Glutei', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_medball_chest_pass', name: 'Medicine Ball Chest Pass (Lancio esplosivo al petto con palla medica)', muscleGroup: 'Petto', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_medball_slam', name: 'Medicine Ball Overhead Slam (Lancio esplosivo a terra con palla medica)', muscleGroup: 'Core', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_pogo_jumps', name: 'Pogo Jumps (Rimbalzi reattivi sulle caviglie)', muscleGroup: 'Polpacci', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_single_leg_hop', name: 'Single-Leg Hop (Balzo monopodalico in avanzamento)', muscleGroup: 'Polpacci', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_split_squat_jump', name: 'Split Squat Jump (Affondi saltati alternati)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_jump_squat', name: 'Squat Jump – SJ (Salto da mezzo squat statico)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'potenza' },
  { id: 'ex_plyo_tuck_jump', name: 'Tuck Jump (Salto con raccolta ginocchia al petto)', muscleGroup: 'Quadricipiti', equipment: 'Corpo Libero', category: 'potenza' },
];
