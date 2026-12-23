import type {
  EquipmentType,
  ExerciseCatalogItem,
  MuscleGroup,
} from '../types/training';
import { BASE_EXERCISES, normalizeExerciseCatalogName } from './training';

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
  | 'cardio_circuit'
  | 'plyo_power'
  | 'cardio_mobility';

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

const CARDIO_MOBILITY_REGEX =
  /\b(corsa|run|running|tapis|treadmill|cyclette|bike|bici|spin|vogatore|row\s*erg|ellittica|corda|jump\s*rope|cardio|hiit|camminata|walk|stretching|stretch|mobilit|mobility|foam\s*roll|riscaldamento|warm\s*up|defaticamento|cool\s*down|yoga|pilates)\b/i;

function formatMuscleLabel(muscle: MuscleGroup): string {
  return muscle === 'Core' ? 'Core / Addome' : muscle;
}

function classifyMovementPattern(
  name: string,
  muscleGroup?: MuscleGroup
): MovementPattern {
  const n = name.toLowerCase();

  // Explicit cardio/mobility check for custom Operator exercises (exclude farmer's walk / walking lunges)
  if (
    CARDIO_MOBILITY_REGEX.test(n) &&
    !/farmer|affond|lunge|carry|suitcase/.test(n)
  ) {
    return 'cardio_mobility';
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
  cardio_circuit: {
    patternLabel: 'Cardio & Circuit Training',
    defaultPrimary: 'Sistema Cardiorespiratorio',
    secondaryMuscles: ['Arti inferiori', 'Core'],
    cues: {
      setup: 'Postura eretta e dinamica, appoggio attivo sull’avampiede e addome leggermente contratto.',
      execution: 'Mantieni un ritmo fluido e costante coordinando braccia e gambe con respirazione regolare e ritmica.',
      avoid: 'Mantieni ginocchia in linea con le punte dei piedi ed evita appoggi pesanti sui talloni o apnee prolungate.',
    },
  },
  plyo_power: {
    patternLabel: 'Potenza & Pliometria',
    defaultPrimary: 'Potenza esplosiva',
    secondaryMuscles: ['Glutei', 'Quadricipiti', 'Polpacci'],
    cues: {
      setup: 'Carica rapidamente anche e ginocchia con busto compatto e braccia pronte allo slancio esplosivo.',
      execution: 'Riduci al minimo il tempo di contatto al suolo ed esprimi la massima velocità esecutiva ad ogni ripetizione.',
      avoid: 'Ammortizza ogni atterraggio su avampiede-mesopiede con ginocchia stabili (zero valgismo) e recupera bene tra le serie.',
    },
  },
  cardio_mobility: {
    patternLabel: 'Cardio & Mobilità',
    defaultPrimary: 'Cardio / Mobilità',
    secondaryMuscles: ['Sistema cardiorespiratorio', 'Articolazioni'],
    cues: {
      setup: 'Inizia con postura eretta, spalle rilassate e respirazione regolare.',
      execution: 'Mantieni un ritmo fluido e controllato rispettando la durata o l’intensità indicata.',
      avoid: 'Evita strappi bruschi a freddo o posture chiuse che limitano il respiro.',
    },
  },
};

interface ExactExerciseGuideSpec {
  pattern: MovementPattern;
  patternLabel: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  cues: ExerciseExecutionCues;
}

const EXACT_CARDIO_PLYO_GUIDES: Record<string, ExactExerciseGuideSpec> = {
  // =========================================================================
  // CIRCUIT TRAINING / HIIT — 19 CARDIO & STEP EXERCISES
  // =========================================================================
  'butt kicks (calciata dietro)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio a corpo libero',
    primaryMuscle: 'Femorali',
    secondaryMuscles: ['Polpacci', 'Sistema cardiorespiratorio'],
    cues: {
      setup: 'In piedi con piedi larghi quanto il bacino, tronco leggermente inclinato avanti e braccia piegate a 90° lungo i fianchi.',
      execution: 'Alterna calciate rapide portando i talloni verso i glutei su appoggi elastici d’avampiede; coordina le braccia in corsa con respirazione continua e regolare.',
      avoid: 'Mantieni le cosce quasi verticali senza sbilanciare il busto indietro ed evita di iperestendere la zona lombare o colpire il suolo con i talloni.',
    },
  },
  'grapevine (passo incrociato laterale)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio coordinativo laterale',
    primaryMuscle: 'Glutei',
    secondaryMuscles: ['Adduttori', 'Polpacci', 'Core'],
    cues: {
      setup: 'In piedi in posizione atletica con ginocchia morbide, addome attivo e braccia pronte a bilanciare lo spostamento laterale.',
      execution: 'Esegui passo laterale, incrocio del piede opposto dietro, nuovo passo laterale e chiusura con leggero tocco; mantieni cadenza fluida e respiro ritmico nei due sensi.',
      avoid: 'Evita di ruotare bruscamente le ginocchia rispetto ai piedi: mantieni il bacino stabile, il passo leggero sull’avampiede e lo sguardo frontale.',
    },
  },
  'high knees (skip alto sul posto)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio ad alta frequenza',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Flessori anca', 'Polpacci', 'Core'],
    cues: {
      setup: 'Stazione eretta, sguardo avanti, core compatto e gomiti flessi a 90° pronti a guidare la frequenza di passo.',
      execution: 'Solleva alternativamente le ginocchia fino all’altezza del bacino con appoggi reattivi sull’avampiede; sincronizza spinta delle braccia ed espirazione ritmica ogni 2 appoggi.',
      avoid: 'Non inclinarti all’indietro per alzare il ginocchio: mantieni il tronco alto, il piede in dorsiflessione (punta attiva) e il bacino stabile.',
    },
  },
  'jumping jacks': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio full body',
    primaryMuscle: 'Polpacci',
    secondaryMuscles: ['Spalle', 'Abduttori anca', 'Sistema cardiorespiratorio'],
    cues: {
      setup: 'In piedi con piedi uniti, ginocchia leggermente sbloccate, spalle rilassate e braccia lungo i fianchi.',
      execution: 'Divarica rapidamente le gambe con un piccolo balzo portando le braccia sopra la testa, poi richiudi in modo continuo mantenendo ritmo costante ed espirazione fluida in apertura.',
      avoid: 'Atterra sempre morbidamente sull’avampiede con ginocchia allineate alle punte (no valgismo) ed evita di alzare le spalle verso le orecchie.',
    },
  },
  'lateral shuffle (scivolamento laterale)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio agilità laterale',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Adduttori', 'Polpacci'],
    cues: {
      setup: 'Posizione atletica semi-accosciata (baricentro basso), piedi più larghi del bacino, petto aperto e peso sull’avampiede.',
      execution: 'Spostati lateralmente con passi rapidi e radenti senza incrociare mai i piedi; inverti direzione spingendo dal bordo interno del piede esterno con respiro regolare.',
      avoid: 'Non raddrizzarti ad ogni passo oscillando su e giù e non collassare con il ginocchio verso l’interno durante il cambio di direzione.',
    },
  },
  'mambo step': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio ritmico',
    primaryMuscle: 'Polpacci',
    secondaryMuscles: ['Quadricipiti', 'Core', 'Stabilità caviglia'],
    cues: {
      setup: 'Postura eretta e leggera, piedi paralleli alla larghezza del bacino, ginocchia morbide e braccia libere di oscillare.',
      execution: 'Avanza con un piede trasferendo il peso, richiama sul posto con l’altro, arretra e torna al centro a ritmo musicale fluido; respira in modo continuo alternando il lato guida.',
      avoid: 'Mantieni il busto verticale e stabile senza irrigidire la schiena; controlla il trasferimento di peso sull’avampiede senza torsioni del ginocchio.',
    },
  },
  'marching in place (marcia dinamica)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio a basso impatto',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Flessori anca', 'Polpacci', 'Core'],
    cues: {
      setup: 'In piedi con colonna allungata, spalle basse, addome attivo e braccia piegate a 90° lungo i fianchi.',
      execution: 'Solleva alternativamente le ginocchia a ritmo energico ma controllato accompagnando con una vigorosa oscillazione opposta delle braccia e respirazione nasale-orale costante.',
      avoid: 'Evita passi trascinati o oscillazioni laterali del bacino: rulla bene il piede in appoggio e mantieni il petto aperto.',
    },
  },
  'mountain climbers': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio & Core dinamico',
    primaryMuscle: 'Core / Addome',
    secondaryMuscles: ['Flessori anca', 'Spalle', 'Quadricipiti'],
    cues: {
      setup: 'Plank alto con mani direttamente sotto le spalle, dita ben aperte, scapole stabili e linea continua da testa a talloni.',
      execution: 'Richiama alternativamente le ginocchia verso il petto con cadenza regolare e controllata, espirando ritmicamente ad ogni spinta senza trattenere il fiato.',
      avoid: 'Non sollevare i glutei verso l’alto e non lasciare cedere la zona lombare: mantieni il bacino fermo e il peso sempre sopra le mani.',
    },
  },
  'seal jacks': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio apertura toracica',
    primaryMuscle: 'Spalle',
    secondaryMuscles: ['Petto', 'Dorso alto', 'Polpacci'],
    cues: {
      setup: 'In piedi con piedi uniti, braccia distese davanti al petto all’altezza delle spalle con palmi uniti e core attivo.',
      execution: 'Apri simultaneamente gambe e braccia sul piano orizzontale avvicinando le scapole, poi richiudi con ritmo sostenuto espirando in chiusura e inspirando in apertura.',
      avoid: 'Evita di iperestendere la zona lombare quando apri le braccia; mantieni le costole chiuse e atterra leggero sull’avampiede.',
    },
  },
  'shadow boxing (pugni alternati in guardia)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio pugilistico',
    primaryMuscle: 'Spalle',
    secondaryMuscles: ['Core', 'Tricipiti', 'Sistema cardiorespiratorio'],
    cues: {
      setup: 'Guardia sfalsata con piede anteriore leggermente avanti, ginocchia morbide, mento protetto e mani alte vicino agli zigomi.',
      execution: 'Porta jab e diretti alternati ruotando leggermente anche e spalle ad ogni colpo, richiamando subito la mano in guardia; abbina brevi espirazioni nitide ad ogni pugno.',
      avoid: 'Non iperestendere di scatto i gomiti a fine corsa e non restare rigido sulle gambe: mantieni il baricentro elastico e la guardia sempre alta.',
    },
  },
  'skater steps (passo del pattinatore)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio laterale fluido',
    primaryMuscle: 'Glutei',
    secondaryMuscles: ['Quadricipiti', 'Adduttori', 'Core'],
    cues: {
      setup: 'In appoggio su una gamba con ginocchio leggermente flesso, busto inclinato avanti a 20° e braccia in coordinazione opposta.',
      execution: 'Spingi lateralmente atterrando sul piede opposto mentre la gamba libera incrocia dietro senza appoggiare peso; tieni ritmo fluido e respirazione regolare ad ogni cambio.',
      avoid: 'Evita il collasso del ginocchio verso l’interno in atterraggio e non arrotondare la schiena: stabilizza anca e caviglia prima di ripartire.',
    },
  },
  'split jacks': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio sagittale',
    primaryMuscle: 'Polpacci',
    secondaryMuscles: ['Quadricipiti', 'Spalle', 'Sistema cardiorespiratorio'],
    cues: {
      setup: 'In piedi con postura eretta, piedi vicini, addome compatto e sguardo fisso davanti a te.',
      execution: 'Alterna sul piano sagittale un piede avanti e uno dietro mentre il braccio opposto sale teso oltre la testa; mantieni cadenza continua e respirazione ritmica.',
      avoid: 'Non estendere la bassa schiena quando il braccio sale in alto e mantieni i piedi su due binari paralleli (non sulla stessa linea) per stabilità.',
    },
  },
  'squat thrust (burpee senza piegamento)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio metabolico full body',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Core', 'Spalle', 'Glutei'],
    cues: {
      setup: 'In piedi con piedi alla larghezza delle spalle, core attivo e sguardo avanti.',
      execution: 'Scendi in accosciata appoggiando le mani a terra, slancia i piedi indietro in plank alto compatto, richiama subito i piedi alle mani e risali in piedi con ritmo fluido ed espirazione in risalita.',
      avoid: 'Non lasciare cedere il bacino verso il pavimento nella fase di plank e appoggia tutta la pianta dei piedi quando richiami le gambe prima di rialzarti.',
    },
  },
  'star jumps': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio ad alta intensità',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Spalle', 'Polpacci'],
    cues: {
      setup: 'Partenza in mezzo squat raccolto con piedi vicini, busto leggermente inclinato avanti e mani davanti alle tibie.',
      execution: 'Estendi energicamente anche, ginocchia e caviglie aprendo braccia e gambe a stella in volo, poi richiudi tornando in accosciata elastica; espira allo stacco e inspira in carico.',
      avoid: 'Assorbi ogni atterraggio scendendo subito con anche e ginocchia allineate alle punte: mai atterrare a gambe rigide o sui talloni.',
    },
  },
  'step knee lift (salita su step con ginocchio alto)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio Step',
    primaryMuscle: 'Glutei',
    secondaryMuscles: ['Quadricipiti', 'Flessori anca', 'Core'],
    cues: {
      setup: 'In piedi di fronte allo step a circa un passo di distanza, postura eretta, addome attivo e sguardo frontale.',
      execution: 'Appoggia l’intera pianta del piede guida al centro dello step, sali spingendo dal tallone sollevando il ginocchio opposto a 90° ed espirando, poi scendi controllato e alterna lato.',
      avoid: 'Non lasciare il tallone fuori dal bordo dello step e non slanciarti indietro col busto per sollevare il ginocchio; controlla l’allineamento del ginocchio d’appoggio.',
    },
  },
  'step over (scavalcamento laterale dello step)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio Step laterale',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Polpacci', 'Stabilità caviglia'],
    cues: {
      setup: 'Posizionati lateralmente accanto allo step con ginocchia morbide, tronco compatto e braccia pronte a bilanciare.',
      execution: 'Sali lateralmente sullo step con il piede vicino, trasferisci il peso portando l’altro piede oltre lo step sul lato opposto e ripeti con cadenza fluida e respirazione regolare.',
      avoid: 'Appoggia sempre l’intero piede al centro della pedana evitando i bordi esterni; mantieni le ginocchia stabili senza rotazioni brusche.',
    },
  },
  'step tap (tocco alternato sullo step)': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio Step rapido',
    primaryMuscle: 'Polpacci',
    secondaryMuscles: ['Quadricipiti', 'Flessori anca', 'Sistema cardiorespiratorio'],
    cues: {
      setup: 'In piedi davanti allo step, ginocchia morbide, peso sull’avampiede e braccia piegate a 90° come nella corsa.',
      execution: 'Tocca rapidamente e alternativamente il bordo superiore dello step con l’avampiede senza trasferirvi il peso corporeo; mantieni ritmo leggero e respirazione continua.',
      avoid: 'Non caricare tutto il peso sullo step e non irrigidire le spalle: tieni il busto verticale, il core attivo e gli appoggi silenziosi.',
    },
  },
  'step touch': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio laterale base',
    primaryMuscle: 'Polpacci',
    secondaryMuscles: ['Glutei', 'Quadricipiti', 'Sistema cardiorespiratorio'],
    cues: {
      setup: 'Stazione eretta con ginocchia leggermente flesse, spalle rilassate e addome tenuto.',
      execution: 'Fai un passo laterale fluido, richiama l’altro piede toccando leggermente con l’avampiede senza bloccare il ritmo e riparti sul lato opposto coordinando le braccia e il respiro.',
      avoid: 'Evita appoggi pesanti sui talloni e mantieni le punte dei piedi orientate in avanti senza inclinare lateralmente il tronco.',
    },
  },
  'v-step': {
    pattern: 'cardio_circuit',
    patternLabel: 'Cardio Step coordinativo',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Polpacci', 'Core'],
    cues: {
      setup: 'In piedi di fronte allo step (o a corpo libero) con piedi paralleli vicini, busto alto e core attivo.',
      execution: 'Sali disegnando una V ampia (piede destro largo avanti, sinistro largo avanti) e scendi richiudendo i piedi al punto di partenza; mantieni cadenza costante alternando il piede guida.',
      avoid: 'Appoggia interamente la pianta sullo step con ginocchia in linea con le punte ed evita di piegare eccessivamente la schiena in avanti.',
    },
  },

  // =========================================================================
  // POTENZA / PLIOMETRIA — 18 PLYOMETRIC EXERCISES
  // =========================================================================
  'alternate leg bounding (balzi alternati in avanzamento)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria orizzontale reattiva',
    primaryMuscle: 'Glutei',
    secondaryMuscles: ['Femorali', 'Polpacci', 'Quadricipiti'],
    cues: {
      setup: 'Avvia da una breve rincorsa controllata o partenza sbilanciata avanti, busto leggermente inclinato e braccia attive in opposizione.',
      execution: 'Spingi orizzontalmente e verso l’alto ad ogni appoggio cercando massima velocità esecutiva, tripla estensione completa e tempo di contatto al suolo minimo (< 0,20s).',
      avoid: 'Atterra attivamente sotto il baricentro su mesopiede-avampiede (mai sul tallone in frenata) mantenendo bacino livellato e ginocchio in asse.',
    },
  },
  'box jump': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria verticale su rialzo',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Polpacci', 'Core'],
    cues: {
      setup: 'Davanti al box stabile con piedi larghi quanto le spalle; esegui un rapido caricamento eccentrico di anche e ginocchia portando le braccia indietro.',
      execution: 'Inverti istantaneamente la spinta verso l’alto con massimo slancio delle braccia e velocità esecutiva massimale fino a staccare entrambi i piedi insieme.',
      avoid: 'Atterra morbido e silenzioso al centro del box in quarto di squat con ginocchia stabili (zero valgismo); scendi sempre un piede alla volta e mai saltando giù.',
    },
  },
  'broad jump (salto in lungo da fermo)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria orizzontale bipodalica',
    primaryMuscle: 'Glutei',
    secondaryMuscles: ['Quadricipiti', 'Femorali', 'Polpacci'],
    cues: {
      setup: 'Piedi larghi quanto le spalle; carica rapidamente portando il bacino indietro, busto inclinato avanti e braccia tese dietro il tronco.',
      execution: 'Proietta braccia e anche in avanti-alto con massima esplosività cercando la completa tripla estensione; resetta brevemente tra le ripetizioni per preservare la qualità.',
      avoid: 'Ammortizza l’atterraggio su tutta la pianta del piede flettendo subito anche e ginocchia in linea con le punte, bloccando la posizione 1 secondo senza sbilanciarti indietro.',
    },
  },
  'clap push-up (piegamenti pliometrici)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria arti superiori',
    primaryMuscle: 'Petto',
    secondaryMuscles: ['Tricipiti', 'Deltoide anteriore', 'Core'],
    cues: {
      setup: 'Plank alto compatto con mani leggermente più larghe delle spalle, glutei e addome rigidi; scendi in fase eccentrica rapida ma controllata con gomiti a 45°.',
      execution: 'Inverti subito la discesa spingendo il suolo alla massima velocità per staccare le mani, eseguire un rapido battito e tornare in presa pronta con tempo di contatto breve.',
      avoid: 'Ammortizza l’impatto riappoggiando le mani a gomiti leggermente flessi per assorbire l’energia elastica; non lasciar cedere la zona lombare né bloccare i gomiti.',
    },
  },
  'countermovement jump – cmj (salto verticale con contromovimento)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria verticale (SSC)',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Polpacci', 'Core'],
    cues: {
      setup: 'Stazione eretta, piedi alla larghezza del bacino; esegui un contromovimento eccentrico rapido fino a mezzo squat sfruttando il ciclo allungamento-accorciamento.',
      execution: 'Senza alcuna pausa nel punto basso, esplodi verticalmente alla massima velocità con estensione completa di anche, ginocchia e caviglie verso la massima altezza.',
      avoid: 'Atterra sull’avampiede scaricando progressivamente verso il mesopiede con ginocchia allineate e morbide; evita di flettere troppo il busto in avanti durante il carico.',
    },
  },
  'depth jump (salto in basso con rimbalzo rapido)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria reattiva avanzata',
    primaryMuscle: 'Polpacci',
    secondaryMuscles: ['Quadricipiti', 'Glutei', 'Stabilità caviglia'],
    cues: {
      setup: 'In piedi sul bordo di un box moderato (30–45 cm); fai un passo neutro nel vuoto senza saltare verso l’alto né accosciarti prima di scendere.',
      execution: 'Al contatto con il suolo esegui un rimbalzo verticale immediato ricercando un tempo di contatto al suolo ridottissimo (< 0,20s) e massima spinta esplosiva verso l’alto.',
      avoid: 'Non cedere in squat profondo all’impatto e non sbattere i talloni: mantieni caviglie e core pre-attivati e ammortizza bene l’atterraggio finale dopo il rimbalzo.',
    },
  },
  'drop jump (atterraggio controllato da rialzo)': {
    pattern: 'plyo_power',
    patternLabel: 'Assorbimento eccentrico & Landing',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Core', 'Stabilità ginocchio'],
    cues: {
      setup: 'In piedi sul rialzo con postura alta e braccia pronte; stacca un piede facendo un passo orizzontale nel vuoto per cadere verticalmente in modo controllato.',
      execution: 'Frena istantaneamente la caduta bloccando la posizione di mezzo squat atletico con massima rigidità controllata del core e stabilità immediata.',
      avoid: 'Ammortizza progressivamente da avampiede a mesopiede senza rumore secco, tenendo ginocchia perfettamente allineate alle punte (zero valgismo) e schiena neutra.',
    },
  },
  'half squat jump (half squat esplosivo)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria verticale',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Polpacci'],
    cues: {
      setup: 'Piedi larghi quanto le spalle, busto alto e core attivo; scendi rapidamente in mezzo squat (cosce circa a 45°) caricando la catena estensoria.',
      execution: 'Inverti prontamente la spinta verso l’alto con massima accelerazione concentrica ed estensione completa delle caviglie ad ogni ripetizione.',
      avoid: 'Assorbi ogni atterraggio flettendo simultaneamente caviglie, ginocchia e anche senza sbandamenti interni delle ginocchia né rimbalzi scomposti.',
    },
  },
  'hurdle hop (balzi continui oltre ostacolo)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria reattiva elastica',
    primaryMuscle: 'Polpacci',
    secondaryMuscles: ['Quadricipiti', 'Glutei', 'Core'],
    cues: {
      setup: 'In piedi davanti a una fila di ostacoli bassi, piede attivo in dorsiflessione, busto compatto e braccia pronte a guidare il ritmo.',
      execution: 'Supera gli ostacoli in sequenza continua richiamando le ginocchia verso il petto e riducendo al minimo il tempo di contatto al suolo con caviglie reattive.',
      avoid: 'Non fare doppi rimbalzi tra un ostacolo e l’altro e non cedere sulle ginocchia all’impatto; mantieni i piedi uniti-paralleli e atterra silenzioso.',
    },
  },
  'lateral box jump (salto laterale su box)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria laterale su rialzo',
    primaryMuscle: 'Glutei',
    secondaryMuscles: ['Quadricipiti', 'Adduttori', 'Polpacci'],
    cues: {
      setup: 'Posizionati di fianco al box con piedi larghi quanto il bacino; esegui un rapido caricamento eccentrico di anche e ginocchia tenendo lo sguardo sul piano d’appoggio.',
      execution: 'Spingi esplosivamente verso l’alto e lateralmente staccando entrambi i piedi contemporaneamente con massima velocità esecutiva.',
      avoid: 'Atterra centrato e morbido sul box in quarto di squat con ginocchia allineate alle punte; scendi sempre controllato un piede per volta prima del salto successivo.',
    },
  },
  'lateral skater bound (balzo laterale esplosivo monopodalico)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria laterale monopodalica',
    primaryMuscle: 'Glutei',
    secondaryMuscles: ['Quadricipiti', 'Adduttori', 'Stabilità caviglia'],
    cues: {
      setup: 'Caricamento monopodalico sull’anca esterna con ginocchio flesso, tronco leggermente inclinato avanti e braccio opposto pronto allo slancio.',
      execution: 'Esplodi lateralmente coprendo la massima distanza con spinta potente di gluteo e caviglia; mantieni rapidità di transizione o breve stabilizzazione in base al protocollo.',
      avoid: 'Controlla rigorosamente l’atterraggio monopodalico assorbendo con anca e ginocchio in asse (zero valgismo né rotazione del busto) su appoggio saldo.',
    },
  },
  'medicine ball chest pass (lancio esplosivo al petto con palla medica)': {
    pattern: 'plyo_power',
    patternLabel: 'Balistica arti superiori',
    primaryMuscle: 'Petto',
    secondaryMuscles: ['Tricipiti', 'Deltoide anteriore', 'Core'],
    cues: {
      setup: 'Di fronte a un muro solido in posizione atletica sfalsata, palla medica aderente al petto con gomiti leggermente bassi e core compatto.',
      execution: 'Spingi la palla con massima velocità esplosiva estendendo completamente braccia e polsi e trasferendo spinta dalle gambe; riassorbi il rimbalzo con transizione rapida.',
      avoid: 'Non inarcare la schiena al momento del rilascio e non tenere i gomiti spalancati a 90°; ammortizza la ricezione riportando la palla fluida al petto.',
    },
  },
  'medicine ball overhead slam (lancio esplosivo a terra con palla medica)': {
    pattern: 'plyo_power',
    patternLabel: 'Balistica full body',
    primaryMuscle: 'Core / Addome',
    secondaryMuscles: ['Dorso', 'Spalle', 'Glutei'],
    cues: {
      setup: 'Piedi larghi quanto le spalle, porta la palla medica sopra la testa andando in estensione alta sulle punte con addome pronto a chiudersi.',
      execution: 'Scaglia la palla verso il pavimento con massima velocità esecutiva chiudendo vigorosamente addome, dorsali e anche in un unico gesto esplosivo.',
      avoid: 'Evita di iperestendere la zona lombare nel caricamento sopra la testa e fletti le anche (non arrotondare la schiena) quando raccogli la palla a terra.',
    },
  },
  'pogo jumps (rimbalzi reattivi sulle caviglie)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria reattiva caviglia',
    primaryMuscle: 'Polpacci',
    secondaryMuscles: ['Tendine d’Achille', 'Stabilità piede', 'Core'],
    cues: {
      setup: 'Postura verticale rigida, piedi paralleli sotto le anche, ginocchia quasi estese ma non bloccate e punte dei piedi attive verso la tibia (dorsiflessione).',
      execution: 'Esegui rimbalzi verticali continui spingendo solo da caviglie e avampiedi con tempo di contatto al suolo brevissimo e massima reattività elastica.',
      avoid: 'Non piegare eccessivamente le ginocchia e non toccare terra con i talloni: mantieni il tronco compatto e gli appoggi brevi e silenziosi.',
    },
  },
  'single-leg hop (balzo monopodalico in avanzamento)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria monopodalica avanzata',
    primaryMuscle: 'Polpacci',
    secondaryMuscles: ['Quadricipiti', 'Glutei', 'Stabilità ginocchio'],
    cues: {
      setup: 'Equilibrio su una sola gamba con anca e ginocchio in rapido caricamento elastico, gamba libera flessa e braccia pronte allo slancio coordinato.',
      execution: 'Spingi in avanti e verso l’alto con massima esplosività mantenendo il tempo di contatto al suolo ridotto nei balzi continui o bloccando 1s se eseguito in serie singole.',
      avoid: 'Previeni rigorosamente il valgismo del ginocchio e il cedimento laterale del bacino in atterraggio; assorbi su avampiede-mesopiede con colonna neutra.',
    },
  },
  'split squat jump (affondi saltati alternati)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria asimmetrica alternata',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Polpacci', 'Core'],
    cues: {
      setup: 'Posizione di affondo sagittale su due binari paralleli, ginocchia a circa 90°, busto eretto e braccia pronte allo slancio verticale.',
      execution: 'Spingi esplosivamente verso l’alto alla massima velocità scambiando la posizione delle gambe in volo con rapida estensione di anca e caviglia.',
      avoid: 'Atterra morbido con entrambi i piedi sincronizzati assorbendo subito nell’affondo successivo: evita di sbattere il ginocchio posteriore a terra o sbilanciarti lateralmente.',
    },
  },
  'squat jump – sj (salto da mezzo squat statico)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria concentrica pura',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Glutei', 'Polpacci'],
    cues: {
      setup: 'Scendi in mezzo squat (cosce a ~45°–60°) con mani ai fianchi o stabili e mantieni una pausa isometrica netta di 2 secondi per azzerare il pre-stiramento elastico.',
      execution: 'Senza alcun contromovimento verso il basso, esplodi verticalmente alla massima velocità concentrica fino a estensione completa di anche, ginocchia e caviglie.',
      avoid: 'Non eseguire un piccolo affondo prima di staccare (snaturerebbe lo Squat Jump); ammortizza l’atterraggio morbido su avampiede-mesopiede con ginocchia stabili.',
    },
  },
  'tuck jump (salto con raccolta ginocchia al petto)': {
    pattern: 'plyo_power',
    patternLabel: 'Pliometria verticale ad alto impatto',
    primaryMuscle: 'Quadricipiti',
    secondaryMuscles: ['Flessori anca', 'Polpacci', 'Core'],
    cues: {
      setup: 'Piedi larghi quanto le spalle, busto alto; esegui un rapido caricamento eccentrico in quarto di squat con braccia indietro.',
      execution: 'Esplodi verticalmente alla massima velocità raccogliendo rapidamente entrambe le ginocchia verso il petto all’apice del volo, poi ridistendi subito le gambe per l’atterraggio.',
      avoid: 'Non piegare il busto in avanti verso le ginocchia: porta le ginocchia al petto mantenendo schiena dritta e ammortizza sempre in modo elastico e silenzioso.',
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

  if (pattern === 'cardio_mobility' && /stretch|mobilit|foam/.test(n)) {
    return {
      setup: 'Posizionati in modo confortevole e stabile senza forzare l’articolazione.',
      execution: 'Raggiungi una tensione dolce e controllata accompagnando il rilascio con espirazioni lente.',
      avoid: 'Non eseguire molleggi bruschi e fermati sempre prima della soglia del dolore acuto.',
    };
  }

  return base;
}

export function resolveExerciseGuide(input: {
  name: string;
  muscleGroup?: MuscleGroup;
  equipment?: EquipmentType;
  customExercises?: ExerciseCatalogItem[];
}): ResolvedExerciseGuide {
  const key = normalizeExerciseCatalogName(input.name);
  const lowerName = key;

  // Automatic lookup across custom + built-in catalog items to enrich legacy routines/sessions
  const catalogMatch =
    input.customExercises?.find((ex) => normalizeExerciseCatalogName(ex.name) === key) ??
    BASE_EXERCISES.find((ex) => normalizeExerciseCatalogName(ex.name) === key);

  const resolvedMuscleGroup = input.muscleGroup ?? catalogMatch?.muscleGroup;
  const resolvedEquipment = input.equipment ?? catalogMatch?.equipment ?? null;

  // 1. Exact specialized guide lookup for all 19 Cardio (circuit) & 18 Plyometric (potenza) exercises
  let exactSpec = EXACT_CARDIO_PLYO_GUIDES[key];
  if (!exactSpec) {
    const baseKey = key.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    const matchedKey = Object.keys(EXACT_CARDIO_PLYO_GUIDES).find((k) => {
      const kBase = k.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
      return kBase === baseKey;
    });
    if (matchedKey) {
      exactSpec = EXACT_CARDIO_PLYO_GUIDES[matchedKey];
    }
  }
  if (exactSpec) {
    return {
      name: input.name,
      pattern: exactSpec.pattern,
      patternLabel: exactSpec.patternLabel,
      primaryMuscle: exactSpec.primaryMuscle,
      secondaryMuscles: exactSpec.secondaryMuscles,
      equipment: resolvedEquipment,
      cues: exactSpec.cues,
    };
  }

  const pattern = classifyMovementPattern(input.name, resolvedMuscleGroup);
  const spec = PATTERN_DEFAULTS[pattern];

  const isAdductor = /adductor|adduttor/.test(lowerName);
  const isMountainClimbers = /mountain\s+climber/.test(lowerName);
  const isInclineRearDelt = /posteriori.*panca\s+inclinat/.test(lowerName);

  const primaryMuscle = isAdductor
    ? 'Adduttori'
    : pattern === 'cardio_mobility'
    ? spec.defaultPrimary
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
