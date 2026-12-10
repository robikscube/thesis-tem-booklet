export interface PreviewSequenceFrame {
  selector: string;
  label: string;
  durationMs?: number;
}

/** Where the page should settle once the preview frames have run out. */
export interface PreviewLanding {
  route: string;
  selector: string;
  align: 'start' | 'center';
  offsetPx?: number;
}

export interface PresentationJump {
  index: string;
  part: string;
  label: string;
  route: string;
  selector: string;
  align: 'start' | 'center';
  offsetPx?: number;
  cueNote: string;
  scriptSummary: string;
  previewSequence?: PreviewSequenceFrame[];
  landAfterPreview?: PreviewLanding;
}

export interface QaReserveJump {
  id: string;
  label: string;
  route: string;
  selector: string;
  align: 'start' | 'center';
  offsetPx?: number;
  cueNote: string;
}

/**
 * Editable presentation jump manifest for the 12-minute interim review.
 * Sequence follows the exact spoken narrative order of the script,
 * including intentional upward returns (03 -> 04, 05 -> 06, 11 -> 12).
 *
 * To reorder, add, or swap a stop: edit this array and rebuild/dev-reload.
 */
export const PRESENTATION_JUMPS: PresentationJump[] = [
  {
    index: '01',
    part: 'PART 1',
    label: 'Cover · The Third Map',
    route: '/',
    selector: '#band-00',
    align: 'start',
    cueNote: 'Opening thesis framing · Space/→ advances to Hidden Maps',
    scriptSummary:
      'Thesis overview: architectural perspective on spatial intuition in AI and neural networks.',
  },
  {
    index: '02',
    part: 'PART 1',
    label: 'Hidden Maps (Human & Machine)',
    route: '/',
    selector: '#hidden-maps',
    align: 'center',
    cueNote: '3D brain connectome vs RNN · behavioral psychophysics probes',
    scriptSummary:
      'Define spatial intuition in humans first; infer hidden mental maps from navigation mistakes.',
  },
  {
    index: '03',
    part: 'PART 1',
    label: 'Four Structures of Space',
    route: '/',
    selector: '#four-map-types',
    align: 'center',
    cueNote: 'Walk 01→04 (Euclidean → Collage) · note bias, variance & Third Map title',
    scriptSummary:
      'Four possible internal structures; machine maps deduced from systematic bias and variance.',
  },
  {
    index: '04',
    part: 'PART 1',
    label: 'AI World Models (Four-Way)',
    route: '/',
    selector: '#plate-01-00',
    align: 'start',
    cueNote: 'Scrolls UP · Genie (Video), Atlas (3DGS), JEPA (Latent), TEM',
    scriptSummary:
      'Contemporary world models optimize geometric consistency while neglecting relational persistence.',
  },
  {
    index: '05',
    part: 'PART 1',
    label: 'The Closed Door & Third Map',
    route: '/',
    selector: '#closed-door',
    align: 'center',
    cueNote: 'Live raycasted door cycle · define spatial intuition & central thesis question',
    scriptSummary:
      'Standing at a closed door: systematic bias tests transferable rules vs training over-reliance.',
  },
  {
    index: '06',
    part: 'PART 2',
    label: 'Precedent 01 · Phenomenology',
    route: '/',
    selector: '#band-00',
    align: 'start',
    cueNote: 'Returns to Landing Cover · Descartes, Husserl, Merleau-Ponty & 3 kinds of depth',
    scriptSummary:
      'Three kinds of depth (lived, geographical, topological); world models optimize geographical depth, this thesis tests topological depth.',
  },
  {
    index: '07',
    part: 'PART 2',
    label: 'Precedent 02 · Robotics & URBAN5 (Auto-Preview)',
    route: '/',
    selector: '#archival-01-06',
    align: 'start',
    cueNote:
      'Auto-preview (192w · ~90s): Walter 31s → Shakey Room 10s → Pipeline 22s → URBAN5 Walk 13s → Interface hold',
    scriptSummary:
      'Mapless reflex (Walter) vs symbolic geometry (Shakey), Rosenblatt weighted associations, and Negroponte URBAN5 warning.',
    previewSequence: [
      {
        selector: '#archival-01-06',
        label: 'W. Grey Walter, Machina speculatrix (c. 1950)',
        durationMs: 31000,
      },
      {
        selector: '#archival-01-10',
        label: 'SRI, Shakey the Robot in Test Room (1966–1972)',
        durationMs: 10000,
      },
      {
        selector: '#archival-01-11',
        label: 'SRI, Shakey Vision-to-Polygon Pipeline (1969)',
        durationMs: 22000,
      },
      {
        selector: '#archival-01-26',
        label: 'Nicholas Negroponte, URBAN5 Walkthrough (1970)',
        durationMs: 13000,
      },
      {
        selector: '#archival-01-25',
        label: 'Nicholas Negroponte, URBAN5 Interface (1969)',
      },
    ],
  },
  {
    index: '08',
    part: 'PART 2',
    label: 'Precedent 03 · Space Syntax & House 3',
    route: '/',
    selector: '#archival-01-32',
    align: 'start',
    offsetPx: -24,
    cueNote:
      'Image preview: House 3 plan + justified access graph (Ideas Are in Things, 1987, Fig. 6) · holds until NEXT',
    scriptSummary:
      'Justified access graphs, phenotypes vs genotypes, and inferring structure from inside a walk.',
    previewSequence: [
      {
        selector: '#archival-01-32',
        label: 'Bill Hillier, Julienne Hanson & H. Graham, Ideas Are in Things (1987), Fig. 6, p. 368',
      },
    ],
  },
  {
    index: '09',
    part: 'PART 3',
    label: 'TEM · The Two-Speed Brain',
    route: '/',
    selector: '#plate-03-03',
    align: 'start',
    cueNote: 'Access Graph & Depth Tree · 17-room access grid paired with its exterior-justified depth tree',
    scriptSummary:
      'Tolman-Eichenbaum Machine factorizes slow structural transitions from fast episodic memory.',
  },
  {
    index: '10',
    part: 'PART 3',
    label: 'Training as Crystallization',
    route: '/',
    selector: '#plate-03-13',
    align: 'start',
    cueNote: 'Auto-loops 1k→10k milestones · House 3 128/128 → scaled to 96 train / 36 unseen',
    scriptSummary:
      '100% unseen-crossing recall on House 3; scaled to 96 varied training graphs and 36 unseen buildings.',
  },
  {
    index: '11',
    part: 'PART 3',
    label: 'Hallucination vs. Intuition',
    route: '/',
    selector: '#plate-03-07',
    align: 'start',
    cueNote: 'Training Adjacency Matrices · 96 training + 36 validation · cycles 1/s, click a tile to hold',
    scriptSummary:
      '1-plan control collapses (4.8% scarlet hallucination) vs 96-plan TEM (up to 99.9%, 79.3% mean).',
  },
  {
    index: '12',
    part: 'PART 3',
    label: 'What the Machine Actually Draws',
    route: '/',
    selector: '#plate-03-09',
    align: 'start',
    cueNote: 'Unseen Building Recall Atlas · 47-step walk scrubber: g_inf, p_inf, M_t matrix & recall logits',
    scriptSummary:
      '100% doorway accuracy without a Euclidean plan: relational persistence as a folded non-metric graph.',
  },
  {
    index: '13',
    part: 'PART 3',
    label: 'Honest Boundaries & Breakdown',
    route: '/',
    selector: '#plate-03-02',
    align: 'start',
    cueNote: 'Projected Light States · unlit, sharp Klüver, decaying Hebbian, blurred pre-arrival',
    scriptSummary:
      'Two honest boundaries: 0% on never-visited rooms, and 10-23% collapse in deep corridors/long walks.',
  },
  {
    index: '14',
    part: 'PART 4',
    label: 'Interim Contributions (Q&A Hold)',
    route: '/',
    selector: '#interim-contributions',
    align: 'start',
    cueNote: 'Hold screen for jury Q&A · press G for Quick-Jump index',
    scriptSummary:
      'Four interim contributions and Next Semester: Spatial Cue Codex for relational legibility.',
  },
];

export const QA_RESERVE_JUMPS: QaReserveJump[] = [
  {
    id: 'R1',
    label: '03.01 · House 3 Three-Tier Cutaway (3D)',
    route: '/',
    selector: '#plate-03-01',
    align: 'start',
    cueNote: 'Interactive Three.js wireframe cutaway + projection cone toggle',
  },
  {
    id: 'R2',
    label: '03.02 · Projected Light States',
    route: '/',
    selector: '#plate-03-02',
    align: 'start',
    cueNote: 'Physical model poster states: unlit, sharp, decaying, blurred pre-arrival',
  },
  {
    id: 'R3',
    label: '03.03 · Access Graph & Depth Tree Walk',
    route: '/',
    selector: '#plate-03-03',
    align: 'start',
    cueNote: '17-room access grid paired with exterior-justified depth tree',
  },
  {
    id: 'R4',
    label: '03.06 · Typology Contact Sheet (96 + 36)',
    route: '/',
    selector: '#plate-03-06',
    align: 'start',
    cueNote: 'Click any thumbnail to inspect graph · toggle threshold edges',
  },
  {
    id: 'R5',
    label: '03.09 · Unseen Building Recall Atlas',
    route: '/',
    selector: '#plate-03-09',
    align: 'start',
    cueNote: '47-step walk scrubber: g_inf, p_inf, M_t matrix & recall logits',
  },
];
