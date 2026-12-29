/* tslint:disable */
/* eslint-disable */

export function a1z26_decode(input: string): string;

export function a1z26_encode(input: string): string;

export function atbash_transform(input: string): string;

export function base64_decode(input: string): string;

export function base64_encode(input: string): string;

export function binary_decode(input: string): string;

export function binary_encode(input: string): string;

export function braille_lookup(bits: number): string;

export function caesar_decode(input: string, shift: number): string;

export function caesar_encode(input: string, shift: number): string;

export function check_sliding_puzzle(tiles_json: string, size: number): any;

export function dtmf_decode_pairs(pairs_csv: string): string;

export function dtmf_frequencies(symbol: string): any;

export function evaluate_state_machine(transitions_json: string, start: string, accept: string, inputs_json: string): any;

export function hex_decode(input: string): string;

export function hex_encode(input: string): string;

export function inspect_file_metadata(bytes: Uint8Array | number[]): any;

export function morse_decode(input: string): string;

export function morse_encode(input: string): string;

export function rail_fence_decode(input: string, rails: number): string;

export function rail_fence_encode(input: string, rails: number): string;

export function rot47_transform(input: string): string;

export function runic_decode(input: string): string;

export function runic_encode(input: string): string;

export function verify_nonogram(grid_json: string, row_clues_json: string, col_clues_json: string): any;

export function verify_puzzle_solvability(prompt: string, cipher: string, answer: string): any;

export function verify_sudoku(grid_json: string, box_rows: number, box_cols: number): any;

export function vigenere_decode(input: string, key: string): string;

export function vigenere_encode(input: string, key: string): string;

export function zero_width_decode(text: string): string;

export function zero_width_encode(cover: string, secret: string): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly a1z26_decode: (a: number, b: number) => [number, number, number, number];
    readonly a1z26_encode: (a: number, b: number) => [number, number];
    readonly atbash_transform: (a: number, b: number) => [number, number];
    readonly base64_decode: (a: number, b: number) => [number, number, number, number];
    readonly base64_encode: (a: number, b: number) => [number, number];
    readonly binary_decode: (a: number, b: number) => [number, number, number, number];
    readonly binary_encode: (a: number, b: number) => [number, number];
    readonly braille_lookup: (a: number) => number;
    readonly caesar_decode: (a: number, b: number, c: number) => [number, number, number, number];
    readonly caesar_encode: (a: number, b: number, c: number) => [number, number, number, number];
    readonly check_sliding_puzzle: (a: number, b: number, c: number) => [number, number, number];
    readonly dtmf_decode_pairs: (a: number, b: number) => [number, number, number, number];
    readonly dtmf_frequencies: (a: number, b: number) => [number, number, number];
    readonly evaluate_state_machine: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number, number];
    readonly hex_decode: (a: number, b: number) => [number, number, number, number];
    readonly hex_encode: (a: number, b: number) => [number, number];
    readonly inspect_file_metadata: (a: number, b: number) => [number, number, number];
    readonly morse_decode: (a: number, b: number) => [number, number, number, number];
    readonly morse_encode: (a: number, b: number) => [number, number];
    readonly rail_fence_decode: (a: number, b: number, c: number) => [number, number, number, number];
    readonly rail_fence_encode: (a: number, b: number, c: number) => [number, number, number, number];
    readonly rot47_transform: (a: number, b: number) => [number, number];
    readonly runic_decode: (a: number, b: number) => [number, number, number, number];
    readonly runic_encode: (a: number, b: number) => [number, number];
    readonly verify_nonogram: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly verify_puzzle_solvability: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly verify_sudoku: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly vigenere_decode: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly vigenere_encode: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly zero_width_decode: (a: number, b: number) => [number, number, number, number];
    readonly zero_width_encode: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
