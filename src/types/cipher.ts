import { z } from "zod";

export const CipherIdSchema = z.enum([
  "caesar",
  "atbash",
  "base64",
  "a1z26",
  "morse",
  "braille",
  "runic",
  "hex",
  "binary",
  "rot47",
  "railfence",
  "auto",
]);

export type CipherId = z.infer<typeof CipherIdSchema>;

export const SolvabilityResultSchema = z.object({
  solvable: z.boolean(),
  matched_cipher: CipherIdSchema,
  detected_shift: z
    .number()
    .int()
    .min(1)
    .max(25)
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  normalized_decoded: z.string(),
  normalized_answer: z.string(),
  reasoning: z.string(),
});

export type SolvabilityResult = z.infer<typeof SolvabilityResultSchema>;

export type WasmResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };
