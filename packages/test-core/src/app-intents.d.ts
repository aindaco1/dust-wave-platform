/** Throws when a preview changes anything beyond approved promotions and gated additions. */
export declare function assertAppIntentPreview(options: {
  standard: unknown;
  additionalToolIDs?: readonly string[];
  preview: unknown;
  toolIDs: readonly string[];
}): void;

/** Verifies the exact tool-only inventory and macOS 27.3 availability of each new declaration. */
export declare function assertNewAppIntentTools(options: {
  preview: unknown;
  toolIDs: readonly string[];
}): void;
