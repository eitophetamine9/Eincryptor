use serde::{Deserialize, Serialize};

use crate::{a1z26, atbash, base64_codec, braille, caesar, morse};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SolvabilityResult {
    pub solvable: bool,
    pub matched_cipher: String,
    pub detected_shift: Option<u8>,
    pub normalized_decoded: String,
    pub normalized_answer: String,
    pub reasoning: String,
}

fn normalize(value: &str) -> String {
    value
        .split_whitespace()
        .collect::<Vec<&str>>()
        .join(" ")
        .to_ascii_uppercase()
}

fn normalize_alnum(value: &str) -> String {
    value
        .chars()
        .filter(|ch| ch.is_ascii_alphanumeric() || ch.is_whitespace())
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<&str>>()
        .join(" ")
        .to_ascii_uppercase()
}

fn answers_match(decoded: &str, expected: &str) -> bool {
    let norm_decoded = normalize(decoded);
    let norm_expected = normalize(expected);
    if norm_expected.is_empty() {
        return false;
    }
    if norm_decoded == norm_expected {
        return true;
    }
    let alnum_decoded = normalize_alnum(decoded);
    let alnum_expected = normalize_alnum(expected);
    !alnum_expected.is_empty() && alnum_decoded == alnum_expected
}

fn extract_candidates(prompt: &str) -> Vec<String> {
    let mut candidates: Vec<String> = Vec::new();
    let trimmed = prompt.trim();
    if trimmed.is_empty() {
        return candidates;
    }

    let mut push_unique = |s: &str| {
        let cleaned = s.trim();
        if !cleaned.is_empty() && !candidates.iter().any(|c| c == cleaned) {
            candidates.push(cleaned.to_string());
        }
    };

    push_unique(trimmed);

    for line in trimmed.lines() {
        push_unique(line);
        if let Some((_, after_colon)) = line.split_once(':') {
            push_unique(after_colon);
        }
    }

    for delimiter in ['"', '\'', '`'] {
        let mut inside = false;
        let mut buf = String::new();
        for ch in trimmed.chars() {
            if ch == delimiter {
                if inside {
                    push_unique(&buf);
                    buf.clear();
                }
                inside = !inside;
            } else if inside {
                buf.push(ch);
            }
        }
    }

    candidates
}

fn try_caesar(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        for shift in 1..=25u8 {
            if let Ok(decoded) = caesar::decode(candidate, shift) {
                if answers_match(&decoded, expected) {
                    return Some(SolvabilityResult {
                        solvable: true,
                        matched_cipher: "caesar".to_string(),
                        detected_shift: Some(shift),
                        normalized_decoded: normalize(&decoded),
                        normalized_answer: norm_answer,
                        reasoning: format!(
                            "Deterministic Caesar decode with shift {shift} matched the target answer."
                        ),
                    });
                }
            }
        }
    }
    None
}

fn try_atbash(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        let decoded = atbash::transform(candidate);
        if answers_match(&decoded, expected) {
            return Some(SolvabilityResult {
                solvable: true,
                matched_cipher: "atbash".to_string(),
                detected_shift: None,
                normalized_decoded: normalize(&decoded),
                normalized_answer: norm_answer,
                reasoning: "Deterministic Atbash transform matched the target answer.".to_string(),
            });
        }
    }
    None
}

fn try_base64(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if let Ok(decoded) = base64_codec::decode(candidate) {
            if answers_match(&decoded, expected) {
                return Some(SolvabilityResult {
                    solvable: true,
                    matched_cipher: "base64".to_string(),
                    detected_shift: None,
                    normalized_decoded: normalize(&decoded),
                    normalized_answer: norm_answer,
                    reasoning: "Deterministic Base64 decode matched the target answer.".to_string(),
                });
            }
        }
    }
    None
}

fn try_a1z26(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if let Ok(decoded) = a1z26::decode(candidate) {
            if answers_match(&decoded, expected) {
                return Some(SolvabilityResult {
                    solvable: true,
                    matched_cipher: "a1z26".to_string(),
                    detected_shift: None,
                    normalized_decoded: normalize(&decoded),
                    normalized_answer: norm_answer,
                    reasoning: "Deterministic A1Z26 decode matched the target answer.".to_string(),
                });
            }
        }
    }
    None
}

fn try_morse(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if let Ok(decoded) = morse::decode(candidate) {
            if answers_match(&decoded, expected) {
                return Some(SolvabilityResult {
                    solvable: true,
                    matched_cipher: "morse".to_string(),
                    detected_shift: None,
                    normalized_decoded: normalize(&decoded),
                    normalized_answer: norm_answer,
                    reasoning: "Deterministic Morse decode matched the target answer.".to_string(),
                });
            }
        }
    }
    None
}

fn try_braille(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if let Ok(decoded) = braille::decode_unicode(candidate) {
            if answers_match(&decoded, expected) {
                return Some(SolvabilityResult {
                    solvable: true,
                    matched_cipher: "braille".to_string(),
                    detected_shift: None,
                    normalized_decoded: normalize(&decoded),
                    normalized_answer: norm_answer,
                    reasoning: "Deterministic 6-dot Braille decode matched the target answer."
                        .to_string(),
                });
            }
        }
    }
    None
}

pub fn verify(prompt: &str, cipher: &str, answer: &str) -> SolvabilityResult {
    let norm_answer = normalize(answer);
    let cipher_key = cipher.trim().to_ascii_lowercase();
    let candidates = extract_candidates(prompt);

    if candidates.is_empty() || norm_answer.is_empty() {
        return SolvabilityResult {
            solvable: false,
            matched_cipher: cipher_key,
            detected_shift: None,
            normalized_decoded: String::new(),
            normalized_answer: norm_answer,
            reasoning: "Prompt and expected answer must both be non-empty.".to_string(),
        };
    }

    let matched = match cipher_key.as_str() {
        "caesar" => try_caesar(&candidates, answer),
        "atbash" => try_atbash(&candidates, answer),
        "base64" => try_base64(&candidates, answer),
        "a1z26" => try_a1z26(&candidates, answer),
        "morse" => try_morse(&candidates, answer),
        "braille" => try_braille(&candidates, answer),
        "auto" | "" => try_base64(&candidates, answer)
            .or_else(|| try_morse(&candidates, answer))
            .or_else(|| try_a1z26(&candidates, answer))
            .or_else(|| try_braille(&candidates, answer))
            .or_else(|| try_atbash(&candidates, answer))
            .or_else(|| try_caesar(&candidates, answer)),
        _ => None,
    };

    match matched {
        Some(result) => result,
        None => SolvabilityResult {
            solvable: false,
            matched_cipher: if cipher_key.is_empty() {
                "auto".to_string()
            } else {
                cipher_key.clone()
            },
            detected_shift: None,
            normalized_decoded: String::new(),
            normalized_answer: norm_answer,
            reasoning: format!(
                "No deterministic {cipher_label} decode of the puzzle ciphertext produced the expected answer.",
                cipher_label = if cipher_key.is_empty() { "cipher" } else { &cipher_key }
            ),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn verifies_caesar_puzzle_with_embedded_ciphertext() {
        let res = verify("Intercepted transmission: KHOOR ZRUOG", "caesar", "hello world");
        assert!(res.solvable);
        assert_eq!(res.matched_cipher, "caesar");
        assert_eq!(res.detected_shift, Some(3));
    }

    #[test]
    fn verifies_auto_detected_morse_and_base64() {
        let morse_res = verify("Beacon: `... --- ...`", "auto", "SOS");
        assert!(morse_res.solvable);
        assert_eq!(morse_res.matched_cipher, "morse");

        let b64_res = verify("T0JTSURJQU4=", "auto", "OBSIDIAN");
        assert!(b64_res.solvable);
        assert_eq!(b64_res.matched_cipher, "base64");
    }

    #[test]
    fn flags_unsolvable_mismatch() {
        let res = verify("KHOOR", "caesar", "WRONG");
        assert!(!res.solvable);
        assert_eq!(res.detected_shift, None);
    }
}
