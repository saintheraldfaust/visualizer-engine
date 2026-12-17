export type Aspect = '9:16' | '16:9';
export type Environment = 'arcade' | 'crt' | 'handheld' | 'circuit' | 'workshop' | 'exhibit' | 'systems-dark' | 'systems-light' | 'transfer-relay' | 'terminal' | 'editorial';
export type FrameRate = { numerator: number; denominator: number };

export interface ContentBrief {
  projectId: string;
  scriptSegmentId: string;
  narration: string;
  title?: string;
  direction?: string;
  references?: {id:string; name:string; format:string; width:number; height:number; note?:string}[];
}

export interface Asset {
  kind:string; name:string; environment:string;
  form:number; color:number; weight:number; detail:number; motion:number;
  shapes:{paint:number;points:number[];geometry?:"polygon"|"curve"|"oval"|"box";part?:"body"|"eye"|"mouth"|"foot"|"hand"|"dial"}[];
}
export interface ShuffleScene {
  assets?: Asset[];
  schemaVersion: 1;
  activity: 'shuffle' | 'shuffle-comparison' | 'bank' | 'voice' | 'anc' | 'anc-explainer' | 'custom' | 'text' | 'character' | 'network';
  environment: Environment;
  artifactStyle?: 'flat'|'dimensional';
  seed: number;
  mismatch: number;
  acoustic?: {
    frequency: number;
    noiseGain: number;
    antiNoiseGain: number;
    ending?: {world?: string; listener?: string};
  };
  lastWord: string;
  program?: Program;
  layerEdits?: object;
  heading: { portrait: string[]; landscape: string[] };
  resolution?: 1080|2160;
  directingNote?: string;
  brief: ContentBrief;
  aspect: Aspect;
  durationSeconds: number;
  fps: FrameRate;
}

export interface FrameRequest {
  scene: Readonly<ShuffleScene>;
  frame: number;
  width: number;
  height: number;
  fps: FrameRate;
  preview: boolean;
  alpha: boolean;
  inspect?: boolean;
  proof?: boolean;
}

export interface ProgramMark {
  id: string;
  kind: 'rectangle'|'dot'|'type'|'line'|'cue'|'sprite'|'earth'|'mars'|'sketch'|'simulation'|'solarSystem'|'astronaut'|'speech'|'metric'|'artifact'|'arrow'|'connector'|'pointer'|'wave';
  role: 'ink'|'surface'|'accent'|'signal';
  x: number;
  y: number;
  width: number;
  height: number;
  size: number;
  text: string;
  enter: number;
  settle: number;
  exit?: number;
  motion: 'cut'|'slide'|'snap'|'orbit'|'fall'|'travel';
}

export interface Program {
  hair?: 'twists'|'fade'|'afro'|'locs';
  sound?: 'pocket';
  effects?: {name:string;at:number;pitch?:number;tail?:number;gain?:number}[];
  title: string;
  presentation?: 'environment'|'reference';
  style?: ProgramStyle;
  portrait: ProgramMark[];
  landscape: ProgramMark[];
}

export interface ProgramStyle {
  background: string;
  ink: string;
  surface: string;
  accent: string;
  signal: string;
  gridColor: string;
  texture: 'none'|'dots'|'grid';
  displayFont: 'condensed'|'grotesk'|'pixel'|'mono';
  detailFont: 'condensed'|'grotesk'|'pixel'|'mono';
  cornerRadius: number;
  outline: number;
}
