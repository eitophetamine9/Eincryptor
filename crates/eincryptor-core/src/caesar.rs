pub fn encode(input: &str, shift: u8) -> Result<String, String> {
    if !(1..=25).contains(&shift) {
        return Err("Caesar shift must be between 1 and 25".to_string());
    }
    Ok(shift_text(input, shift))
}

pub fn decode(input: &str, shift: u8) -> Result<String, String> {
    if !(1..=25).contains(&shift) {
        return Err("Caesar shift must be between 1 and 25".to_string());
    }
    Ok(shift_text(input, 26 - shift))
}

fn shift_text(input: &str, delta: u8) -> String {
    input
        .chars()
        .map(|ch| match ch {
            'A'..='Z' => {
                let offset = (ch as u8 - b'A' + delta) % 26;
                (b'A' + offset) as char
            }
            'a'..='z' => {
                let offset = (ch as u8 - b'a' + delta) % 26;
                (b'a' + offset) as char
            }
            _ => ch,
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_and_decodes_preserving_case_and_punctuation() {
        let encoded = encode("Hello, ARG 2026!", 3).unwrap();
        assert_eq!(encoded, "Khoor, DUJ 2026!");
        assert_eq!(decode(&encoded, 3).unwrap(), "Hello, ARG 2026!");
    }

    #[test]
    fn rejects_invalid_shifts() {
        assert!(encode("ABC", 0).is_err());
        assert!(encode("ABC", 26).is_err());
        assert!(decode("ABC", 0).is_err());
        assert!(decode("ABC", 26).is_err());
    }
}
