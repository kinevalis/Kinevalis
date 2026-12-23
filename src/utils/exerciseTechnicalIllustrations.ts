import { normalizeExerciseCatalogName } from './training';

type Point = [number, number];

interface BiomechPose {
  head: Point;
  neck: Point;
  hip: Point;
  /** Back limbs (drawn behind torso in medium slate for depth clarity) */
  bElbow: Point;
  bHand: Point;
  bKnee: Point;
  bFoot: Point;
  /** Front limbs (drawn in deep charcoal) */
  fElbow: Point;
  fHand: Point;
  fKnee: Point;
  fFoot: Point;
  /** Optional apparatus elements */
  step?: { x: number; y: number; w: number; h: number };
  box?: { x: number; y: number; w: number; h: number };
  hurdle?: { x: number; y: number; h: number };
  medBall?: { cx: number; cy: number; r: number };
  floorX?: number;
  /** Optional motion arrows (SVG path d strings) */
  arrows?: string[];
  /** Optional subtle dashed floor footprint / jump arc */
  dashedArcs?: string[];
}

interface TechnicalVisualSpec {
  accent: '#10B981' | '#A855F7';
  start: BiomechPose;
  end: BiomechPose;
}

function encodeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderPoseSvg(
  pose: BiomechPose,
  accent: '#10B981' | '#A855F7',
  phaseIndex: '01' | '02'
): string {
  const groundY = 204;

  const apparatusParts: string[] = [];

  if (pose.step) {
    const { x, y, w, h } = pose.step;
    apparatusParts.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#27272A" />`,
      `<rect x="${x + 3}" y="${y + 2}" width="${w - 6}" height="4" rx="2" fill="#52525B" />`
    );
  }

  if (pose.box) {
    const { x, y, w, h } = pose.box;
    apparatusParts.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#18181B" stroke="#3F3F46" stroke-width="1.5" />`,
      `<line x1="${x + 6}" y1="${y + 7}" x2="${x + w - 6}" y2="${y + 7}" stroke="#52525B" stroke-width="2" stroke-linecap="round" />`
    );
  }

  if (pose.hurdle) {
    const { x, y, h } = pose.hurdle;
    apparatusParts.push(
      `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + h}" stroke="#3F3F46" stroke-width="3.5" stroke-linecap="round" />`,
      `<line x1="${x - 10}" y1="${y}" x2="${x + 10}" y2="${y}" stroke="${accent}" stroke-width="4" stroke-linecap="round" />`,
      `<line x1="${x - 8}" y1="${y + h}" x2="${x + 8}" y2="${y + h}" stroke="#3F3F46" stroke-width="3" stroke-linecap="round" />`
    );
  }

  const dashedParts = (pose.dashedArcs ?? []).map(
    (d) =>
      `<path d="${d}" fill="none" stroke="${accent}" stroke-width="1.75" stroke-dasharray="4 4" stroke-linecap="round" opacity="0.65" />`
  );

  const arrowParts = (pose.arrows ?? []).map(
    (d) =>
      `<path d="${d}" fill="none" stroke="${accent}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#kv-arr-${phaseIndex})" />`
  );

  const medBallPart = pose.medBall
    ? `<circle cx="${pose.medBall.cx}" cy="${pose.medBall.cy}" r="${pose.medBall.r}" fill="${accent}" stroke="#111113" stroke-width="1.5" />`
    : '';

  const [hx, hy] = pose.head;
  const [nx, ny] = pose.neck;
  const [px, py] = pose.hip;
  const [bex, bey] = pose.bElbow;
  const [bhx, bhy] = pose.bHand;
  const [bkx, bky] = pose.bKnee;
  const [bfx, bfy] = pose.bFoot;
  const [fex, fey] = pose.fElbow;
  const [fhx, fhy] = pose.fHand;
  const [fkx, fky] = pose.fKnee;
  const [ffx, ffy] = pose.fFoot;

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">`,
    `<defs>`,
    `<marker id="kv-arr-${phaseIndex}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">`,
    `<path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${accent}" />`,
    `</marker>`,
    `</defs>`,
    // Studio background & subtle clinical grid
    `<rect width="240" height="240" fill="#F5F5F7" />`,
    `<line x1="20" y1="60" x2="220" y2="60" stroke="#E5E5EA" stroke-width="1" />`,
    `<line x1="20" y1="120" x2="220" y2="120" stroke="#E5E5EA" stroke-width="1" />`,
    `<line x1="20" y1="180" x2="220" y2="180" stroke="#E5E5EA" stroke-width="1" />`,
    // Ground plane
    `<line x1="18" y1="${groundY}" x2="222" y2="${groundY}" stroke="#A1A1AA" stroke-width="2" stroke-linecap="round" />`,
    // Phase corner index
    `<text x="16" y="26" font-family="ui-sans-serif,system-ui,-apple-system,sans-serif" font-size="11" font-weight="700" fill="${accent}" opacity="0.85">${phaseIndex}</text>`,
    // Apparatus & arcs
    ...apparatusParts,
    ...dashedParts,
    // Back limbs (slate for depth separation)
    `<g fill="none" stroke="#71717A" stroke-linecap="round" stroke-linejoin="round">`,
    `<polyline points="${px},${py} ${bkx},${bky} ${bfx},${bfy}" stroke-width="9" />`,
    `<polyline points="${nx},${ny} ${bex},${bey} ${bhx},${bhy}" stroke-width="7.5" />`,
    `</g>`,
    // Torso
    `<line x1="${nx}" y1="${ny}" x2="${px}" y2="${py}" stroke="#18181B" stroke-width="13" stroke-linecap="round" />`,
    // Front limbs (deep charcoal)
    `<g fill="none" stroke="#18181B" stroke-linecap="round" stroke-linejoin="round">`,
    `<polyline points="${px},${py} ${fkx},${fky} ${ffx},${ffy}" stroke-width="9.5" />`,
    `<polyline points="${nx},${ny} ${fex},${fey} ${fhx},${fhy}" stroke-width="8" />`,
    `</g>`,
    // Joint accents for clear biomechanics readability
    `<circle cx="${px}" cy="${py}" r="3.5" fill="#F5F5F7" />`,
    `<circle cx="${fkx}" cy="${fky}" r="3" fill="${accent}" />`,
    `<circle cx="${nx}" cy="${ny}" r="3" fill="#F5F5F7" />`,
    // Head
    `<circle cx="${hx}" cy="${hy}" r="12.5" fill="#18181B" />`,
    // Medicine ball if present
    medBallPart,
    // Kinematic motion arrows
    ...arrowParts,
    `</svg>`,
  ].join('');

  return encodeSvgDataUri(svg);
}

const CARDIO = '#10B981' as const;
const PLYO = '#A855F7' as const;

const TECHNICAL_SPECS: Record<string, TechnicalVisualSpec> = {
  // =========================================================================
  // CIRCUIT TRAINING / HIIT — 19 CARDIO & STEP EXERCISES
  // =========================================================================
  'butt kicks (calciata dietro)': {
    accent: CARDIO,
    start: {
      head: [116, 56], neck: [115, 76], hip: [112, 128],
      bElbow: [96, 100], bHand: [112, 110], bKnee: [118, 164], bFoot: [116, 198],
      fElbow: [132, 98], fHand: [148, 86], fKnee: [110, 164], fFoot: [96, 196],
      arrows: ['M 92 186 Q 74 162 94 140'],
    },
    end: {
      head: [118, 54], neck: [117, 74], hip: [114, 126],
      bElbow: [134, 96], bHand: [148, 82], bKnee: [116, 164], bFoot: [116, 198],
      fElbow: [98, 98], fHand: [84, 108], fKnee: [112, 164], fFoot: [94, 134],
      arrows: ['M 88 156 Q 82 138 96 130'],
    },
  },

  'grapevine (passo incrociato laterale)': {
    accent: CARDIO,
    start: {
      head: [98, 56], neck: [98, 76], hip: [98, 128],
      bElbow: [78, 98], bHand: [68, 114], bKnee: [86, 164], bFoot: [78, 198],
      fElbow: [118, 98], fHand: [128, 114], fKnee: [112, 164], fFoot: [122, 198],
      arrows: ['M 134 126 L 178 126'],
    },
    end: {
      head: [146, 58], neck: [146, 78], hip: [146, 130],
      bElbow: [124, 100], bHand: [114, 114], bKnee: [152, 164], bFoot: [164, 198],
      fElbow: [168, 100], fHand: [178, 114], fKnee: [136, 164], fFoot: [126, 198],
      dashedArcs: ['M 122 198 Q 144 182 164 198'],
      arrows: ['M 164 126 L 198 126'],
    },
  },

  'high knees (skip alto sul posto)': {
    accent: CARDIO,
    start: {
      head: [116, 56], neck: [115, 76], hip: [114, 128],
      bElbow: [98, 100], bHand: [110, 112], bKnee: [112, 164], bFoot: [112, 198],
      fElbow: [132, 98], fHand: [146, 86], fKnee: [122, 160], fFoot: [118, 194],
      arrows: ['M 138 164 L 138 118'],
    },
    end: {
      head: [116, 52], neck: [115, 72], hip: [114, 124],
      bElbow: [132, 96], bHand: [148, 82], bKnee: [112, 162], bFoot: [112, 198],
      fElbow: [96, 98], fHand: [84, 108], fKnee: [150, 120], fFoot: [148, 158],
      arrows: ['M 156 146 L 156 112'],
    },
  },

  'jumping jacks': {
    accent: CARDIO,
    start: {
      head: [120, 56], neck: [120, 76], hip: [120, 128],
      bElbow: [108, 104], bHand: [106, 130], bKnee: [114, 164], bFoot: [114, 198],
      fElbow: [132, 104], fHand: [134, 130], fKnee: [126, 164], fFoot: [126, 198],
      arrows: ['M 92 104 Q 72 78 86 52', 'M 148 104 Q 168 78 154 52'],
    },
    end: {
      head: [120, 50], neck: [120, 70], hip: [120, 122],
      bElbow: [94, 58], bHand: [106, 36], bKnee: [96, 160], bFoot: [80, 198],
      fElbow: [146, 58], fHand: [134, 36], fKnee: [144, 160], fFoot: [160, 198],
      arrows: ['M 94 188 L 72 188', 'M 146 188 L 168 188'],
    },
  },

  'lateral shuffle (scivolamento laterale)': {
    accent: CARDIO,
    start: {
      head: [88, 76], neck: [90, 94], hip: [86, 140],
      bElbow: [74, 114], bHand: [88, 124], bKnee: [70, 168], bFoot: [62, 198],
      fElbow: [106, 114], fHand: [118, 124], fKnee: [104, 168], fFoot: [112, 198],
      arrows: ['M 122 134 L 178 134'],
    },
    end: {
      head: [152, 76], neck: [150, 94], hip: [154, 140],
      bElbow: [134, 114], bHand: [124, 124], bKnee: [136, 168], bFoot: [128, 198],
      fElbow: [168, 114], fHand: [180, 124], fKnee: [172, 168], fFoot: [182, 198],
      arrows: ['M 118 134 L 66 134'],
    },
  },

  'mambo step': {
    accent: CARDIO,
    start: {
      head: [114, 56], neck: [114, 76], hip: [114, 128],
      bElbow: [98, 100], bHand: [110, 114], bKnee: [108, 164], bFoot: [104, 198],
      fElbow: [130, 98], fHand: [144, 106], fKnee: [142, 162], fFoot: [160, 196],
      arrows: ['M 148 186 L 176 186'],
    },
    end: {
      head: [124, 56], neck: [124, 76], hip: [124, 128],
      bElbow: [140, 100], bHand: [150, 112], bKnee: [128, 164], bFoot: [132, 198],
      fElbow: [106, 98], fHand: [94, 108], fKnee: [96, 162], fFoot: [78, 196],
      arrows: ['M 92 186 L 64 186'],
    },
  },

  'marching in place (marcia dinamica)': {
    accent: CARDIO,
    start: {
      head: [118, 54], neck: [118, 74], hip: [118, 126],
      bElbow: [102, 98], bHand: [114, 112], bKnee: [118, 164], bFoot: [118, 198],
      fElbow: [134, 98], fHand: [146, 90], fKnee: [132, 152], fFoot: [130, 186],
      arrows: ['M 148 164 L 148 130'],
    },
    end: {
      head: [118, 54], neck: [118, 74], hip: [118, 126],
      bElbow: [134, 98], bHand: [146, 86], bKnee: [118, 164], bFoot: [118, 198],
      fElbow: [100, 98], fHand: [88, 112], fKnee: [146, 134], fFoot: [144, 170],
      arrows: ['M 156 154 L 156 124'],
    },
  },

  'mountain climbers': {
    accent: CARDIO,
    start: {
      head: [176, 122], neck: [160, 132], hip: [108, 146],
      bElbow: [158, 166], bHand: [160, 198], bKnee: [76, 172], bFoot: [46, 198],
      fElbow: [166, 166], fHand: [168, 198], fKnee: [86, 174], fFoot: [56, 198],
      arrows: ['M 94 166 L 134 156'],
    },
    end: {
      head: [176, 122], neck: [160, 132], hip: [110, 146],
      bElbow: [158, 166], bHand: [160, 198], bKnee: [76, 172], bFoot: [46, 198],
      fElbow: [166, 166], fHand: [168, 198], fKnee: [142, 164], fFoot: [118, 192],
      arrows: ['M 134 150 L 154 150'],
    },
  },

  'seal jacks': {
    accent: CARDIO,
    start: {
      head: [120, 56], neck: [120, 76], hip: [120, 128],
      bElbow: [120, 92], bHand: [120, 92], bKnee: [114, 164], bFoot: [114, 198],
      fElbow: [120, 94], fHand: [120, 94], fKnee: [126, 164], fFoot: [126, 198],
      arrows: ['M 104 92 L 62 92', 'M 136 92 L 178 92'],
    },
    end: {
      head: [120, 52], neck: [120, 72], hip: [120, 124],
      bElbow: [88, 80], bHand: [58, 82], bKnee: [96, 162], bFoot: [80, 198],
      fElbow: [152, 80], fHand: [182, 82], fKnee: [144, 162], fFoot: [160, 198],
      arrows: ['M 68 96 L 104 96', 'M 172 96 L 136 96'],
    },
  },

  'shadow boxing (pugni alternati in guardia)': {
    accent: CARDIO,
    start: {
      head: [108, 60], neck: [108, 80], hip: [104, 132],
      bElbow: [124, 102], bHand: [134, 84], bKnee: [86, 166], bFoot: [78, 198],
      fElbow: [116, 106], fHand: [128, 88], fKnee: [122, 166], fFoot: [132, 198],
      arrows: ['M 140 84 L 188 84'],
    },
    end: {
      head: [114, 60], neck: [114, 80], hip: [108, 132],
      bElbow: [102, 104], bHand: [118, 86], bKnee: [88, 166], bFoot: [80, 198],
      fElbow: [150, 82], fHand: [186, 82], fKnee: [126, 166], fFoot: [136, 198],
      arrows: ['M 152 68 L 194 68'],
    },
  },

  'skater steps (passo del pattinatore)': {
    accent: CARDIO,
    start: {
      head: [86, 74], neck: [90, 92], hip: [86, 138],
      bElbow: [68, 114], bHand: [54, 126], bKnee: [102, 166], bFoot: [116, 190],
      fElbow: [110, 110], fHand: [128, 118], fKnee: [82, 168], fFoot: [80, 198],
      arrows: ['M 116 116 Q 146 98 170 116'],
    },
    end: {
      head: [154, 74], neck: [150, 92], hip: [154, 138],
      bElbow: [172, 114], bHand: [186, 126], bKnee: [138, 166], bFoot: [124, 190],
      fElbow: [130, 110], fHand: [112, 118], fKnee: [158, 168], fFoot: [160, 198],
      arrows: ['M 124 116 Q 94 98 70 116'],
    },
  },

  'split jacks': {
    accent: CARDIO,
    start: {
      head: [120, 56], neck: [120, 76], hip: [120, 128],
      bElbow: [110, 102], bHand: [108, 126], bKnee: [116, 164], bFoot: [116, 198],
      fElbow: [130, 102], fHand: [132, 126], fKnee: [124, 164], fFoot: [124, 198],
      arrows: ['M 140 84 L 166 50', 'M 136 184 L 168 184', 'M 104 184 L 72 184'],
    },
    end: {
      head: [120, 54], neck: [120, 74], hip: [120, 126],
      bElbow: [100, 104], bHand: [84, 122], bKnee: [96, 164], bFoot: [78, 198],
      fElbow: [144, 62], fHand: [162, 42], fKnee: [144, 164], fFoot: [162, 198],
      arrows: ['M 168 62 L 154 88'],
    },
  },

  'squat thrust (burpee senza piegamento)': {
    accent: CARDIO,
    start: {
      head: [126, 98], neck: [120, 114], hip: [96, 152],
      bElbow: [134, 152], bHand: [144, 198], bKnee: [120, 168], bFoot: [102, 198],
      fElbow: [140, 154], fHand: [150, 198], fKnee: [126, 170], fFoot: [108, 198],
      arrows: ['M 92 186 L 52 186'],
    },
    end: {
      head: [176, 122], neck: [160, 132], hip: [108, 146],
      bElbow: [158, 166], bHand: [160, 198], bKnee: [76, 172], bFoot: [46, 198],
      fElbow: [166, 166], fHand: [168, 198], fKnee: [82, 172], fFoot: [52, 198],
      arrows: ['M 66 164 L 106 164'],
    },
  },

  'star jumps': {
    accent: CARDIO,
    start: {
      head: [120, 92], neck: [120, 110], hip: [120, 152],
      bElbow: [104, 136], bHand: [110, 162], bKnee: [104, 168], bFoot: [108, 198],
      fElbow: [136, 136], fHand: [130, 162], fKnee: [136, 168], fFoot: [132, 198],
      arrows: ['M 120 74 L 120 42'],
    },
    end: {
      head: [120, 44], neck: [120, 64], hip: [120, 114],
      bElbow: [88, 52], bHand: [62, 34], bKnee: [92, 146], bFoot: [70, 176],
      fElbow: [152, 52], fHand: [178, 34], fKnee: [148, 146], fFoot: [170, 176],
      arrows: ['M 76 68 L 54 46', 'M 164 68 L 186 46'],
    },
  },

  'step knee lift (salita su step con ginocchio alto)': {
    accent: CARDIO,
    start: {
      step: { x: 118, y: 180, w: 68, h: 24 },
      head: [96, 58], neck: [98, 78], hip: [96, 130],
      bElbow: [80, 102], bHand: [90, 116], bKnee: [94, 164], bFoot: [92, 198],
      fElbow: [116, 100], fHand: [128, 92], fKnee: [128, 152], fFoot: [140, 178],
      arrows: ['M 114 96 L 142 66'],
    },
    end: {
      step: { x: 118, y: 180, w: 68, h: 24 },
      head: [148, 38], neck: [148, 58], hip: [148, 110],
      bElbow: [164, 82], bHand: [176, 70], bKnee: [148, 146], bFoot: [148, 178],
      fElbow: [130, 84], fHand: [118, 94], fKnee: [182, 108], fFoot: [180, 142],
      arrows: ['M 186 132 L 186 98'],
    },
  },

  'step over (scavalcamento laterale dello step)': {
    accent: CARDIO,
    start: {
      step: { x: 86, y: 180, w: 68, h: 24 },
      head: [66, 58], neck: [68, 78], hip: [68, 130],
      bElbow: [52, 102], bHand: [46, 120], bKnee: [60, 164], bFoot: [56, 198],
      fElbow: [86, 102], fHand: [96, 114], fKnee: [96, 154], fFoot: [110, 178],
      dashedArcs: ['M 60 176 Q 120 132 180 176'],
      arrows: ['M 92 84 Q 120 66 152 84'],
    },
    end: {
      step: { x: 86, y: 180, w: 68, h: 24 },
      head: [174, 58], neck: [172, 78], hip: [172, 130],
      bElbow: [188, 102], bHand: [194, 120], bKnee: [144, 154], bFoot: [130, 178],
      fElbow: [154, 102], fHand: [144, 114], fKnee: [180, 164], fFoot: [184, 198],
      arrows: ['M 148 84 Q 120 66 88 84'],
    },
  },

  'step tap (tocco alternato sullo step)': {
    accent: CARDIO,
    start: {
      step: { x: 122, y: 180, w: 64, h: 24 },
      head: [94, 56], neck: [94, 76], hip: [92, 128],
      bElbow: [76, 100], bHand: [88, 112], bKnee: [90, 164], bFoot: [88, 198],
      fElbow: [112, 98], fHand: [126, 90], fKnee: [122, 154], fFoot: [138, 178],
      arrows: ['M 134 156 L 138 172'],
    },
    end: {
      step: { x: 122, y: 180, w: 64, h: 24 },
      head: [94, 54], neck: [94, 74], hip: [92, 126],
      bElbow: [112, 98], bHand: [126, 88], bKnee: [122, 154], bFoot: [138, 178],
      fElbow: [76, 100], fHand: [66, 112], fKnee: [90, 164], fFoot: [88, 198],
      arrows: ['M 148 172 L 148 148'],
    },
  },

  'step touch': {
    accent: CARDIO,
    start: {
      head: [94, 56], neck: [94, 76], hip: [94, 128],
      bElbow: [76, 100], bHand: [68, 116], bKnee: [82, 164], bFoot: [76, 198],
      fElbow: [112, 100], fHand: [122, 114], fKnee: [110, 164], fFoot: [120, 198],
      arrows: ['M 122 128 L 166 128'],
    },
    end: {
      head: [152, 56], neck: [152, 76], hip: [152, 128],
      bElbow: [136, 100], bHand: [130, 116], bKnee: [146, 164], bFoot: [144, 198],
      fElbow: [168, 100], fHand: [176, 116], fKnee: [158, 164], fFoot: [160, 198],
      arrows: ['M 124 128 L 80 128'],
    },
  },

  'v-step': {
    accent: CARDIO,
    start: {
      step: { x: 74, y: 182, w: 92, h: 22 },
      head: [120, 56], neck: [120, 76], hip: [120, 128],
      bElbow: [106, 102], bHand: [104, 124], bKnee: [114, 164], bFoot: [114, 198],
      fElbow: [134, 102], fHand: [136, 124], fKnee: [126, 164], fFoot: [126, 198],
      arrows: ['M 106 164 L 84 176', 'M 134 164 L 156 176'],
    },
    end: {
      step: { x: 74, y: 182, w: 92, h: 22 },
      head: [120, 44], neck: [120, 64], hip: [120, 116],
      bElbow: [96, 88], bHand: [84, 104], bKnee: [98, 150], bFoot: [84, 180],
      fElbow: [144, 88], fHand: [156, 104], fKnee: [142, 150], fFoot: [156, 180],
      arrows: ['M 88 168 L 108 180', 'M 152 168 L 132 180'],
    },
  },

  // =========================================================================
  // POTENZA / PLIOMETRIA — 18 PLYOMETRIC EXERCISES
  // =========================================================================
  'alternate leg bounding (balzi alternati in avanzamento)': {
    accent: PLYO,
    start: {
      head: [92, 62], neck: [88, 80], hip: [82, 130],
      bElbow: [106, 98], bHand: [122, 86], bKnee: [64, 164], bFoot: [48, 198],
      fElbow: [68, 102], fHand: [56, 114], fKnee: [114, 150], fFoot: [126, 186],
      arrows: ['M 116 106 Q 150 76 184 96'],
    },
    end: {
      head: [144, 42], neck: [138, 60], hip: [130, 108],
      bElbow: [108, 78], bHand: [92, 88], bKnee: [96, 138], bFoot: [70, 166],
      fElbow: [160, 74], fHand: [178, 56], fKnee: [170, 114], fFoot: [166, 150],
      dashedArcs: ['M 52 198 Q 112 140 176 168'],
      arrows: ['M 164 94 L 196 86'],
    },
  },

  'box jump': {
    accent: PLYO,
    start: {
      box: { x: 132, y: 146, w: 66, h: 58 },
      head: [82, 82], neck: [76, 98], hip: [62, 142],
      bElbow: [52, 118], bHand: [36, 136], bKnee: [86, 164], bFoot: [74, 198],
      fElbow: [58, 120], fHand: [42, 138], fKnee: [92, 166], fFoot: [82, 198],
      dashedArcs: ['M 82 194 Q 112 104 164 142'],
      arrows: ['M 96 104 Q 124 72 156 96'],
    },
    end: {
      box: { x: 132, y: 146, w: 66, h: 58 },
      head: [166, 46], neck: [162, 62], hip: [152, 102],
      bElbow: [178, 80], bHand: [194, 72], bKnee: [172, 122], bFoot: [160, 144],
      fElbow: [182, 82], fHand: [198, 76], fKnee: [176, 124], fFoot: [166, 144],
      arrows: ['M 164 32 L 164 16'],
    },
  },

  'broad jump (salto in lungo da fermo)': {
    accent: PLYO,
    start: {
      head: [80, 84], neck: [72, 100], hip: [56, 142],
      bElbow: [44, 120], bHand: [28, 134], bKnee: [82, 166], bFoot: [70, 198],
      fElbow: [50, 122], fHand: [34, 136], fKnee: [88, 166], fFoot: [78, 198],
      dashedArcs: ['M 78 196 Q 134 110 192 194'],
      arrows: ['M 92 98 Q 136 68 182 98'],
    },
    end: {
      head: [168, 62], neck: [158, 76], hip: [138, 114],
      bElbow: [176, 86], bHand: [198, 74], bKnee: [168, 138], bFoot: [182, 166],
      fElbow: [182, 88], fHand: [204, 78], fKnee: [174, 140], fFoot: [188, 168],
      arrows: ['M 162 178 L 204 178'],
    },
  },

  'clap push-up (piegamenti pliometrici)': {
    accent: PLYO,
    start: {
      head: [180, 160], neck: [162, 166], hip: [108, 174],
      bElbow: [148, 180], bHand: [162, 198], bKnee: [78, 186], bFoot: [48, 198],
      fElbow: [152, 182], fHand: [168, 198], fKnee: [82, 188], fFoot: [54, 198],
      arrows: ['M 166 150 L 166 112'],
    },
    end: {
      head: [176, 106], neck: [158, 118], hip: [106, 148],
      bElbow: [146, 146], bHand: [162, 152], bKnee: [78, 174], bFoot: [48, 198],
      fElbow: [154, 148], fHand: [168, 154], fKnee: [82, 176], fFoot: [54, 198],
      arrows: ['M 184 148 L 184 114'],
    },
  },

  'countermovement jump – cmj (salto verticale con contromovimento)': {
    accent: PLYO,
    start: {
      head: [122, 84], neck: [116, 100], hip: [102, 144],
      bElbow: [94, 122], bHand: [78, 138], bKnee: [126, 166], bFoot: [116, 198],
      fElbow: [98, 124], fHand: [84, 140], fKnee: [132, 166], fFoot: [122, 198],
      arrows: ['M 72 96 L 72 138', 'M 156 154 L 156 76'],
    },
    end: {
      head: [120, 38], neck: [120, 56], hip: [120, 106],
      bElbow: [116, 34], bHand: [114, 16], bKnee: [116, 140], bFoot: [116, 172],
      fElbow: [124, 34], fHand: [126, 16], fKnee: [124, 140], fFoot: [124, 172],
      arrows: ['M 156 154 L 156 54'],
    },
  },

  'depth jump (salto in basso con rimbalzo rapido)': {
    accent: PLYO,
    start: {
      box: { x: 34, y: 148, w: 54, h: 56 },
      head: [84, 52], neck: [84, 70], hip: [80, 118],
      bElbow: [68, 92], bHand: [80, 106], bKnee: [76, 136], bFoot: [72, 146],
      fElbow: [98, 92], fHand: [112, 102], fKnee: [106, 144], fFoot: [116, 170],
      dashedArcs: ['M 116 172 Q 134 202 152 174'],
      arrows: ['M 122 146 L 134 190'],
    },
    end: {
      box: { x: 34, y: 148, w: 54, h: 56 },
      head: [158, 36], neck: [158, 54], hip: [158, 104],
      bElbow: [152, 32], bHand: [150, 16], bKnee: [154, 138], bFoot: [154, 170],
      fElbow: [164, 32], fHand: [166, 16], fKnee: [162, 138], fFoot: [162, 170],
      arrows: ['M 192 184 L 192 64'],
    },
  },

  'drop jump (atterraggio controllato da rialzo)': {
    accent: PLYO,
    start: {
      box: { x: 38, y: 146, w: 56, h: 58 },
      head: [82, 46], neck: [82, 64], hip: [78, 114],
      bElbow: [66, 88], bHand: [76, 104], bKnee: [74, 134], bFoot: [72, 144],
      fElbow: [96, 88], fHand: [108, 100], fKnee: [104, 136], fFoot: [114, 164],
      arrows: ['M 124 128 L 138 186'],
    },
    end: {
      box: { x: 38, y: 146, w: 56, h: 58 },
      head: [154, 88], neck: [148, 104], hip: [134, 146],
      bElbow: [162, 122], bHand: [180, 120], bKnee: [160, 166], bFoot: [150, 198],
      fElbow: [166, 124], fHand: [184, 122], fKnee: [166, 166], fFoot: [158, 198],
      arrows: ['M 154 64 L 154 80'],
    },
  },

  'half squat jump (half squat esplosivo)': {
    accent: PLYO,
    start: {
      head: [122, 82], neck: [116, 98], hip: [100, 142],
      bElbow: [94, 120], bHand: [84, 136], bKnee: [128, 164], bFoot: [118, 198],
      fElbow: [102, 120], fHand: [94, 136], fKnee: [134, 164], fFoot: [124, 198],
      arrows: ['M 162 152 L 162 84'],
    },
    end: {
      head: [120, 42], neck: [120, 60], hip: [120, 110],
      bElbow: [104, 78], bHand: [96, 54], bKnee: [116, 144], bFoot: [116, 176],
      fElbow: [136, 78], fHand: [144, 54], fKnee: [124, 144], fFoot: [124, 176],
      arrows: ['M 162 158 L 162 62'],
    },
  },

  'hurdle hop (balzi continui oltre ostacolo)': {
    accent: PLYO,
    start: {
      hurdle: { x: 122, y: 158, h: 46 },
      head: [70, 74], neck: [68, 92], hip: [60, 138],
      bElbow: [50, 114], bHand: [38, 128], bKnee: [78, 166], bFoot: [70, 198],
      fElbow: [56, 116], fHand: [44, 130], fKnee: [84, 166], fFoot: [76, 198],
      dashedArcs: ['M 76 196 Q 122 106 168 196'],
      arrows: ['M 88 94 Q 122 62 158 94'],
    },
    end: {
      hurdle: { x: 122, y: 158, h: 46 },
      head: [122, 42], neck: [120, 60], hip: [114, 104],
      bElbow: [132, 74], bHand: [146, 60], bKnee: [140, 122], bFoot: [118, 142],
      fElbow: [138, 76], fHand: [152, 62], fKnee: [146, 124], fFoot: [124, 144],
      arrows: ['M 152 94 L 184 114'],
    },
  },

  'lateral box jump (salto laterale su box)': {
    accent: PLYO,
    start: {
      box: { x: 132, y: 148, w: 66, h: 56 },
      head: [78, 82], neck: [78, 100], hip: [78, 144],
      bElbow: [62, 120], bHand: [56, 134], bKnee: [68, 168], bFoot: [66, 198],
      fElbow: [94, 120], fHand: [100, 134], fKnee: [88, 168], fFoot: [90, 198],
      dashedArcs: ['M 82 194 Q 116 106 164 146'],
      arrows: ['M 98 92 Q 128 66 158 92'],
    },
    end: {
      box: { x: 132, y: 148, w: 66, h: 56 },
      head: [164, 46], neck: [164, 64], hip: [164, 106],
      bElbow: [148, 84], bHand: [142, 96], bKnee: [154, 126], bFoot: [152, 146],
      fElbow: [180, 84], fHand: [186, 96], fKnee: [174, 126], fFoot: [176, 146],
      arrows: ['M 164 32 L 164 16'],
    },
  },

  'lateral skater bound (balzo laterale esplosivo monopodalico)': {
    accent: PLYO,
    start: {
      head: [74, 78], neck: [78, 96], hip: [72, 140],
      bElbow: [54, 118], bHand: [40, 130], bKnee: [90, 166], bFoot: [104, 188],
      fElbow: [98, 114], fHand: [116, 118], fKnee: [70, 168], fFoot: [68, 198],
      dashedArcs: ['M 70 196 Q 122 134 172 196'],
      arrows: ['M 106 96 Q 138 72 174 96'],
    },
    end: {
      head: [164, 66], neck: [158, 84], hip: [162, 128],
      bElbow: [182, 104], bHand: [196, 116], bKnee: [138, 156], bFoot: [118, 178],
      fElbow: [142, 100], fHand: [124, 106], fKnee: [168, 158], fFoot: [172, 190],
      arrows: ['M 136 96 Q 104 72 68 96'],
    },
  },

  'medicine ball chest pass (lancio esplosivo al petto con palla medica)': {
    accent: PLYO,
    start: {
      head: [96, 62], neck: [94, 80], hip: [88, 132],
      bElbow: [104, 104], bHand: [118, 96], bKnee: [74, 166], bFoot: [68, 198],
      fElbow: [108, 106], fHand: [122, 98], fKnee: [106, 166], fFoot: [114, 198],
      medBall: { cx: 126, cy: 96, r: 12 },
      arrows: ['M 144 96 L 194 96'],
    },
    end: {
      head: [108, 60], neck: [106, 78], hip: [98, 130],
      bElbow: [134, 84], bHand: [162, 86], bKnee: [82, 166], bFoot: [74, 198],
      fElbow: [138, 86], fHand: [166, 88], fKnee: [116, 164], fFoot: [126, 198],
      medBall: { cx: 196, cy: 86, r: 12 },
      arrows: ['M 174 70 L 210 70'],
    },
  },

  'medicine ball overhead slam (lancio esplosivo a terra con palla medica)': {
    accent: PLYO,
    start: {
      head: [116, 62], neck: [116, 80], hip: [114, 132],
      bElbow: [112, 56], bHand: [116, 34], bKnee: [110, 166], bFoot: [108, 198],
      fElbow: [122, 56], fHand: [124, 34], fKnee: [120, 166], fFoot: [122, 198],
      medBall: { cx: 120, cy: 24, r: 12 },
      arrows: ['M 150 48 Q 168 106 154 176'],
    },
    end: {
      head: [134, 96], neck: [122, 110], hip: [98, 148],
      bElbow: [136, 138], bHand: [148, 166], bKnee: [122, 168], bFoot: [110, 198],
      fElbow: [142, 140], fHand: [154, 168], fKnee: [128, 168], fFoot: [118, 198],
      medBall: { cx: 162, cy: 190, r: 12 },
      arrows: ['M 162 152 L 162 174'],
    },
  },

  'pogo jumps (rimbalzi reattivi sulle caviglie)': {
    accent: PLYO,
    start: {
      head: [120, 56], neck: [120, 76], hip: [120, 128],
      bElbow: [104, 102], bHand: [112, 112], bKnee: [114, 164], bFoot: [114, 198],
      fElbow: [136, 102], fHand: [128, 112], fKnee: [126, 164], fFoot: [126, 198],
      arrows: ['M 156 176 L 156 112', 'M 84 112 L 84 176'],
    },
    end: {
      head: [120, 38], neck: [120, 58], hip: [120, 110],
      bElbow: [102, 82], bHand: [112, 88], bKnee: [114, 144], bFoot: [114, 174],
      fElbow: [138, 82], fHand: [128, 88], fKnee: [126, 144], fFoot: [126, 174],
      arrows: ['M 156 172 L 156 96'],
    },
  },

  'single-leg hop (balzo monopodalico in avanzamento)': {
    accent: PLYO,
    start: {
      head: [88, 66], neck: [84, 84], hip: [76, 134],
      bElbow: [68, 108], bHand: [56, 122], bKnee: [100, 152], bFoot: [82, 172],
      fElbow: [96, 108], fHand: [110, 102], fKnee: [86, 166], fFoot: [78, 198],
      dashedArcs: ['M 78 196 Q 124 134 170 196'],
      arrows: ['M 106 102 Q 140 76 176 96'],
    },
    end: {
      head: [152, 46], neck: [146, 64], hip: [138, 114],
      bElbow: [128, 86], bHand: [116, 98], bKnee: [164, 132], bFoot: [150, 156],
      fElbow: [162, 82], fHand: [178, 68], fKnee: [144, 148], fFoot: [148, 178],
      arrows: ['M 170 104 L 200 104'],
    },
  },

  'split squat jump (affondi saltati alternati)': {
    accent: PLYO,
    start: {
      head: [118, 76], neck: [118, 94], hip: [118, 144],
      bElbow: [100, 118], bHand: [112, 128], bKnee: [86, 184], bFoot: [68, 198],
      fElbow: [134, 116], fHand: [148, 106], fKnee: [152, 164], fFoot: [152, 198],
      arrows: ['M 118 58 L 118 28'],
    },
    end: {
      head: [118, 42], neck: [118, 60], hip: [118, 110],
      bElbow: [134, 82], bHand: [148, 70], bKnee: [146, 140], bFoot: [156, 172],
      fElbow: [100, 84], fHand: [88, 96], fKnee: [90, 142], fFoot: [80, 174],
      arrows: ['M 88 184 Q 118 196 148 184'],
    },
  },

  'squat jump – sj (salto da mezzo squat statico)': {
    accent: PLYO,
    start: {
      head: [124, 86], neck: [118, 102], hip: [98, 146],
      bElbow: [100, 126], bHand: [102, 144], bKnee: [130, 164], bFoot: [118, 198],
      fElbow: [112, 126], fHand: [112, 144], fKnee: [136, 164], fFoot: [124, 198],
      arrows: ['M 164 156 L 164 78'],
    },
    end: {
      head: [120, 40], neck: [120, 58], hip: [120, 108],
      bElbow: [106, 84], bHand: [110, 106], bKnee: [116, 142], bFoot: [116, 174],
      fElbow: [134, 84], fHand: [130, 106], fKnee: [124, 142], fFoot: [124, 174],
      arrows: ['M 164 158 L 164 56'],
    },
  },

  'tuck jump (salto con raccolta ginocchia al petto)': {
    accent: PLYO,
    start: {
      head: [122, 82], neck: [116, 98], hip: [102, 142],
      bElbow: [96, 120], bHand: [84, 134], bKnee: [126, 166], bFoot: [116, 198],
      fElbow: [102, 122], fHand: [90, 136], fKnee: [132, 166], fFoot: [122, 198],
      arrows: ['M 158 156 L 158 76'],
    },
    end: {
      head: [118, 42], neck: [116, 60], hip: [110, 104],
      bElbow: [128, 86], bHand: [142, 106], bKnee: [146, 106], bFoot: [118, 134],
      fElbow: [134, 88], fHand: [148, 108], fKnee: [152, 108], fFoot: [124, 136],
      arrows: ['M 164 134 Q 174 114 158 96'],
    },
  },
};

const illustrationCache = new Map<string, { startUrl: string; endUrl: string }>();

/**
 * Returns crisp, offline-ready 2-phase (Start / End) technical biomechanical SVG data URIs
 * for all 19 Cardio (circuit) and 18 Plyometric (potenza) exercises in Kinevalis.
 */
export function getTechnicalExerciseIllustrationPair(
  exerciseName: string
): { startUrl: string; endUrl: string } | null {
  const key = normalizeExerciseCatalogName(exerciseName);
  if (!key) return null;

  const cached = illustrationCache.get(key);
  if (cached) return cached;

  let spec = TECHNICAL_SPECS[key];

  // Fallback prefix/base-name matching if an operator saved a short variant name
  if (!spec) {
    const base = key.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    const matchedKey = Object.keys(TECHNICAL_SPECS).find((k) => {
      const kBase = k.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
      return kBase === base;
    });
    if (matchedKey) {
      spec = TECHNICAL_SPECS[matchedKey];
    }
  }

  if (!spec) return null;

  const pair = {
    startUrl: renderPoseSvg(spec.start, spec.accent, '01'),
    endUrl: renderPoseSvg(spec.end, spec.accent, '02'),
  };
  illustrationCache.set(key, pair);
  return pair;
}
