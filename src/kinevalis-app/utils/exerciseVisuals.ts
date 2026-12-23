import type {
  EquipmentType,
  ExerciseCatalogItem,
  MuscleGroup,
  TrainingCategory,
} from '../types/training';
import {
  BASE_EXERCISES,
  normalizeExerciseCatalogName,
  normalizeTrainingCategory,
} from './training';

/**
 * Only Forza / Ipertrofia and Potenza / Pliometria support exercise thumbnails,
 * initials fallback tiles, and technical execution guidelines.
 * Circuit Training and Corsa intentionally omit images, initials, and guides.
 */
export function supportsExerciseVisualsAndGuides(
  category?: TrainingCategory
): boolean {
  const normalized = normalizeTrainingCategory(category);
  return normalized === 'forza' || normalized === 'potenza';
}

export type MovementPattern =
  | 'chest_press'
  | 'chest_fly'
  | 'chest_pushup_dip'
  | 'back_vertical_pull'
  | 'back_horizontal_row'
  | 'shoulder_press'
  | 'shoulder_raise'
  | 'quad_squat_lunge'
  | 'quad_extension'
  | 'hinge_deadlift'
  | 'glute_thrust'
  | 'hamstring_curl'
  | 'calves'
  | 'biceps_forearm'
  | 'triceps'
  | 'core'
  | 'plyo_power';

export interface ExerciseExecutionCues {
  setup: string;
  execution: string;
  avoid: string;
}

export interface ResolvedExerciseGuide {
  name: string;
  pattern: MovementPattern;
  patternLabel: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: EquipmentType | null;
  cues: ExerciseExecutionCues;
}

const PLYO_POWER_REGEX =
  /\b(box\s*jump|depth\s*jump|drop\s*jump|broad\s*jump|jump\s*squat|squat\s*jump|tuck\s*jump|skater\s*jump|pogo|hurdle\s*hop|hop\s*monopodalico|slancio|clean|snatch|jerk|medball|medicine\s*ball|palla\s*medica|slam|throw|plyo|pliometric|esplosiv|clapping\s*push|push\s*press)\b/i;

function formatMuscleLabel(muscle: MuscleGroup): string {
  return muscle === 'Core' ? 'Core / Addome' : muscle;
}

function classifyMovementPattern(
  name: string,
  muscleGroup?: MuscleGroup
): MovementPattern {
  const n = name.toLowerCase();

  if (PLYO_POWER_REGEX.test(n)) {
    return 'plyo_power';
  }

  switch (muscleGroup) {
    case 'Petto':
      if (/croc|fly|pec\s*deck|pectoral/.test(n)) return 'chest_fly';
      if (/push-?up|piegament|dip/.test(n)) return 'chest_pushup_dip';
      return 'chest_press';

    case 'Dorso':
      if (/lat|trazion|pull-?up|chin-?up|pullover|pulldown/.test(n)) {
        return 'back_vertical_pull';
      }
      return 'back_horizontal_row';

    case 'Spalle':
      if (/press|lento|military|pike/.test(n)) return 'shoulder_press';
      return 'shoulder_raise';

    case 'Quadricipiti':
      if (/leg\s*ext|extension/.test(n)) return 'quad_extension';
      return 'quad_squat_lunge';

    case 'Femorali':
      if (/curl|nordic|ghd|slider/.test(n)) return 'hamstring_curl';
      return 'hinge_deadlift';

    case 'Glutei':
      if (/stacco|deadlift|pull-?through|hyperextension|back\s*ext/.test(n)) {
        return 'hinge_deadlift';
      }
      if (/sumo\s*squat/.test(n)) return 'quad_squat_lunge';
      return 'glute_thrust';

    case 'Polpacci':
      return 'calves';

    case 'Bicipiti':
    case 'Avambracci':
      return 'biceps_forearm';

    case 'Tricipiti':
      return 'triceps';

    case 'Core':
      return 'core';

    default: {
      // Name-only inference fallback if muscleGroup is unavailable
      if (/panca|chest\s*press|floor\s*press/.test(n)) return 'chest_press';
      if (/croc|pec\s*deck|fly/.test(n)) return 'chest_fly';
      if (/push-?up|piegament/.test(n)) return 'chest_pushup_dip';
      if (/lat|trazion|pull-?up|chin-?up|pulldown/.test(n)) return 'back_vertical_pull';
      if (/remator|row|pulley|scrollat/.test(n)) return 'back_horizontal_row';
      if (/military|lento\s*avanti|shoulder\s*press|arnold/.test(n)) return 'shoulder_press';
      if (/alzat|face\s*pull|rear\s*delt|reverse\s*pec/.test(n)) return 'shoulder_raise';
      if (/leg\s*ext/.test(n)) return 'quad_extension';
      if (/squat|leg\s*press|affond|lunge|step-?up|bulgarian/.test(n)) return 'quad_squat_lunge';
      if (/hip\s*thrust|ponte\s*glute|glute|abductor|frog\s*pump/.test(n)) return 'glute_thrust';
      if (/leg\s*curl|nordic|ghd/.test(n)) return 'hamstring_curl';
      if (/stacco|deadlift|rdl|good\s*morning|swing/.test(n)) return 'hinge_deadlift';
      if (/calf|polpacc|tibial/.test(n)) return 'calves';
      if (/pushdown|french\s*press|tricipit|dip/.test(n)) return 'triceps';
      if (/curl|bicipit|avambracc|wrist|farmer/.test(n)) return 'biceps_forearm';
      if (/plank|crunch|addom|core|leg\s*raise|rollout|pallof|hollow|dead\s*bug/.test(n)) {
        return 'core';
      }
      return 'chest_press';
    }
  }
}

const PATTERN_DEFAULTS: Record<
  MovementPattern,
  {
    patternLabel: string;
    defaultPrimary: string;
    secondaryMuscles: string[];
    cues: ExerciseExecutionCues;
  }
> = {
  chest_press: {
    patternLabel: 'Spinta orizzontale',
    defaultPrimary: 'Petto',
    secondaryMuscles: ['Deltoide anteriore', 'Tricipiti'],
    cues: {
      setup: 'Appoggia saldamente piedi e glutei, adduci le scapole e mantieni il petto aperto.',
      execution: 'Scendi controllato portando i gomiti a circa 45° dal busto, poi spingi in modo fluido.',
      avoid: 'Non sollevare le spalle verso le orecchie e non rimbalzare il carico sul petto.',
    },
  },
  chest_fly: {
    patternLabel: 'Adduzione / Aperture petto',
    defaultPrimary: 'Petto',
    secondaryMuscles: ['Deltoide anteriore'],
    cues: {
      setup: 'Petto alto, scapole stabili e gomiti leggermente flessi in angolo fisso.',
      execution: 'Apri finché senti un allungamento controllato sul petto, poi richiudi avvicinando i gomiti.',
      avoid: 'Evita di piegare eccessivamente i gomiti trasformando il movimento in una spinta.',
    },
  },
  chest_pushup_dip: {
    patternLabel: 'Spinta a corpo libero',
    defaultPrimary: 'Petto',
    secondaryMuscles: ['Tricipiti', 'Deltoide anteriore', 'Core'],
    cues: {
      setup: 'Attiva addome e glutei mantenendo testa, tronco e bacino allineati.',
      execution: 'Controlla la discesa con gomiti a 45° e spingi con decisione fino a estensione fluida.',
      avoid: 'Non lasciare cadere il bacino verso il basso e non aprire i gomiti a 90°.',
    },
  },
  back_vertical_pull: {
    patternLabel: 'Tirata verticale',
    defaultPrimary: 'Dorso',
    secondaryMuscles: ['Bicipiti', 'Avambracci'],
    cues: {
      setup: 'Afferra saldamente la barra, abbassa le spalle lontano dalle orecchie e tieni il petto aperto.',
      execution: 'Tira pensando di portare i gomiti verso i fianchi con una breve pausa al termine della tirata.',
      avoid: 'Non dondolare eccessivamente col busto all’indietro e non chiudere le spalle in avanti.',
    },
  },
  back_horizontal_row: {
    patternLabel: 'Tirata orizzontale',
    defaultPrimary: 'Dorso',
    secondaryMuscles: ['Deltoide posteriore', 'Bicipiti'],
    cues: {
      setup: 'Mantieni la schiena neutra e stabile con il core attivo prima di iniziare la trazione.',
      execution: 'Tira i gomiti indietro lungo i fianchi avvicinando le scapole con controllo.',
      avoid: 'Evita strattoni lombari e non accorciare il movimento fermandoti a metà corsa.',
    },
  },
  shoulder_press: {
    patternLabel: 'Spinta verticale',
    defaultPrimary: 'Spalle',
    secondaryMuscles: ['Tricipiti', 'Core'],
    cues: {
      setup: 'Polsi dritti sopra i gomiti, glutei e addome contratti per stabilizzare la colonna.',
      execution: 'Spingi verticalmente sopra la testa mantenendo i gomiti leggermente avanti rispetto alle spalle.',
      avoid: 'Non iperestendere la zona lombare compensando la spinta con la schiena.',
    },
  },
  shoulder_raise: {
    patternLabel: 'Alzate / Isolamento spalle',
    defaultPrimary: 'Spalle',
    secondaryMuscles: ['Trapezio superiore'],
    cues: {
      setup: 'Busto fermo, spalle basse e gomiti leggermente sbloccati lungo tutta la serie.',
      execution: 'Solleva il carico in modo controllato fino all’altezza delle spalle, poi frena la discesa.',
      avoid: 'Non usare slanci del busto e non alzare le spalle verso il collo.',
    },
  },
  quad_squat_lunge: {
    patternLabel: 'Accosciata / Spinta gambe',
    defaultPrimary: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Core'],
    cues: {
      setup: 'Piedi stabili con carico distribuito su tutta la pianta e tronco compatto.',
      execution: 'Scendi controllando ginocchia in linea con le punte, poi risali spingendo dal centro piede.',
      avoid: 'Evita che le ginocchia collassino verso l’interno o che i talloni si sollevino.',
    },
  },
  quad_extension: {
    patternLabel: 'Estensione ginocchio',
    defaultPrimary: 'Quadricipiti',
    secondaryMuscles: ['Retto femorale'],
    cues: {
      setup: 'Allinea il perno della macchina al ginocchio e posiziona il rullo subito sopra la caviglia.',
      execution: 'Estendi le gambe con controllo, mantieni 1 secondo di contrazione in alto e scendi lentamente.',
      avoid: 'Non calciare il rullo di slancio e non sollevare i glutei dal sedile.',
    },
  },
  hinge_deadlift: {
    patternLabel: 'Cerniera d’anca (Hip Hinge)',
    defaultPrimary: 'Femorali',
    secondaryMuscles: ['Glutei', 'Erettori spinali'],
    cues: {
      setup: 'Colonna neutra, carico aderente alle gambe e dorsali attivi per bloccare il busto.',
      execution: 'Spingi il bacino indietro con ginocchia morbide, poi estendi le anche contraendo i glutei.',
      avoid: 'Non arrotondare la zona lombare e non allontanare il carico dalle tibie/cosce.',
    },
  },
  glute_thrust: {
    patternLabel: 'Estensione d’anca / Glutei',
    defaultPrimary: 'Glutei',
    secondaryMuscles: ['Femorali', 'Core'],
    cues: {
      setup: 'Stabilizza il busto, mantieni il mento leggermente rientrato e le tibie verticali in spinta.',
      execution: 'Spingi attraverso i talloni portando il bacino in linea con busto e ginocchia con 1s di fermo.',
      avoid: 'Non inarcare la bassa schiena in cima al movimento e non aprire troppo i piedi.',
    },
  },
  hamstring_curl: {
    patternLabel: 'Flessione ginocchio',
    defaultPrimary: 'Femorali',
    secondaryMuscles: ['Polpacci'],
    cues: {
      setup: 'Blocca saldamente bacino e cosce sul cuscino con il rullo posizionato dietro le caviglie.',
      execution: 'Fletti le ginocchia portando i talloni verso i glutei, poi ritorna lento in estensione.',
      avoid: 'Non sollevare il bacino dalla panca/sedile e non lasciare cadere il peso in discesa.',
    },
  },
  calves: {
    patternLabel: 'Flessione plantare / Polpacci',
    defaultPrimary: 'Polpacci',
    secondaryMuscles: ['Stabilità caviglia'],
    cues: {
      setup: 'Appoggia saldamente gli avampiedi sul rialzo mantenendo ginocchia stabili.',
      execution: 'Scendi fino al massimo allungamento con breve pausa, poi sali in punta controllando il picco.',
      avoid: 'Non rimbalzare sul tendine d’Achille con ripetizioni rapide e parziali.',
    },
  },
  biceps_forearm: {
    patternLabel: 'Flessione gomito / Presa',
    defaultPrimary: 'Bicipiti',
    secondaryMuscles: ['Avambracci', 'Brachiale'],
    cues: {
      setup: 'Busto fermo, spalle rilassate indietro e gomiti stabili vicini ai fianchi.',
      execution: 'Fletti gli avambracci controllando la salita e frena completamente la fase eccentrica.',
      avoid: 'Non oscillare la schiena all’indietro per dare slancio al carico.',
    },
  },
  triceps: {
    patternLabel: 'Estensione gomito',
    defaultPrimary: 'Tricipiti',
    secondaryMuscles: ['Anconeo', 'Stabilità spalla'],
    cues: {
      setup: 'Mantieni i gomiti fissi nello spazio e le spalle stabili lontano dalle orecchie.',
      execution: 'Estendi completamente gli avambracci concentrando il lavoro sul retro del braccio.',
      avoid: 'Non far oscillare i gomiti avanti e indietro usando il peso del busto.',
    },
  },
  core: {
    patternLabel: 'Stabilità e flessione Core',
    defaultPrimary: 'Core / Addome',
    secondaryMuscles: ['Obliqui', 'Flessori anca'],
    cues: {
      setup: 'Costole chiuse verso il bacino, respirazione controllata e zona lombare protetta.',
      execution: 'Esegui il movimento o la tenuta in modo lento, mantenendo tensione costante sull’addome.',
      avoid: 'Non inarcare la bassa schiena e non tirare il collo in avanti.',
    },
  },
  plyo_power: {
    patternLabel: 'Potenza & Pliometria',
    defaultPrimary: 'Catena Estensoria / Potenza',
    secondaryMuscles: ['Quadricipiti', 'Glutei', 'Polpacci', 'Core'],
    cues: {
      setup: 'Carica rapidamente anche e caviglie mantenendo tronco compatto, sguardo avanti e braccia pronte allo slancio.',
      execution: 'Esprimi la massima velocità di spinta riducendo al minimo il tempo di contatto al suolo.',
      avoid: 'Atterra morbido assorbendo l’impatto su avampiede-tallone con ginocchia allineate alle punte, senza valgismo.',
    },
  },
};

function refineCuesForExercise(
  name: string,
  muscleGroup: MuscleGroup | undefined,
  pattern: MovementPattern,
  base: ExerciseExecutionCues
): ExerciseExecutionCues {
  const n = name.toLowerCase();

  if (pattern === 'biceps_forearm' && muscleGroup === 'Avambracci') {
    if (/farmer|hang/.test(n)) {
      return {
        setup: 'Afferra saldamente il carico o la sbarra con polsi neutri e spalle depresse.',
        execution: 'Mantieni una presa attiva e costante respirando regolarmente per tutto il tempo previsto.',
        avoid: 'Non lasciare scivolare le spalle verso le orecchie e non piegare i polsi.',
      };
    }
    return {
      setup: 'Stabilizza gli avambracci sulla panca o lungo i fianchi con presa salda.',
      execution: 'Muovi il carico lentamente lungo l’intero arco del polso o del gomito.',
      avoid: 'Evita carichi eccessivi che causano dolore tendineo o strattoni.',
    };
  }

  if (pattern === 'quad_squat_lunge') {
    if (/affondi\s+inversi|reverse\s+lunge/.test(n)) {
      return {
        setup: 'In piedi con manubri ai fianchi, piedi larghi quanto il bacino e tronco compatto leggermente inclinato avanti.',
        execution: 'Fai un passo controllato all’indietro, scendi verticalmente sfiorando il pavimento e risali spingendo dal tallone anteriore.',
        avoid: 'Non far collassare il ginocchio anteriore verso l’interno e non sbattere il ginocchio posteriore a terra.',
      };
    }
    if (/adductor|adduttor/.test(n)) {
      return {
        setup: 'Appoggia saldamente la schiena allo schienale, regola l’apertura iniziale senza forzare l’inguine e impugna le maniglie.',
        execution: 'Chiudi le cosce in modo fluido mantenendo 1 secondo di contrazione, poi riapri lentamente resistendo al carico.',
        avoid: 'Non usare carichi eccessivi che provocano strappi all’inguine e non staccare il bacino dal sedile.',
      };
    }
    if (/affond|lunge|bulgarian|step-?up/.test(n)) {
      return {
        setup: 'Mantieni i piedi alla larghezza del bacino (non su una sola linea) per garantire equilibrio.',
        execution: 'Scendi in verticale controllando il ginocchio anteriore e spingi dal piede avanti per risalire.',
        avoid: 'Non far collassare il ginocchio verso l’interno e non sbilanciarti sulle punte.',
      };
    }
    if (/leg\s*press/.test(n)) {
      return {
        setup: 'Appoggia completamente schiena e sacro allo schienale, piedi simmetrici sulla pedana.',
        execution: 'Scendi finché il bacino resta aderente allo schienale, poi spingi senza bloccare di colpo le ginocchia.',
        avoid: 'Non staccare il bacino dal sedile in fondo alla discesa e non iperestendere le ginocchia.',
      };
    }
  }

  if (pattern === 'triceps' && /french|sopra\s*la\s*testa|overhead|katana/.test(n)) {
    return {
      setup: 'Posiziona i gomiti stabili verso l’alto o leggermente inclinati e mantieni il core attivo.',
      execution: 'Scendi controllato in massimo allungamento del tricipite, poi estendi fluidamente gli avambracci.',
      avoid: 'Non allargare bruscamente i gomiti verso l’esterno e non inarcare la schiena.',
    };
  }

  if (pattern === 'core' && /plank|hollow|dead\s*bug|pallof|carry/.test(n)) {
    return {
      setup: 'Allinea testa, spalle e bacino attivando addome e glutei in retroversione controllata.',
      execution: 'Mantieni la posizione stabile respirando in modo regolare senza perdere compattezza.',
      avoid: 'Non lasciar cedere la zona lombare verso il basso e non trattenere il respiro.',
    };
  }

  if (pattern === 'shoulder_raise' && /posteriori.*panca\s+inclinat/.test(n)) {
    return {
      setup: 'Appoggia petto e addome proni su panca inclinata a 30–45°, testa neutra e braccia perpendicolari al pavimento.',
      execution: 'Solleva i manubri lateralmente con gomiti leggermente flessi concentrando il lavoro sul deltoide posteriore.',
      avoid: 'Non staccare il petto dallo schienale per darti slancio e non chiudere i trapezi verso il collo.',
    };
  }

  if (pattern === 'glute_thrust' && /ponte\s+glutei\s+a\s+terra|glute\s+bridge/.test(n)) {
    return {
      setup: 'Supino a terra con ginocchia piegate, talloni vicini ai glutei e braccia lungo i fianchi con addome attivo.',
      execution: 'Spingi attraverso i talloni sollevando il bacino fino ad allineare ginocchia, anche e spalle, con 1s di pausa in alto.',
      avoid: 'Non iperestendere la zona lombare in cima al movimento e non lasciare che le ginocchia cadano verso l’interno.',
    };
  }

  if (pattern === 'core' && /mountain\s+climber/.test(n)) {
    return {
      setup: 'Posizione di plank alto con mani direttamente sotto le spalle, addome contratto e corpo allineato.',
      execution: 'Porta alternativamente le ginocchia verso il petto con ritmo controllato mantenendo fermo il bacino.',
      avoid: 'Non sollevare eccessivamente i glutei verso l’alto e non lasciare cedere la bassa schiena.',
    };
  }

  return base;
}

export function resolveExerciseGuide(input: {
  name: string;
  muscleGroup?: MuscleGroup;
  equipment?: EquipmentType;
  category?: TrainingCategory;
  customExercises?: ExerciseCatalogItem[];
}): ResolvedExerciseGuide | null {
  if (input.category && !supportsExerciseVisualsAndGuides(input.category)) {
    return null;
  }

  const key = normalizeExerciseCatalogName(input.name);
  const lowerName = key;

  // Automatic lookup across custom + built-in catalog items to enrich legacy routines/sessions
  const catalogMatch =
    input.customExercises?.find((ex) => normalizeExerciseCatalogName(ex.name) === key) ??
    BASE_EXERCISES.find((ex) => normalizeExerciseCatalogName(ex.name) === key);

  if (catalogMatch?.category && !supportsExerciseVisualsAndGuides(catalogMatch.category)) {
    return null;
  }

  const resolvedMuscleGroup = input.muscleGroup ?? catalogMatch?.muscleGroup;
  const resolvedEquipment = input.equipment ?? catalogMatch?.equipment ?? null;

  const pattern = classifyMovementPattern(input.name, resolvedMuscleGroup);
  const spec = PATTERN_DEFAULTS[pattern];

  const isAdductor = /adductor|adduttor/.test(lowerName);
  const isMountainClimbers = /mountain\s+climber/.test(lowerName);
  const isInclineRearDelt = /posteriori.*panca\s+inclinat/.test(lowerName);

  const primaryMuscle = isAdductor
    ? 'Adduttori'
    : resolvedMuscleGroup
    ? formatMuscleLabel(resolvedMuscleGroup)
    : spec.defaultPrimary;

  const secondaryMuscles = isAdductor
    ? ['Quadricipiti', 'Stabilità bacino']
    : isInclineRearDelt
    ? ['Deltoide posteriore', 'Romboidi', 'Trapezio medio']
    : isMountainClimbers
    ? ['Flessori anca', 'Spalle', 'Core']
    : pattern === 'biceps_forearm' && resolvedMuscleGroup === 'Avambracci'
    ? ['Brachioradiale', 'Presa']
    : spec.secondaryMuscles;

  const cues = refineCuesForExercise(
    input.name,
    resolvedMuscleGroup,
    pattern,
    spec.cues
  );

  const patternLabel = isAdductor
    ? 'Adduzione anca'
    : isMountainClimbers
    ? 'Core dinamico & condizionamento'
    : spec.patternLabel;

  return {
    name: input.name,
    pattern,
    patternLabel,
    primaryMuscle,
    secondaryMuscles,
    equipment: resolvedEquipment,
    cues,
  };
}
