export const ENTRY_POINTS: readonly string[];

export function buildFooter(entryPoints: readonly string[]): string;

export function assertEntryPoints(
  exportedNames: readonly string[],
  entryPoints: readonly string[],
): void;

export function verifyBundle(bundle: string, entryPoints: readonly string[]): void;

export function assertTemplatePresent(files: readonly string[], required: string): void;
