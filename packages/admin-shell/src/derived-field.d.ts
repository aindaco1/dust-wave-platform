export function bindDerivedField(
  input: HTMLInputElement | HTMLTextAreaElement,
  output: HTMLOutputElement,
  options: { derive: (value: string) => string; original?: string }
): () => void;
