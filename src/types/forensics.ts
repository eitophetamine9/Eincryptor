import { z } from "zod";

export const MetadataEntrySchema = z.object({
  source: z.string(),
  key: z.string(),
  value: z.string(),
});

export type MetadataEntry = z.infer<typeof MetadataEntrySchema>;

export const MetadataReportSchema = z.object({
  format: z.string(),
  byte_length: z.number().int().nonnegative(),
  width: z
    .number()
    .int()
    .nonnegative()
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  height: z
    .number()
    .int()
    .nonnegative()
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  chunks: z.array(z.string()),
  entries: z.array(MetadataEntrySchema),
  trailing_bytes: z.number().int().nonnegative(),
  trailing_preview: z.string(),
  zero_width_secret: z
    .string()
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  warnings: z.array(z.string()),
});

export type MetadataReport = z.infer<typeof MetadataReportSchema>;

export const DtmfToneSchema = z.object({
  symbol: z.string(),
  low_hz: z.number().int().positive(),
  high_hz: z.number().int().positive(),
});

export type DtmfTone = z.infer<typeof DtmfToneSchema>;

export const NonogramCheckSchema = z.object({
  solved: z.boolean(),
  row_matches: z.array(z.boolean()),
  col_matches: z.array(z.boolean()),
});

export type NonogramCheck = z.infer<typeof NonogramCheckSchema>;

export const CellCoordSchema = z.object({
  row: z.number().int().nonnegative(),
  col: z.number().int().nonnegative(),
});

export type CellCoord = z.infer<typeof CellCoordSchema>;

export const SudokuCheckSchema = z.object({
  solved: z.boolean(),
  filled_count: z.number().int().nonnegative(),
  total_cells: z.number().int().positive(),
  conflicts: z.array(CellCoordSchema),
});

export type SudokuCheck = z.infer<typeof SudokuCheckSchema>;

export const SlidingCheckSchema = z.object({
  solvable: z.boolean(),
  solved: z.boolean(),
  inversions: z.number().int().nonnegative(),
  blank_row_from_bottom: z.number().int().positive(),
});

export type SlidingCheck = z.infer<typeof SlidingCheckSchema>;

export const StateTransitionSchema = z.object({
  from: z.string(),
  symbol: z.string(),
  to: z.string(),
});

export type StateTransition = z.infer<typeof StateTransitionSchema>;

export const StateMachineResultSchema = z.object({
  accepted: z.boolean(),
  final_state: z.string(),
  trace: z.array(z.string()),
  halted_at: z
    .number()
    .int()
    .nonnegative()
    .nullable()
    .optional()
    .transform((value) => value ?? null),
});

export type StateMachineResult = z.infer<typeof StateMachineResultSchema>;
