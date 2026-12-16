export type Aspect = '9:16' | '16:9';
export type Environment = 'arcade' | 'workshop' | 'exhibit' | 'systems-dark' | 'systems-light' | 'transfer-relay' | 'terminal' | 'editorial';
export type FrameRate = { numerator: number; denominator: number };

export interface ContentBrief {
  projectId: string;
  scriptSegmentId: string;
  narration: string;
}

export interface ShuffleScene {
  schemaVersion: 1;
  activity: 'shuffle' | 'shuffle-comparison' | 'bank' | 'voice' | 'anc' | 'anc-explainer' | 'custom' | 'text' | 'character' | 'network';
  environment: Environment;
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
  heading: { portrait: [string, string]; landscape: [string, string, string] };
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
}

export interface ProgramMark {
  id: string;
  kind: 'rectangle'|'dot'|'type'|'line';
  role: 'ink'|'surface'|'accent'|'signal';
  x: number;
  y: number;
  width: number;
  height: number;
  size: number;
  text: string;
  enter: number;
  settle: number;
  motion: 'cut'|'slide'|'snap';
}

export interface Program {
  title: string;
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
