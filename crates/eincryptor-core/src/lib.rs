pub mod a1z26;
pub mod atbash;
pub mod base64_codec;
pub mod binary_codec;
pub mod braille;
pub mod caesar;
pub mod dtmf;
pub mod hex_codec;
pub mod logic_puzzles;
pub mod morse;
pub mod rail_fence;
pub mod rot47;
pub mod runic;
pub mod solvability;
pub mod stego;
pub mod vigenere;

use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn caesar_encode(input: &str, shift: u8) -> Result<String, JsValue> {
    caesar::encode(input, shift).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn caesar_decode(input: &str, shift: u8) -> Result<String, JsValue> {
    caesar::decode(input, shift).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn atbash_transform(input: &str) -> String {
    atbash::transform(input)
}

#[wasm_bindgen]
pub fn base64_encode(input: &str) -> String {
    base64_codec::encode(input)
}

#[wasm_bindgen]
pub fn base64_decode(input: &str) -> Result<String, JsValue> {
    base64_codec::decode(input).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn a1z26_encode(input: &str) -> String {
    a1z26::encode(input)
}

#[wasm_bindgen]
pub fn a1z26_decode(input: &str) -> Result<String, JsValue> {
    a1z26::decode(input).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn morse_encode(input: &str) -> String {
    morse::encode(input)
}

#[wasm_bindgen]
pub fn morse_decode(input: &str) -> Result<String, JsValue> {
    morse::decode(input).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn braille_lookup(bits: u8) -> char {
    braille::lookup(bits)
}

#[wasm_bindgen]
pub fn runic_encode(input: &str) -> String {
    runic::encode(input)
}

#[wasm_bindgen]
pub fn runic_decode(input: &str) -> Result<String, JsValue> {
    runic::decode(input).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn vigenere_encode(input: &str, key: &str) -> Result<String, JsValue> {
    vigenere::encode(input, key).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn vigenere_decode(input: &str, key: &str) -> Result<String, JsValue> {
    vigenere::decode(input, key).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn hex_encode(input: &str) -> String {
    hex_codec::encode(input)
}

#[wasm_bindgen]
pub fn hex_decode(input: &str) -> Result<String, JsValue> {
    hex_codec::decode(input).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn binary_encode(input: &str) -> String {
    binary_codec::encode(input)
}

#[wasm_bindgen]
pub fn binary_decode(input: &str) -> Result<String, JsValue> {
    binary_codec::decode(input).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn rail_fence_encode(input: &str, rails: u8) -> Result<String, JsValue> {
    rail_fence::encode(input, rails).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn rail_fence_decode(input: &str, rails: u8) -> Result<String, JsValue> {
    rail_fence::decode(input, rails).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn rot47_transform(input: &str) -> String {
    rot47::transform(input)
}

#[wasm_bindgen]
pub fn verify_puzzle_solvability(
    prompt: &str,
    cipher: &str,
    answer: &str,
) -> Result<JsValue, JsValue> {
    let result = solvability::verify(prompt, cipher, answer);
    serde_wasm_bindgen::to_value(&result).map_err(|err| JsValue::from_str(&err.to_string()))
}

#[wasm_bindgen]
pub fn zero_width_encode(cover: &str, secret: &str) -> Result<String, JsValue> {
    stego::zero_width_encode(cover, secret).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn zero_width_decode(text: &str) -> Result<String, JsValue> {
    stego::zero_width_decode(text).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn inspect_file_metadata(bytes: &[u8]) -> Result<JsValue, JsValue> {
    let report = stego::inspect_file_metadata(bytes);
    serde_wasm_bindgen::to_value(&report).map_err(|err| JsValue::from_str(&err.to_string()))
}

#[wasm_bindgen]
pub fn dtmf_frequencies(symbol: &str) -> Result<JsValue, JsValue> {
    let tone = dtmf::dtmf_frequencies(symbol).map_err(|err| JsValue::from_str(&err))?;
    serde_wasm_bindgen::to_value(&tone).map_err(|err| JsValue::from_str(&err.to_string()))
}

#[wasm_bindgen]
pub fn dtmf_decode_pairs(pairs_csv: &str) -> Result<String, JsValue> {
    dtmf::dtmf_decode_pairs(pairs_csv).map_err(|err| JsValue::from_str(&err))
}

#[wasm_bindgen]
pub fn verify_nonogram(
    grid_json: &str,
    row_clues_json: &str,
    col_clues_json: &str,
) -> Result<JsValue, JsValue> {
    let check = logic_puzzles::verify_nonogram(grid_json, row_clues_json, col_clues_json)
        .map_err(|err| JsValue::from_str(&err))?;
    serde_wasm_bindgen::to_value(&check).map_err(|err| JsValue::from_str(&err.to_string()))
}

#[wasm_bindgen]
pub fn verify_sudoku(grid_json: &str, box_rows: u8, box_cols: u8) -> Result<JsValue, JsValue> {
    let check = logic_puzzles::verify_sudoku(grid_json, box_rows, box_cols)
        .map_err(|err| JsValue::from_str(&err))?;
    serde_wasm_bindgen::to_value(&check).map_err(|err| JsValue::from_str(&err.to_string()))
}

#[wasm_bindgen]
pub fn check_sliding_puzzle(tiles_json: &str, size: u8) -> Result<JsValue, JsValue> {
    let check = logic_puzzles::check_sliding_puzzle(tiles_json, size)
        .map_err(|err| JsValue::from_str(&err))?;
    serde_wasm_bindgen::to_value(&check).map_err(|err| JsValue::from_str(&err.to_string()))
}

#[wasm_bindgen]
pub fn evaluate_state_machine(
    transitions_json: &str,
    start: &str,
    accept: &str,
    inputs_json: &str,
) -> Result<JsValue, JsValue> {
    let result = logic_puzzles::evaluate_state_machine(transitions_json, start, accept, inputs_json)
        .map_err(|err| JsValue::from_str(&err))?;
    serde_wasm_bindgen::to_value(&result).map_err(|err| JsValue::from_str(&err.to_string()))
}
