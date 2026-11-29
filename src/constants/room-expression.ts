export const ROOM_EXPRESSIONS = [
  'content', 'happy', 'cheer', 'wow', 'curious', 'shy', 'playful', 'proud',
  'thinking', 'focused', 'empathetic', 'worried', 'sleepy', 'cozy', 'tickled', 'sad',
] as const;

export type RoomExpression = (typeof ROOM_EXPRESSIONS)[number];
export type RoomFaceAccent = 'blush' | 'sparkle' | 'question' | 'heart' | 'sweat' | 'tear' | 'thought' | 'warmth';
export type RoomFacePreset = {
  eyeOpen: number;
  eyeAsymmetry?: number;
  gaze: number;
  gazeY?: number;
  brow: number;
  browAsymmetry?: number;
  cheek: number;
  smile?: number;
  beakOpen: number;
  accent?: RoomFaceAccent;
};

const expressionSet: ReadonlySet<string> = new Set(ROOM_EXPRESSIONS);

export function isRoomExpression(value: unknown): value is RoomExpression {
  return typeof value === 'string' && expressionSet.has(value);
}

export const ROOM_FACE_PRESETS: Record<RoomExpression, RoomFacePreset> = {
  content:    { eyeOpen: 0.9, gaze: 0, brow: 0, cheek: 0.08, smile: 0.28, beakOpen: 0 },
  happy:      { eyeOpen: 0.95, gaze: 0, brow: -0.18, cheek: 0.48, smile: 0.56, beakOpen: 0.04, accent: 'blush' },
  cheer:      { eyeOpen: 0.1, gaze: 0, gazeY: -0.24, brow: -0.52, cheek: 0.73, smile: 1, beakOpen: 0.48, accent: 'sparkle' },
  wow:        { eyeOpen: 1.14, gaze: 0, gazeY: -0.34, brow: -0.94, cheek: 0.12, beakOpen: 0.69, accent: 'sparkle' },
  curious:    { eyeOpen: 0.98, eyeAsymmetry: -0.09, gaze: 0.48, gazeY: -0.4, brow: -0.34, browAsymmetry: 0.34, cheek: 0.17, beakOpen: 0.12, accent: 'question' },
  shy:        { eyeOpen: 0.65, eyeAsymmetry: 0.06, gaze: -0.64, gazeY: 0.66, brow: 0.28, browAsymmetry: 0.12, cheek: 0.98, smile: 0.52, beakOpen: 0, accent: 'blush' },
  playful:    { eyeOpen: 0.8, eyeAsymmetry: 0.17, gaze: 0.55, brow: -0.48, browAsymmetry: -0.38, cheek: 0.5, smile: 0.78, beakOpen: 0.12, accent: 'sparkle' },
  proud:      { eyeOpen: 0.69, eyeAsymmetry: -0.05, gaze: 0, gazeY: -0.25, brow: -0.42, cheek: 0.57, smile: 0.9, beakOpen: 0.04, accent: 'sparkle' },
  thinking:   { eyeOpen: 0.87, eyeAsymmetry: -0.08, gaze: 0.66, gazeY: -0.78, brow: 0.38, browAsymmetry: 0.3, cheek: 0.06, beakOpen: 0, accent: 'thought' },
  focused:    { eyeOpen: 0.71, gaze: 0.05, gazeY: 0.14, brow: 0.38, cheek: 0.04, beakOpen: 0 },
  empathetic: { eyeOpen: 0.84, gaze: 0.04, gazeY: 0.15, brow: 0.59, cheek: 0.38, smile: 0.34, beakOpen: 0.04, accent: 'heart' },
  worried:    { eyeOpen: 1.02, eyeAsymmetry: 0.05, gaze: -0.34, gazeY: 0.22, brow: 0.83, browAsymmetry: 0.14, cheek: 0.1, beakOpen: 0.16, accent: 'sweat' },
  sleepy:     { eyeOpen: 0.05, gaze: 0, brow: 0, cheek: 0.12, beakOpen: 0 },
  cozy:       { eyeOpen: 0.62, gaze: 0.12, gazeY: 0.22, brow: 0, cheek: 0.55, smile: 0.72, beakOpen: 0.02, accent: 'warmth' },
  tickled:    { eyeOpen: 0.54, eyeAsymmetry: 0.04, gaze: 0, brow: -0.28, cheek: 0.92, smile: 1, beakOpen: 0.28, accent: 'heart' },
  sad:        { eyeOpen: 0.66, eyeAsymmetry: 0.04, gaze: -0.48, gazeY: 0.62, brow: 0.93, cheek: 0.04, beakOpen: 0, accent: 'tear' },
};

export const ROOM_YAWN_FACE: RoomFacePreset = {
  eyeOpen: 0.67, gaze: 0, gazeY: 0.36, brow: 0, cheek: 0.17, beakOpen: 0,
};
