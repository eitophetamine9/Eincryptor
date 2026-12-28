use serde::{Deserialize, Serialize};

use crate::{
    a1z26, atbash, base64_codec, binary_codec, braille, caesar, hex_codec, morse, rail_fence,
    rot47, runic,
};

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
        .to_uppercase()
}

fn normalize_loose(value: &str) -> String {
    value
        .chars()
        .filter(|ch| ch.is_alphanumeric() || ch.is_whitespace() || !ch.is_ascii())
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<&str>>()
        .join(" ")
        .to_uppercase()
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
    let loose_decoded = normalize_loose(decoded);
    let loose_expected = normalize_loose(expected);
    !loose_expected.is_empty() && loose_decoded == loose_expected
}

fn has_ascii_letter(value: &str) -> bool {
    value.chars().any(|ch| ch.is_ascii_alphabetic())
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
        for (idx, ch) in line.char_indices() {
            if ch == ':' {
                push_unique(&line[idx + 1..]);
            }
        }
    }

    for delimiter in ['"', '`'] {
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

    let chars: Vec<char> = trimmed.chars().collect();
    let mut single_start: Option<usize> = None;
    for i in 0..chars.len() {
        if chars[i] != '\'' {
            continue;
        }
        let prev_is_alnum = i > 0 && chars[i - 1].is_alphanumeric();
        let next_is_alnum = i + 1 < chars.len() && chars[i + 1].is_alphanumeric();
        if prev_is_alnum && next_is_alnum {
            continue;
        }
        match single_start {
            None => single_start = Some(i + 1),
            Some(start) => {
                let span: String = chars[start..i].iter().collect();
                push_unique(&span);
                single_start = None;
            }
        }
    }

    candidates
}

fn try_caesar(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if !has_ascii_letter(candidate) {
            continue;
        }
        for shift in 1..=25u8 {
            if let Ok(decoded) = caesar::decode(candidate, shift) {
                if decoded != *candidate && answers_match(&decoded, expected) {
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
        if !has_ascii_letter(candidate) {
            continue;
        }
        let decoded = atbash::transform(candidate);
        if decoded != *candidate && answers_match(&decoded, expected) {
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

fn try_runic(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if let Ok(decoded) = runic::decode(candidate) {
            if answers_match(&decoded, expected) {
                return Some(SolvabilityResult {
                    solvable: true,
                    matched_cipher: "runic".to_string(),
                    detected_shift: None,
                    normalized_decoded: normalize(&decoded),
                    normalized_answer: norm_answer,
                    reasoning: "Deterministic Elder Futhark runic decode matched the target answer."
                        .to_string(),
                });
            }
        }
    }
    None
}

fn try_hex(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if let Ok(decoded) = hex_codec::decode(candidate) {
            if answers_match(&decoded, expected) {
                return Some(SolvabilityResult {
                    solvable: true,
                    matched_cipher: "hex".to_string(),
                    detected_shift: None,
                    normalized_decoded: normalize(&decoded),
                    normalized_answer: norm_answer,
                    reasoning: "Deterministic hexadecimal decode matched the target answer."
                        .to_string(),
                });
            }
        }
    }
    None
}

fn try_binary(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if let Ok(decoded) = binary_codec::decode(candidate) {
            if answers_match(&decoded, expected) {
                return Some(SolvabilityResult {
                    solvable: true,
                    matched_cipher: "binary".to_string(),
                    detected_shift: None,
                    normalized_decoded: normalize(&decoded),
                    normalized_answer: norm_answer,
                    reasoning: "Deterministic 8-bit binary decode matched the target answer."
                        .to_string(),
                });
            }
        }
    }
    None
}

fn try_rot47(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if normalize(candidate) == norm_answer {
            continue;
        }
        let decoded = rot47::transform(candidate);
        if decoded != *candidate && normalize(&decoded) == norm_answer {
            return Some(SolvabilityResult {
                solvable: true,
                matched_cipher: "rot47".to_string(),
                detected_shift: None,
                normalized_decoded: normalize(&decoded),
                normalized_answer: norm_answer,
                reasoning: "Deterministic ROT47 transform matched the target answer.".to_string(),
            });
        }
    }
    None
}

fn try_rail_fence(candidates: &[String], expected: &str) -> Option<SolvabilityResult> {
    let norm_answer = normalize(expected);
    for candidate in candidates {
        if candidate.chars().count() < 3 || answers_match(candidate, expected) {
            continue;
        }
        let compact_candidate: String = candidate
            .chars()
            .filter(|ch| ch.is_alphanumeric())
            .map(|ch| ch.to_ascii_uppercase())
            .collect();
        for rails in 2..=10u8 {
            if let Ok(decoded) = rail_fence::decode(candidate, rails) {
                let compact_decoded: String = decoded
                    .chars()
                    .filter(|ch| ch.is_alphanumeric())
                    .map(|ch| ch.to_ascii_uppercase())
                    .collect();
                if decoded != *candidate
                    && compact_decoded != compact_candidate
                    && answers_match(&decoded, expected)
                {
                    return Some(SolvabilityResult {
                        solvable: true,
                        matched_cipher: "railfence".to_string(),
                        detected_shift: None,
                        normalized_decoded: normalize(&decoded),
                        normalized_answer: norm_answer,
                        reasoning: format!(
                            "Deterministic Rail Fence decode with {rails} rails matched the target answer."
                        ),
                    });
                }
            }
        }
    }
    None
}

pub fn verify(prompt: &str, cipher: &str, answer: &str) -> SolvabilityResult {
    let norm_answer = normalize(answer);
    let cipher_key = cipher.trim().to_ascii_lowercase();
    let canonical_cipher = if cipher_key.is_empty() {
        "auto".to_string()
    } else {
        cipher_key.clone()
    };
    let candidates = extract_candidates(prompt);

    if candidates.is_empty() || norm_answer.is_empty() {
        return SolvabilityResult {
            solvable: false,
            matched_cipher: canonical_cipher,
            detected_shift: None,
            normalized_decoded: String::new(),
            normalized_answer: norm_answer,
            reasoning: "Prompt and expected answer must both be non-empty.".to_string(),
        };
    }

    let matched = match canonical_cipher.as_str() {
        "caesar" => try_caesar(&candidates, answer),
        "atbash" => try_atbash(&candidates, answer),
        "base64" => try_base64(&candidates, answer),
        "a1z26" => try_a1z26(&candidates, answer),
        "morse" => try_morse(&candidates, answer),
        "braille" => try_braille(&candidates, answer),
        "runic" => try_runic(&candidates, answer),
        "hex" => try_hex(&candidates, answer),
        "binary" => try_binary(&candidates, answer),
        "rot47" => try_rot47(&candidates, answer),
        "railfence" => try_rail_fence(&candidates, answer),
        "auto" => try_runic(&candidates, answer)
            .or_else(|| try_binary(&candidates, answer))
            .or_else(|| try_hex(&candidates, answer))
            .or_else(|| try_base64(&candidates, answer))
            .or_else(|| try_morse(&candidates, answer))
            .or_else(|| try_a1z26(&candidates, answer))
            .or_else(|| try_braille(&candidates, answer))
            .or_else(|| try_atbash(&candidates, answer))
            .or_else(|| try_caesar(&candidates, answer))
            .or_else(|| try_rot47(&candidates, answer))
            .or_else(|| try_rail_fence(&candidates, answer)),
        _ => None,
    };

    match matched {
        Some(result) => result,
        None => SolvabilityResult {
            solvable: false,
            matched_cipher: canonical_cipher.clone(),
            detected_shift: None,
            normalized_decoded: String::new(),
            normalized_answer: norm_answer,
            reasoning: format!(
                "No deterministic {canonical_cipher} decode of the puzzle ciphertext produced the expected answer."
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
    fn extracts_ciphertext_after_multiple_colons_and_contractions() {
        let colon_res = verify(
            "Time 12:30 - Ciphertext: KHOOR ZRUOG",
            "caesar",
            "HELLO WORLD",
        );
        assert!(colon_res.solvable);
        assert_eq!(colon_res.detected_shift, Some(3));

        let quote_res = verify(
            "Don't miss 'KHOOR ZRUOG' today",
            "caesar",
            "HELLO WORLD",
        );
        assert!(quote_res.solvable);
        assert_eq!(quote_res.detected_shift, Some(3));
    }

    #[test]
    fn rejects_numeric_only_and_non_ascii_false_positives() {
        assert!(!verify("12345", "caesar", "12345").solvable);
        assert!(!verify("12345", "atbash", "12345").solvable);
        assert!(!verify("X", "atbash", "C🚀").solvable);
        assert!(!verify("HELLO!", "auto", "HELLO").solvable);
        assert!(!verify("A B", "auto", "AB").solvable);
        assert!(!verify("123", "auto", "AB").solvable);
        assert!(!verify("480x49", "auto", "HI").solvable);

        let empty_res = verify("", "", "");
        assert!(!empty_res.solvable);
        assert_eq!(empty_res.matched_cipher, "auto");
    }

    #[test]
    fn verifies_auto_detected_runic_hex_binary_railfence_and_rot47() {
        let runic_res = verify("Stone tablet: ᚦᛁᛜ ᚱᚢᚾᛖ", "auto", "THING RUNE");
        assert!(runic_res.solvable);
        assert_eq!(runic_res.matched_cipher, "runic");

        let hex_res = verify("Dump: 48 45 4C 4C 4F", "auto", "HELLO");
        assert!(hex_res.solvable);
        assert_eq!(hex_res.matched_cipher, "hex");

        let bin_res = verify("01001000 01001001", "auto", "HI");
        assert!(bin_res.solvable);
        assert_eq!(bin_res.matched_cipher, "binary");

        let rail_res = verify("WECRLTEERDSOEEFEAOCAIVDEN", "auto", "WEAREDISCOVEREDFLEEATONCE");
        assert!(rail_res.solvable);
        assert_eq!(rail_res.matched_cipher, "railfence");

        let rot_res = verify("t:?4CJAE@C", "rot47", "Eincryptor");
        assert!(rot_res.solvable);
        assert_eq!(rot_res.matched_cipher, "rot47");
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
