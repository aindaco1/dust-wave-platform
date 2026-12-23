export function characterCount(text: string): number;
export interface CaptionMetrics { characters: number; longestLine: number; lines: number }
export function captionMetrics(text: string): CaptionMetrics;
export function inspectCaptions(
  cues: readonly { start: number; end: number; text: string }[], durationMs?: number
): (CaptionMetrics & {
  charactersPerSecond: number; outside: boolean; outOfOrder: boolean; overlaps: boolean;
})[];
