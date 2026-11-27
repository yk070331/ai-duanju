export interface ContinuityFinding {
  type: string;
  item: string;
  user: string;
  holder: string;
  sceneHeading: string;
  sceneIndex: number;
  sceneNumber: number | null;
  line: number;
  sentence: string;
  reason: string;
  requiredSceneHeading?: string;
  requiredSceneIndex?: number;
  requiredLine?: number;
  requiredSentence?: string;
  message: string;
}
export function checkContinuity(text: string): ContinuityFinding[];
export const version: string;
export const ruleset: string;
