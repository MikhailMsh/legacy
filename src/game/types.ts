export type Sex = 'm' | 'f';
export type StatKey = 'wealth' | 'knowledge' | 'honor' | 'unity';
export type FocusKind = 'hearth' | 'craft' | 'lore' | 'community';
export type Stage = 'child' | 'youth' | 'adult' | 'elder';
export type CharStatus = 'alive' | 'dead' | 'left';

export type TraitId =
  | 'strong' | 'wise' | 'kind' | 'proud' | 'cunning' | 'curious'
  | 'hardy' | 'frail' | 'brave' | 'skilled' | 'pious' | 'restless';

export type HeirloomId =
  | 'spear' | 'fang' | 'painting' | 'idol' | 'sword' | 'scroll' | 'banner'
  | 'chalice' | 'watch' | 'photo' | 'guitar' | 'crystal';

export type TraditionId =
  | 'ancestors' | 'feast' | 'hospitality' | 'learning' | 'craft'
  | 'valor' | 'stories' | 'mercy' | 'hearthkeepers';

export interface Look {
  skin: number;   // index into skin palette
  hair: number;   // index into hair palette
  style: number;  // hairstyle variant 0..3
  beard: boolean;
  build: number;  // 0.9..1.1
  cloth: number;  // clothing hue variant 0..3
  face?: number;  // portrait index 0..8, unique among the living
}

export interface Character {
  id: string;
  name: string;
  sex: Sex;
  birthYear: number;
  deathYear?: number;
  deathCause?: string;
  traits: TraitId[];
  fatherId?: string;
  motherId?: string;
  spouseId?: string;
  blood: boolean;
  loyalty: number;
  generation: number;
  status: CharStatus;
  leftYear?: number;
  look: Look;
  notes: { year: number; text: string }[];
  wasHead?: boolean;
}

export interface HeirloomOwned {
  id: HeirloomId;
  year: number;
  era: number;
  by: string; // character name
}

export interface ChronicleEntry {
  year: number;
  era: number;
  text: string;
  kind: 'birth' | 'death' | 'event' | 'era' | 'head' | 'marriage' | 'branch' | 'info';
}

export interface Candidate {
  name: string;
  sex: Sex;
  age: number;
  traits: TraitId[];
  look: Look;
  noble: boolean;
}

export type Pending =
  | { kind: 'event'; eventId: string; actorId?: string; heirloom?: HeirloomId }
  | { kind: 'marriage'; actorId: string; candidates: Candidate[] }
  | { kind: 'succession'; deceasedId: string }
  | { kind: 'era'; from: number; to: number }
  | { kind: 'finale' };

export interface TurnSummary {
  year: number;
  lines: string[];
}

export interface GameState {
  version: number;
  seed: number;
  rng: number;
  familyName: string; // e.g. "Сокола" → «Род Сокола»
  year: number;       // years since founding
  turn: number;
  era: number;        // 0..6
  turnsInEra: number;
  stats: Record<StatKey, number>;
  focus: FocusKind;
  characters: Record<string, Character>;
  nextId: number;
  headId: string;
  heads: string[];
  heirlooms: HeirloomOwned[];
  lostHeirlooms: HeirloomOwned[];
  traditions: TraditionId[];
  flags: Record<string, boolean>;
  seenEvents: string[];
  queue: Pending[];
  chronicle: ChronicleEntry[];
  interactedThisTurn: boolean;
  lastSummary?: TurnSummary;
  lastResult?: { title: string; text: string };
  lastVictim?: string;
  phase: 'setup' | 'play' | 'ending';
  ending?: { kind: 'complete' | 'extinct'; choice?: 'ai' | 'stars' | 'earth' | 'memory'; era: number; year: number };
  eraTurns: number[]; // turns spent in each era
  discoveries: { name: string; by: string; year: number; era: number }[];
  difficulty?: Difficulty;
  bought?: string[]; // shop / relic actions used this turn
  boons?: { healer?: boolean; patron?: boolean; noble?: boolean };
}
export type Difficulty = 'easy' | 'normal' | 'hard';

// ---- Event definitions ----
export type ActorSpec = 'head' | 'child' | 'youth' | 'adult' | 'elder' | 'member' | 'single' | 'spouse';

export type Effect =
  | { t: 'stat'; k: StatKey; v: number }
  | { t: 'trait'; who: 'actor' | 'head'; id: TraitId }
  | { t: 'loyalty'; who: 'actor' | 'all'; v: number }
  | { t: 'heirloom'; id: HeirloomId }
  | { t: 'loseHeirloom' }
  | { t: 'tradition'; id: TraditionId }
  | { t: 'flag'; id: string; on: boolean }
  | { t: 'death'; who: 'actor' | 'head' | 'random'; cause: string }
  | { t: 'leave'; who: 'actor' }
  | { t: 'adopt' }
  | { t: 'birth' };

export interface Choice {
  label: string;
  effects: Effect[];
  result: string;
  risk?: { p: number; effects: Effect[]; result: string; label: string };
  req?: { stat?: [StatKey, number]; flag?: string; elder?: boolean; single?: boolean };
}

export interface GameEventDef {
  id: string;
  eras?: number[];
  weight?: number;
  once?: boolean;
  actor?: ActorSpec;
  cond?: (s: GameState) => boolean;
  needsHeirloom?: boolean;
  crisis?: boolean;
  title: string;
  text: string;
  choices: Choice[];
}
