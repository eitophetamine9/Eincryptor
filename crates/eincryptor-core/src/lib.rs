pub mod a1z26;
pub mod atbash;
pub mod base64_codec;
pub mod braille;
pub mod caesar;
pub mod morse;
pub mod solvability;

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
pub fn verify_puzzle_solvability(
    prompt: &str,
    cipher: &str,
    answer: &str,
) -> Result<JsValue, JsValue> {
    let result = solvability::verify(prompt, cipher, answer);
    serde_wasm_bindgen::to_value(&result).map_err(|err| JsValue::from_str(&err.to_string()))
}
