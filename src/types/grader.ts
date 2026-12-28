import { z } from "zod";
import { CipherIdSchema, SolvabilityResultSchema } from "@/types/cipher";

export const MAX_PROMPT_LENGTH = 1500;
export const MAX_ANSWER_LENGTH = 200;

export const OUT_OF_SCOPE_MESSAGE =
  "Eincryptor only evaluates cryptography, ciphers, visual codes, and ARG puzzles.";

export const DifficultyTierSchema = z.enum([
  "Novice",
  "Adept",
  "Cryptographer",
  "Moon Logic",
]);

export type DifficultyTier = z.infer<typeof DifficultyTierSchema>;

export const GradeRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, "Puzzle prompt is required.")
    .max(
      MAX_PROMPT_LENGTH,
      `Puzzle prompt must be at most ${MAX_PROMPT_LENGTH} characters.`
    ),
  cipher: CipherIdSchema.default("auto"),
  answer: z
    .string()
    .trim()
    .min(1, "Expected solution is required.")
    .max(
      MAX_ANSWER_LENGTH,
      `Expected solution must be at most ${MAX_ANSWER_LENGTH} characters.`
    ),
});

export type GradeRequest = z.infer<typeof GradeRequestSchema>;

export const InScopeVerdictSchema = z.object({
  in_scope: z.literal(true),
  rejection_reason: z.null(),
  fairness_score: z.number().int().min(0).max(100),
  difficulty: DifficultyTierSchema,
  hints: z.tuple([
    z.string().trim().min(1).max(300),
    z.string().trim().min(1).max(300),
    z.string().trim().min(1).max(300),
  ]),
  critique: z.string().trim().min(1).max(600),
});

export const OutOfScopeVerdictSchema = z.object({
  in_scope: z.literal(false),
  rejection_reason: z.string().trim().min(1).max(300),
  fairness_score: z.null(),
  difficulty: z.null(),
  hints: z.tuple([]),
});

export const GraderVerdictSchema = z.discriminatedUnion("in_scope", [
  InScopeVerdictSchema,
  OutOfScopeVerdictSchema,
]);

export type InScopeVerdict = z.infer<typeof InScopeVerdictSchema>;
export type OutOfScopeVerdict = z.infer<typeof OutOfScopeVerdictSchema>;
export type GraderVerdict = z.infer<typeof GraderVerdictSchema>;

export const GradeSuccessResponseSchema = z.object({
  solvability: SolvabilityResultSchema,
  verdict: GraderVerdictSchema,
});

export type GradeSuccessResponse = z.infer<typeof GradeSuccessResponseSchema>;

export const GradeErrorResponseSchema = z.object({
  error: z.string(),
  solvability: SolvabilityResultSchema.optional(),
});

export type GradeErrorResponse = z.infer<typeof GradeErrorResponseSchema>;
