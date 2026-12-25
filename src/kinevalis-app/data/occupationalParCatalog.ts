import type { Sex } from '../types/anthropometry';

export type OccupationalParSource = 'fao_larn' | 'compendium_2024';

export interface OccupationalCatalogItem {
  id: string;
  category: string;
  label: string;
  source: OccupationalParSource;
  /** Dataset 1 (FAO/WHO/UNU & LARN) certified PAR values */
  parMen?: number | null;
  parWomen?: number | null;
  parMenRange?: string;
  parWomenRange?: string;
  /** Dataset 2 (2024 Adult Compendium) MET values */
  compendiumCode?: string | null;
  met?: number;
  metRange?: string;
}

export interface ResolvedOccupationPar {
  exactPar: number;
  displayPar: number;
  source: OccupationalParSource;
  usedFallbackSingleSex: boolean;
  fallbackSexSource?: Sex;
  rangeHint?: string;
  met?: number;
  compendiumCode?: string | null;
}

/**
 * Calcolo del PAR individuale a partire dai MET del 2024 Adult Compendium:
 * PAR_individuale = MET * ((Peso corporeo (kg) * 24) / BMR_24h (kcal/die))
 * Mantiene piena precisione in virgola mobile per i calcoli intermedi (LAF ON/OFF/Medio, TDEE).
 */
export function computeIndividualParFromMet(
  met: number,
  weightKg: number,
  bmr24h: number
): number {
  const safeMet = Number.isFinite(met) && met > 0 ? met : 1.0;
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(bmr24h) || bmr24h <= 0) {
    return safeMet;
  }
  return safeMet * ((weightKg * 24) / bmr24h);
}

export function roundPar2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Risolve il PAR effettivo per una voce del catalogo in base al sesso biologico,
 * peso corporeo e BMR stimato del profilo attivo.
 */
export function resolveOccupationPar(
  item: OccupationalCatalogItem,
  params: { sex: Sex; weightKg: number; bmr24h: number }
): ResolvedOccupationPar {
  if (item.source === 'compendium_2024') {
    const metVal = item.met ?? 1.5;
    const exactPar = computeIndividualParFromMet(metVal, params.weightKg, params.bmr24h);
    return {
      exactPar,
      displayPar: roundPar2(exactPar),
      source: 'compendium_2024',
      usedFallbackSingleSex: false,
      rangeHint: item.metRange,
      met: metVal,
      compendiumCode: item.compendiumCode ?? null,
    };
  }

  // Dataset 1: FAO/WHO/UNU & LARN (differenziazione automatica Uomo / Donna + fallback su valore unico)
  const isMale = params.sex === 'M';
  const primaryVal = isMale ? item.parMen : item.parWomen;
  const primaryRange = isMale ? item.parMenRange : item.parWomenRange;
  const oppositeVal = isMale ? item.parWomen : item.parMen;
  const oppositeRange = isMale ? item.parWomenRange : item.parMenRange;
  const oppositeSex: Sex = isMale ? 'F' : 'M';

  if (typeof primaryVal === 'number' && Number.isFinite(primaryVal)) {
    return {
      exactPar: primaryVal,
      displayPar: roundPar2(primaryVal),
      source: 'fao_larn',
      usedFallbackSingleSex: false,
      rangeHint: primaryRange,
    };
  }

  if (typeof oppositeVal === 'number' && Number.isFinite(oppositeVal)) {
    return {
      exactPar: oppositeVal,
      displayPar: roundPar2(oppositeVal),
      source: 'fao_larn',
      usedFallbackSingleSex: true,
      fallbackSexSource: oppositeSex,
      rangeHint: oppositeRange,
    };
  }

  return {
    exactPar: 1.5,
    displayPar: 1.5,
    source: 'fao_larn',
    usedFallbackSingleSex: true,
  };
}

// ============================================================================
// DATASET 1 — PAR Certificati FAO/WHO/UNU & LARN (93 mansioni in 12 categorie)
// ============================================================================
export const FAO_LARN_OCCUPATIONS: OccupationalCatalogItem[] = [
  // 1. Profili tipo (Tab. 5.2 & LARN)
  {
    id: 'fao_profili_sedentario',
    category: 'Profili tipo (Tab. 5.2 & LARN)',
    label: 'Lavoro sedentario (ufficio, vendita al banco)',
    source: 'fao_larn',
    parMen: 1.5,
    parWomen: 1.5,
  },
  {
    id: 'fao_profili_piedi_leggeri',
    category: 'Profili tipo (Tab. 5.2 & LARN)',
    label: 'Lavoro in piedi con carichi leggeri (cameriere, sistemazione merci)',
    source: 'fao_larn',
    parMen: 2.2,
    parWomen: 2.2,
  },
  {
    id: 'fao_profili_agricolo_non_mecc',
    category: 'Profili tipo (Tab. 5.2 & LARN)',
    label: 'Lavoro agricolo non meccanizzato (semina, diserbo, raccolta)',
    source: 'fao_larn',
    parMen: 4.1,
    parWomen: 4.1,
  },

  // 2. Ufficio
  {
    id: 'fao_ufficio_archiviazione',
    category: 'Ufficio',
    label: 'Archiviazione (Filing)',
    source: 'fao_larn',
    parMen: 1.3,
    parWomen: 1.5,
  },
  {
    id: 'fao_ufficio_lettura',
    category: 'Ufficio',
    label: 'Lettura (Reading)',
    source: 'fao_larn',
    parMen: 1.3,
    parWomen: 1.5,
  },
  {
    id: 'fao_ufficio_scrittura',
    category: 'Ufficio',
    label: 'Scrittura (Writing)',
    source: 'fao_larn',
    parMen: 1.4,
    parWomen: 1.4,
  },
  {
    id: 'fao_ufficio_piedi_spostamenti',
    category: 'Ufficio',
    label: 'In piedi / spostamenti leggeri (Standing/moving around)',
    source: 'fao_larn',
    parMen: 1.6,
    parWomen: null,
  },
  {
    id: 'fao_ufficio_digitazione',
    category: 'Ufficio',
    label: 'Digitazione / tastiera (Typing)',
    source: 'fao_larn',
    parMen: 1.8,
    parWomen: 1.8,
  },

  // 3. Artigianato / Industria
  {
    id: 'fao_art_sarto',
    category: 'Artigianato / Industria',
    label: 'Sarto (Tailor)',
    source: 'fao_larn',
    parMen: 2.5,
    parWomen: null,
  },
  {
    id: 'fao_art_calzolaio',
    category: 'Artigianato / Industria',
    label: 'Calzolaio (Shoemaker)',
    source: 'fao_larn',
    parMen: 2.6,
    parWomen: 2.2,
  },
  {
    id: 'fao_art_tessile',
    category: 'Artigianato / Industria',
    label: 'Operaio industria tessile (filatura, tessitura, tintura)',
    source: 'fao_larn',
    parMen: 3.1,
    parWomen: 2.2,
  },

  // 4. Servizi / Logistica
  {
    id: 'fao_serv_assistente_volo',
    category: 'Servizi / Logistica',
    label: 'Assistente di volo (servizio pasti, bevande e cambusa)',
    source: 'fao_larn',
    parMen: 3.0,
    parWomen: 3.1,
  },
  {
    id: 'fao_serv_postale_smistamento',
    category: 'Servizi / Logistica',
    label: 'Addetto postale: smistamento pacchi abituale',
    source: 'fao_larn',
    parMen: 5.4,
    parWomen: null,
  },
  {
    id: 'fao_serv_postale_scale',
    category: 'Servizi / Logistica',
    label: 'Addetto postale: salita scale con corrispondenza',
    source: 'fao_larn',
    parMen: 8.9,
    parMenRange: '7.7–10.7',
    parWomen: null,
  },

  // 5. Guida e carichi
  {
    id: 'fao_guida_auto_autocarro',
    category: 'Guida e carichi',
    label: 'Guida professionale di auto o autocarro',
    source: 'fao_larn',
    parMen: 2.0,
    parWomen: null,
  },
  {
    id: 'fao_guida_motociclo',
    category: 'Guida e carichi',
    label: 'Guida di motociclo',
    source: 'fao_larn',
    parMen: 2.7,
    parMenRange: '2.4–3.0',
    parWomen: null,
  },
  {
    id: 'fao_carichi_camminata_15_20',
    category: 'Guida e carichi',
    label: 'Camminata con carico 15–20 kg',
    source: 'fao_larn',
    parMen: 3.5,
    parMenRange: '3.4–3.5',
    parWomen: null,
  },
  {
    id: 'fao_carichi_capo_20_30',
    category: 'Guida e carichi',
    label: 'Trasporto carico 20–30 kg sul capo',
    source: 'fao_larn',
    parMen: 3.5,
    parMenRange: '2.4–4.2',
    parWomen: null,
  },
  {
    id: 'fao_carichi_camminata_25_30',
    category: 'Guida e carichi',
    label: 'Camminata con carico 25–30 kg',
    source: 'fao_larn',
    parMen: 3.9,
    parMenRange: '3.8–4.1',
    parWomen: null,
  },
  {
    id: 'fao_carichi_carretto_scarico',
    category: 'Guida e carichi',
    label: 'Traino carretto a mano scarico',
    source: 'fao_larn',
    parMen: 4.82,
    parWomen: null,
  },
  {
    id: 'fao_carichi_spalle_27',
    category: 'Guida e carichi',
    label: 'Trasporto carico 27 kg con cinghie sulle spalle (pendenze variabili)',
    source: 'fao_larn',
    parMen: 5.0,
    parMenRange: '2.3–7.7',
    parWomen: null,
  },
  {
    id: 'fao_carichi_riscio_1p',
    category: 'Guida e carichi',
    label: 'Traino risciò vuoto / 1 persona',
    source: 'fao_larn',
    parMen: 5.3,
    parMenRange: '4.0–6.6',
    parWomen: null,
  },
  {
    id: 'fao_carichi_frontale_27',
    category: 'Guida e carichi',
    label: 'Trasporto carico 27 kg con cinghia frontale (pendenze variabili)',
    source: 'fao_larn',
    parMen: 5.32,
    parMenRange: '2.4–8.0',
    parWomen: null,
  },
  {
    id: 'fao_carichi_sacchi_9',
    category: 'Guida e carichi',
    label: 'Caricamento sacchi da 9 kg su autocarro',
    source: 'fao_larn',
    parMen: 5.78,
    parWomen: null,
  },
  {
    id: 'fao_carichi_capo_35_60',
    category: 'Guida e carichi',
    label: 'Trasporto carico 35–60 kg sul capo',
    source: 'fao_larn',
    parMen: 5.8,
    parMenRange: '5.0–7.0',
    parWomen: null,
  },
  {
    id: 'fao_carichi_riscio_2p',
    category: 'Guida e carichi',
    label: 'Traino risciò con 2 persone',
    source: 'fao_larn',
    parMen: 7.2,
    parMenRange: '6.7–7.8',
    parWomen: null,
  },
  {
    id: 'fao_carichi_carretto_carico',
    category: 'Guida e carichi',
    label: 'Traino carretto a mano con carico 185–370 kg',
    source: 'fao_larn',
    parMen: 8.3,
    parMenRange: '7.0–9.6',
    parWomen: null,
  },
  {
    id: 'fao_carichi_sacchi_16',
    category: 'Guida e carichi',
    label: 'Caricamento sacchi da 16 kg su autocarro',
    source: 'fao_larn',
    parMen: 9.65,
    parWomen: null,
  },

  // 6. Agricoltura
  {
    id: 'fao_agri_guida_trattore',
    category: 'Agricoltura',
    label: 'Guida del trattore',
    source: 'fao_larn',
    parMen: 2.1,
    parMenRange: '1.9–2.3',
    parWomen: null,
  },
  {
    id: 'fao_agri_aratura_trattore',
    category: 'Agricoltura',
    label: 'Aratura con trattore',
    source: 'fao_larn',
    parMen: 3.4,
    parWomen: null,
  },
  {
    id: 'fao_agri_aratura_bufalo',
    category: 'Agricoltura',
    label: 'Aratura con bufalo',
    source: 'fao_larn',
    parMen: 3.6,
    parWomen: null,
  },
  {
    id: 'fao_agri_spigolatura',
    category: 'Agricoltura',
    label: 'Spigolatura / raccolta residui',
    source: 'fao_larn',
    parMen: null,
    parWomen: 4.5,
  },
  {
    id: 'fao_agri_macinazione_pietra',
    category: 'Agricoltura',
    label: 'Macinazione cereali con pietra da mulino',
    source: 'fao_larn',
    parMen: null,
    parWomen: 4.6,
  },
  {
    id: 'fao_agri_aratura_cavallo',
    category: 'Agricoltura',
    label: 'Aratura con cavallo',
    source: 'fao_larn',
    parMen: 4.8,
    parWomen: null,
  },
  {
    id: 'fao_agri_zappatura',
    category: 'Agricoltura',
    label: 'Zappatura',
    source: 'fao_larn',
    parMen: 4.2,
    parMenRange: '3.6–4.6',
    parWomen: 5.3,
    parWomenRange: '4.7–6.5',
  },
  {
    id: 'fao_agri_concimazione_letame',
    category: 'Agricoltura',
    label: 'Concimazione / spargimento letame',
    source: 'fao_larn',
    parMen: 5.2,
    parMenRange: '4.9–5.4',
    parWomen: null,
  },
  {
    id: 'fao_agri_irrorazione',
    category: 'Agricoltura',
    label: 'Irrorazione / trattamenti',
    source: 'fao_larn',
    parMen: 5.2,
    parWomen: null,
  },
  {
    id: 'fao_agri_vangatura',
    category: 'Agricoltura',
    label: 'Vangatura / scavo manuale',
    source: 'fao_larn',
    parMen: 5.6,
    parWomen: 5.7,
  },
  {
    id: 'fao_agri_caricamento_sacchi',
    category: 'Agricoltura',
    label: 'Caricamento sacchi su autocarro',
    source: 'fao_larn',
    parMen: 6.6,
    parWomen: null,
  },

  // 7. Riso / Mais
  {
    id: 'fao_rm_sgranatura_mais',
    category: 'Riso / Mais',
    label: 'Sgranatura mais (Shelling)',
    source: 'fao_larn',
    parMen: null,
    parWomen: 1.6,
  },
  {
    id: 'fao_rm_cernita_mais',
    category: 'Riso / Mais',
    label: 'Cernita mais (Sorting)',
    source: 'fao_larn',
    parMen: null,
    parWomen: 1.9,
  },
  {
    id: 'fao_rm_vagliatura_riso',
    category: 'Riso / Mais',
    label: 'Vagliatura riso (Winnowing)',
    source: 'fao_larn',
    parMen: 2.9,
    parMenRange: '2.3–3.6',
    parWomen: 2.7,
    parWomenRange: '2.5–2.9',
  },
  {
    id: 'fao_rm_concimazione_riso',
    category: 'Riso / Mais',
    label: 'Concimazione riso',
    source: 'fao_larn',
    parMen: 3.1,
    parWomen: null,
  },
  {
    id: 'fao_rm_diserbo_mais',
    category: 'Riso / Mais',
    label: 'Diserbo mais (Weeding)',
    source: 'fao_larn',
    parMen: null,
    parWomen: 3.2,
  },
  {
    id: 'fao_rm_trapianto_riso',
    category: 'Riso / Mais',
    label: 'Trapianto piantine riso',
    source: 'fao_larn',
    parMen: 3.3,
    parMenRange: '3.1–3.4',
    parWomen: 3.7,
    parWomenRange: '3.5–4.0',
  },
  {
    id: 'fao_rm_raccolta_riso',
    category: 'Riso / Mais',
    label: 'Raccolta riso',
    source: 'fao_larn',
    parMen: 3.5,
    parMenRange: '2.4–4.2',
    parWomen: 3.8,
    parWomenRange: '3.5–4.4',
  },
  {
    id: 'fao_rm_semina_riso',
    category: 'Riso / Mais',
    label: 'Semina riso',
    source: 'fao_larn',
    parMen: 3.7,
    parMenRange: '3.5–4.0',
    parWomen: 3.6,
    parWomenRange: '2.6–4.7',
  },
  {
    id: 'fao_rm_legatura_covoni',
    category: 'Riso / Mais',
    label: 'Legatura covoni riso',
    source: 'fao_larn',
    parMen: 3.7,
    parWomen: 3.0,
  },
  {
    id: 'fao_rm_semina_mais',
    category: 'Riso / Mais',
    label: 'Semina mais',
    source: 'fao_larn',
    parMen: null,
    parWomen: 4.1,
  },
  {
    id: 'fao_rm_raccolta_mais',
    category: 'Riso / Mais',
    label: 'Raccolta mais',
    source: 'fao_larn',
    parMen: null,
    parWomen: 4.9,
    parWomenRange: '4.7–5.1',
  },
  {
    id: 'fao_rm_trebbiatura_riso',
    category: 'Riso / Mais',
    label: 'Trebbiatura riso',
    source: 'fao_larn',
    parMen: 5.4,
    parMenRange: '4.6–5.0',
    parWomen: 5.1,
    parWomenRange: '4.8–5.4',
  },

  // 8. Canna / Tuberi
  {
    id: 'fao_ct_cernita_tuberi',
    category: 'Canna / Tuberi',
    label: 'Cernita tuberi in ginocchio',
    source: 'fao_larn',
    parMen: null,
    parWomen: 2.2,
    parWomenRange: '1.6–2.7',
  },
  {
    id: 'fao_ct_legatura_canna',
    category: 'Canna / Tuberi',
    label: 'Legatura canna da zucchero',
    source: 'fao_larn',
    parMen: null,
    parWomen: 3.0,
  },
  {
    id: 'fao_ct_raccolta_tuberi',
    category: 'Canna / Tuberi',
    label: 'Raccolta tuberi',
    source: 'fao_larn',
    parMen: 4.4,
    parMenRange: '3.5–5.7',
    parWomen: 3.0,
    parWomenRange: '2.8–3.4',
  },
  {
    id: 'fao_ct_piantagione_tuberi',
    category: 'Canna / Tuberi',
    label: 'Piantagione tuberi',
    source: 'fao_larn',
    parMen: 5.0,
    parWomen: 3.9,
    parWomenRange: '3.6–5.0',
  },
  {
    id: 'fao_ct_caricamento_canne',
    category: 'Canna / Tuberi',
    label: 'Caricamento canne su carro',
    source: 'fao_larn',
    parMen: 5.6,
    parWomen: null,
  },
  {
    id: 'fao_ct_taglio_canna',
    category: 'Canna / Tuberi',
    label: 'Taglio canna da zucchero',
    source: 'fao_larn',
    parMen: 7.0,
    parMenRange: '6.6–7.9',
    parWomen: null,
  },

  // 9. Zootecnia
  {
    id: 'fao_zoo_trasporto_paglia',
    category: 'Zootecnia',
    label: 'Trasporto paglia',
    source: 'fao_larn',
    parMen: 3.1,
    parWomen: null,
  },
  {
    id: 'fao_zoo_mungitura_mecc',
    category: 'Zootecnia',
    label: 'Mungitura meccanica',
    source: 'fao_larn',
    parMen: 3.2,
    parWomen: null,
  },
  {
    id: 'fao_zoo_mungitura_man',
    category: 'Zootecnia',
    label: 'Mungitura manuale',
    source: 'fao_larn',
    parMen: 3.6,
    parMenRange: '3.1–4.1',
    parWomen: null,
  },
  {
    id: 'fao_zoo_pulizia_attrezzature',
    category: 'Zootecnia',
    label: 'Pulizia attrezzature',
    source: 'fao_larn',
    parMen: 4.0,
    parWomen: null,
  },
  {
    id: 'fao_zoo_governo_animali',
    category: 'Zootecnia',
    label: 'Governo animali e pulizia stalla',
    source: 'fao_larn',
    parMen: 4.6,
    parWomen: null,
  },
  {
    id: 'fao_zoo_taglio_paglia',
    category: 'Zootecnia',
    label: 'Taglio paglia',
    source: 'fao_larn',
    parMen: 5.0,
    parWomen: null,
  },
  {
    id: 'fao_zoo_strigliatura',
    category: 'Zootecnia',
    label: 'Strigliatura / cura cavalli',
    source: 'fao_larn',
    parMen: 5.5,
    parMenRange: '3.8–7.1',
    parWomen: null,
  },

  // 10. Pesca / Silvicoltura
  {
    id: 'fao_ps_pesca_lenza',
    category: 'Pesca / Silvicoltura',
    label: 'Pesca con lenza',
    source: 'fao_larn',
    parMen: 1.9,
    parWomen: null,
  },
  {
    id: 'fao_ps_pesca_fiocina',
    category: 'Pesca / Silvicoltura',
    label: 'Pesca con fiocina / lancia',
    source: 'fao_larn',
    parMen: 2.3,
    parWomen: null,
  },
  {
    id: 'fao_ps_caccia',
    category: 'Pesca / Silvicoltura',
    label: 'Caccia',
    source: 'fao_larn',
    parMen: 3.2,
    parWomen: null,
  },
  {
    id: 'fao_ps_vivaio',
    category: 'Pesca / Silvicoltura',
    label: 'Lavoro in vivaio forestale',
    source: 'fao_larn',
    parMen: 3.6,
    parWomen: null,
  },
  {
    id: 'fao_ps_pesca_mani',
    category: 'Pesca / Silvicoltura',
    label: 'Pesca con le mani',
    source: 'fao_larn',
    parMen: null,
    parWomen: 3.94,
  },
  {
    id: 'fao_ps_piantumazione',
    category: 'Pesca / Silvicoltura',
    label: 'Piantumazione alberi',
    source: 'fao_larn',
    parMen: 4.1,
    parWomen: null,
  },
  {
    id: 'fao_ps_raccolta_granchi',
    category: 'Pesca / Silvicoltura',
    label: 'Raccolta granchi',
    source: 'fao_larn',
    parMen: null,
    parWomen: 4.51,
  },
  {
    id: 'fao_ps_taglio_sega',
    category: 'Pesca / Silvicoltura',
    label: 'Taglio legno con sega (boscaiolo)',
    source: 'fao_larn',
    parMen: 5.7,
    parWomen: null,
  },
  {
    id: 'fao_ps_abbattimento',
    category: 'Pesca / Silvicoltura',
    label: 'Abbattimento alberi',
    source: 'fao_larn',
    parMen: 6.9,
    parMenRange: '5.4–8.0',
    parWomen: null,
  },

  // 11. Edilizia / Falegnameria
  {
    id: 'fao_ef_copertura_tetti',
    category: 'Edilizia / Falegnameria',
    label: 'Copertura tetti',
    source: 'fao_larn',
    parMen: 2.9,
    parWomen: null,
  },
  {
    id: 'fao_ef_carteggiatura',
    category: 'Edilizia / Falegnameria',
    label: 'Carteggiatura',
    source: 'fao_larn',
    parMen: 2.9,
    parWomen: null,
  },
  {
    id: 'fao_ef_chiodatura',
    category: 'Edilizia / Falegnameria',
    label: 'Chiodatura',
    source: 'fao_larn',
    parMen: 3.0,
    parWomen: null,
  },
  {
    id: 'fao_ef_scalpellatura_muri',
    category: 'Edilizia / Falegnameria',
    label: 'Scalpellatura muri in cemento',
    source: 'fao_larn',
    parMen: 3.3,
    parWomen: null,
  },
  {
    id: 'fao_ef_verniciatura',
    category: 'Edilizia / Falegnameria',
    label: 'Verniciatura',
    source: 'fao_larn',
    parMen: 3.6,
    parWomen: null,
  },
  {
    id: 'fao_ef_scalpello_legno_pietra',
    category: 'Edilizia / Falegnameria',
    label: 'Scalpello su legno o pietra',
    source: 'fao_larn',
    parMen: 5.0,
    parWomen: null,
  },
  {
    id: 'fao_ef_impasto_cemento',
    category: 'Edilizia / Falegnameria',
    label: 'Impasto cemento con pala',
    source: 'fao_larn',
    parMen: 5.3,
    parWomen: null,
  },
  {
    id: 'fao_ef_taglio_legno_tenero',
    category: 'Edilizia / Falegnameria',
    label: 'Taglio legno tenero con sega',
    source: 'fao_larn',
    parMen: 5.3,
    parMenRange: '5.0–5.6',
    parWomen: null,
  },
  {
    id: 'fao_ef_piallatura_legno_tenero',
    category: 'Edilizia / Falegnameria',
    label: 'Piallatura legno tenero',
    source: 'fao_larn',
    parMen: 5.7,
    parMenRange: '4.4–7.1',
    parWomen: null,
  },
  {
    id: 'fao_ef_trasporto_legname',
    category: 'Edilizia / Falegnameria',
    label: 'Trasporto legname',
    source: 'fao_larn',
    parMen: 6.6,
    parWomen: null,
  },
  {
    id: 'fao_ef_taglio_legno_duro',
    category: 'Edilizia / Falegnameria',
    label: 'Taglio legno duro con sega',
    source: 'fao_larn',
    parMen: 6.6,
    parWomen: null,
  },
  {
    id: 'fao_ef_piallatura_legno_duro',
    category: 'Edilizia / Falegnameria',
    label: 'Piallatura legno duro',
    source: 'fao_larn',
    parMen: 8.0,
    parWomen: null,
  },

  // 12. Miniera / Difesa / Soccorso
  {
    id: 'fao_mds_minatore_carico',
    category: 'Miniera / Difesa / Soccorso',
    label: 'Minatore: operazioni di carico',
    source: 'fao_larn',
    parMen: 3.2,
    parWomen: null,
  },
  {
    id: 'fao_mds_minatore_perforazione',
    category: 'Miniera / Difesa / Soccorso',
    label: 'Minatore: perforazione con martello pneumatico',
    source: 'fao_larn',
    parMen: 3.9,
    parWomen: null,
  },
  {
    id: 'fao_mds_minatore_spalatura',
    category: 'Miniera / Difesa / Soccorso',
    label: 'Minatore: spalatura',
    source: 'fao_larn',
    parMen: 4.6,
    parWomen: null,
  },
  {
    id: 'fao_mds_militare_marcia',
    category: 'Miniera / Difesa / Soccorso',
    label: 'Militare: marcia 3,2–6,4 km/h con carico 27 kg',
    source: 'fao_larn',
    parMen: 4.9,
    parWomen: null,
  },
  {
    id: 'fao_mds_militare_ostacoli',
    category: 'Miniera / Difesa / Soccorso',
    label: 'Militare: percorso ad ostacoli',
    source: 'fao_larn',
    parMen: 5.7,
    parMenRange: '5.0–6.3',
    parWomen: null,
  },
  {
    id: 'fao_mds_militare_trincee',
    category: 'Miniera / Difesa / Soccorso',
    label: 'Militare: scavo trincee',
    source: 'fao_larn',
    parMen: 6.4,
    parMenRange: '4.6–7.9',
    parWomen: null,
  },
  {
    id: 'fao_mds_vvf_manichetta',
    category: 'Miniera / Difesa / Soccorso',
    label: 'Vigile del fuoco: trascinamento manichetta',
    source: 'fao_larn',
    parMen: 9.8,
    parWomen: null,
  },
  {
    id: 'fao_mds_vvf_scale',
    category: 'Miniera / Difesa / Soccorso',
    label: 'Vigile del fuoco: salita scale con equipaggiamento',
    source: 'fao_larn',
    parMen: 12.2,
    parWomen: null,
  },
];

// ============================================================================
// DATASET 2 — 2024 Adult Compendium of Physical Activities (40 mansioni, 6 settori)
// ============================================================================
export const COMPENDIUM_2024_OCCUPATIONS: OccupationalCatalogItem[] = [
  // 1. Postazioni attive
  {
    id: 'comp_pa_riunioni',
    category: 'Postazioni attive',
    label: 'Riunioni seduti con conversazione',
    source: 'compendium_2024',
    compendiumCode: '11585',
    met: 1.3,
  },
  {
    id: 'comp_pa_ufficio_pc',
    category: 'Postazioni attive',
    label: "Lavoro d'ufficio seduti al computer",
    source: 'compendium_2024',
    compendiumCode: '11580',
    met: 1.5,
  },
  {
    id: 'comp_pa_standing_desk',
    category: 'Postazioni attive',
    label: 'Scrivania in piedi (Standing desk, lavoro leggero)',
    source: 'compendium_2024',
    compendiumCode: '11600',
    met: 1.8,
  },
  {
    id: 'comp_pa_pedal_desk',
    category: 'Postazioni attive',
    label: 'Postazione con pedaliera (Pedal desk, generico)',
    source: 'compendium_2024',
    compendiumCode: '11000',
    met: 2.0,
  },
  {
    id: 'comp_pa_tapis_molto_lento',
    category: 'Postazioni attive',
    label: 'Postazione con tapis roulant molto lento (~1,6 km/h)',
    source: 'compendium_2024',
    compendiumCode: '11003',
    met: 2.0,
  },
  {
    id: 'comp_pa_pedal_leggera',
    category: 'Postazioni attive',
    label: 'Postazione con pedaliera leggera (30–50 W)',
    source: 'compendium_2024',
    compendiumCode: '11001',
    met: 2.3,
  },
  {
    id: 'comp_pa_tapis_lento',
    category: 'Postazioni attive',
    label: 'Postazione con tapis roulant lento (~2,4–3,2 km/h)',
    source: 'compendium_2024',
    compendiumCode: '11004',
    met: 2.8,
  },
  {
    id: 'comp_pa_pedal_moderata',
    category: 'Postazioni attive',
    label: 'Postazione con pedaliera moderata (60–80 W)',
    source: 'compendium_2024',
    compendiumCode: '11002',
    met: 3.8,
  },

  // 2. Sanità e cura della persona
  {
    id: 'comp_san_parrucchiere',
    category: 'Sanità e cura della persona',
    label: 'Parrucchiere / barbiere / estetista (in piedi)',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 1.9,
    metRange: '1.8–2.0',
  },
  {
    id: 'comp_san_infermiere',
    category: 'Sanità e cura della persona',
    label: 'Infermiere / assistenza paziente in corsia',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 3.0,
  },
  {
    id: 'comp_san_fisioterapista',
    category: 'Sanità e cura della persona',
    label: 'Fisioterapista / massoterapista (terapia manuale)',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 3.5,
    metRange: '3.0–4.0',
  },
  {
    id: 'comp_san_veterinario',
    category: 'Sanità e cura della persona',
    label: 'Veterinario (cura e visita animali)',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 3.5,
    metRange: '3.0–4.0',
  },
  {
    id: 'comp_san_oss',
    category: 'Sanità e cura della persona',
    label: 'Operatore socio-sanitario (sollevamento/trasferimento pazienti)',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 4.25,
    metRange: '4.0–4.5',
  },

  // 3. Commercio e ristorazione
  {
    id: 'comp_cr_cassiere',
    category: 'Commercio e ristorazione',
    label: 'Cassiere / addetto vendita al banco (in piedi)',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 1.9,
    metRange: '1.8–2.0',
  },
  {
    id: 'comp_cr_panetteria_leggera',
    category: 'Commercio e ristorazione',
    label: 'Panetteria / pizzeria, lavorazione leggera',
    source: 'compendium_2024',
    compendiumCode: '11015',
    met: 2.0,
  },
  {
    id: 'comp_cr_cameriere',
    category: 'Commercio e ristorazione',
    label: 'Cameriere / servizio ai tavoli',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 2.4,
    metRange: '2.3–2.5',
  },
  {
    id: 'comp_cr_cuoco',
    category: 'Commercio e ristorazione',
    label: 'Cuoco / chef in cucina professionale',
    source: 'compendium_2024',
    compendiumCode: '11080',
    met: 2.5,
  },
  {
    id: 'comp_cr_scaffali',
    category: 'Commercio e ristorazione',
    label: 'Rifornimento scaffali supermercato',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 2.75,
    metRange: '2.5–3.0',
  },
  {
    id: 'comp_cr_panetteria_moderata',
    category: 'Commercio e ristorazione',
    label: 'Panetteria / pizzeria, impasto e forno (sforzo moderato)',
    source: 'compendium_2024',
    compendiumCode: '11020',
    met: 3.5,
    metRange: '3.0–4.0',
  },

  // 4. Logistica e magazzino
  {
    id: 'comp_lm_spedizioni_leggere',
    category: 'Logistica e magazzino',
    label: 'Magazzino / centro spedizioni, carico/scarico scatole leggere',
    source: 'compendium_2024',
    compendiumCode: '11860',
    met: 2.3,
  },
  {
    id: 'comp_lm_mulettista',
    category: 'Logistica e magazzino',
    label: 'Mulettista / operatore gru e macchinari da seduto',
    source: 'compendium_2024',
    compendiumCode: '11590',
    met: 2.5,
  },
  {
    id: 'comp_lm_fabbrica_5kg',
    category: 'Logistica e magazzino',
    label: 'Magazziniere di fabbrica, movimentazione scatole ~5 kg',
    source: 'compendium_2024',
    compendiumCode: '11862',
    met: 4.3,
  },
  {
    id: 'comp_lm_magazziniere_10_15kg',
    category: 'Logistica e magazzino',
    label: 'Magazziniere, movimentazione continua scatole 10–15 kg',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 5.5,
    metRange: '5.0–6.0',
  },
  {
    id: 'comp_lm_magazziniere_edile',
    category: 'Logistica e magazzino',
    label: 'Magazziniere edile, trasporto carichi pesanti (mattoni, sacchi, attrezzi)',
    source: 'compendium_2024',
    compendiumCode: '11060',
    met: 8.0,
  },

  // 5. Officina, impianti e manutenzione
  {
    id: 'comp_oim_pulizie_leggero',
    category: 'Officina, impianti e manutenzione',
    label: 'Addetto pulizie / custodia (sforzo leggero)',
    source: 'compendium_2024',
    compendiumCode: '11125',
    met: 2.3,
  },
  {
    id: 'comp_oim_muratore_leggeri',
    category: 'Officina, impianti e manutenzione',
    label: 'Muratore, lavori leggeri',
    source: 'compendium_2024',
    compendiumCode: '11482',
    met: 2.5,
  },
  {
    id: 'comp_oim_metalmeccanico',
    category: 'Officina, impianti e manutenzione',
    label: 'Operaio metalmeccanico (tornio, saldatura, lamiera)',
    source: 'compendium_2024',
    compendiumCode: '11430',
    met: 3.0,
  },
  {
    id: 'comp_oim_idraulico',
    category: 'Officina, impianti e manutenzione',
    label: 'Idraulico',
    source: 'compendium_2024',
    compendiumCode: '11516',
    met: 3.0,
  },
  {
    id: 'comp_oim_meccanico_auto',
    category: 'Officina, impianti e manutenzione',
    label: "Meccanico d'auto / riparazione veicoli",
    source: 'compendium_2024',
    compendiumCode: null,
    met: 3.15,
    metRange: '3.0–3.3',
  },
  {
    id: 'comp_oim_elettricista',
    category: 'Officina, impianti e manutenzione',
    label: 'Elettricista (cablaggio, tracce, installazioni)',
    source: 'compendium_2024',
    compendiumCode: '11130',
    met: 3.3,
  },
  {
    id: 'comp_oim_pulizie_moderato',
    category: 'Officina, impianti e manutenzione',
    label: 'Addetto pulizie / custodia (sforzo moderato)',
    source: 'compendium_2024',
    compendiumCode: '11126',
    met: 3.65,
    metRange: '3.5–3.8',
  },
  {
    id: 'comp_oim_ristrutturazione',
    category: 'Officina, impianti e manutenzione',
    label: 'Edilizia, ristrutturazione generale',
    source: 'compendium_2024',
    compendiumCode: '11120',
    met: 4.0,
  },
  {
    id: 'comp_oim_muratore_moderati',
    category: 'Officina, impianti e manutenzione',
    label: 'Muratore, lavori moderati',
    source: 'compendium_2024',
    compendiumCode: '11480',
    met: 4.3,
  },
  {
    id: 'comp_oim_pressa',
    category: 'Officina, impianti e manutenzione',
    label: 'Operaio metalmeccanico su pressa / punzonatrice',
    source: 'compendium_2024',
    compendiumCode: '11450',
    met: 5.0,
  },
  {
    id: 'comp_oim_cantiere_vigoroso',
    category: 'Officina, impianti e manutenzione',
    label: 'Lavoro manuale vigoroso in cantiere',
    source: 'compendium_2024',
    compendiumCode: '11477',
    met: 6.5,
  },

  // 6. Istruzione, sicurezza e spettacolo
  {
    id: 'comp_iss_insegnante',
    category: 'Istruzione, sicurezza e spettacolo',
    label: 'Insegnante / docente in aula (in piedi e camminata)',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 2.05,
    metRange: '1.8–2.3',
  },
  {
    id: 'comp_iss_musicista',
    category: 'Istruzione, sicurezza e spettacolo',
    label: 'Musicista professionista (strumenti ad arco, fiato, percussioni)',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 2.75,
    metRange: '2.0–3.5',
  },
  {
    id: 'comp_iss_polizia',
    category: 'Istruzione, sicurezza e spettacolo',
    label: 'Agente di polizia / sicurezza (pattugliamento operativo)',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 3.25,
    metRange: '2.5–4.0',
  },
  {
    id: 'comp_iss_attore',
    category: 'Istruzione, sicurezza e spettacolo',
    label: 'Attore / ballerino / lavoro su palcoscenico',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 3.75,
    metRange: '3.0–4.5',
  },
  {
    id: 'comp_iss_fitness',
    category: 'Istruzione, sicurezza e spettacolo',
    label: 'Insegnante di educazione fisica / istruttore fitness',
    source: 'compendium_2024',
    compendiumCode: null,
    met: 5.0,
    metRange: '4.0–6.0',
  },
];

export const ALL_OCCUPATIONAL_PAR_ITEMS: OccupationalCatalogItem[] = [
  ...FAO_LARN_OCCUPATIONS,
  ...COMPENDIUM_2024_OCCUPATIONS,
];

const OCCUPATION_BY_ID = new Map<string, OccupationalCatalogItem>(
  ALL_OCCUPATIONAL_PAR_ITEMS.map((item) => [item.id, item])
);

export function getOccupationById(id: string | undefined | null): OccupationalCatalogItem | undefined {
  if (!id) return undefined;
  return OCCUPATION_BY_ID.get(id);
}

export const FAO_LARN_CATEGORIES: string[] = Array.from(
  new Set(FAO_LARN_OCCUPATIONS.map((item) => item.category))
);

export const COMPENDIUM_2024_CATEGORIES: string[] = Array.from(
  new Set(COMPENDIUM_2024_OCCUPATIONS.map((item) => item.category))
);

export const ALL_OCCUPATIONAL_CATEGORIES: string[] = [
  ...FAO_LARN_CATEGORIES,
  ...COMPENDIUM_2024_CATEGORIES,
];
