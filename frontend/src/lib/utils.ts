export type ClassValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Record<string, boolean | null | undefined>
  | ClassValue[];

function collectClasses(input: ClassValue, out: string[]): void {
  if (!input) return;
  if (typeof input === "string" || typeof input === "number") {
    out.push(String(input));
    return;
  }
  if (Array.isArray(input)) {
    for (const item of input) collectClasses(item, out);
    return;
  }
  if (typeof input === "object") {
    for (const [k, v] of Object.entries(input)) {
      if (v) out.push(k);
    }
  }
}

export function cn(...inputs: ClassValue[]): string {
  const out: string[] = [];
  for (const input of inputs) collectClasses(input, out);
  return out.join(" ");
}
