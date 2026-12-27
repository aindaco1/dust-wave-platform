export const minimumFlexibleWidth: 300;
export function responsiveTurnstileSize(container: {
  getBoundingClientRect?: () => { width: number };
  clientWidth?: number;
} | null | undefined): "flexible" | "compact";
export function turnstileOptions(container: Parameters<typeof responsiveTurnstileSize>[0]): {
  size: ReturnType<typeof responsiveTurnstileSize>;
  appearance: "interaction-only";
};
