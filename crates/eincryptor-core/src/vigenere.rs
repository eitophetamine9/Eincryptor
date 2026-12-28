fn extract_shifts(key: &str) -> Result<Vec<u8>, String> {
    let shifts: Vec<u8> = key
        .chars()
        .filter(|ch| ch.is_ascii_alphabetic())
        .map(|ch| ch.to_ascii_uppercase() as u8 - b'A')
        .collect();
    if shifts.is_empty() {
        return Err("Vigenere key must contain at least one ASCII letter (A-Z)".to_string());
    }
    Ok(shifts)
}

pub fn encode(input: &str, key: &str) -> Result<String, String> {
    let shifts = extract_shifts(key)?;
    let mut key_idx = 0usize;
    let output = input
        .chars()
        .map(|ch| match ch {
            'A'..='Z' => {
                let shift = shifts[key_idx % shifts.len()];
                key_idx += 1;
                (b'A' + (ch as u8 - b'A' + shift) % 26) as char
            }
            'a'..='z' => {
                let shift = shifts[key_idx % shifts.len()];
                key_idx += 1;
                (b'a' + (ch as u8 - b'a' + shift) % 26) as char
            }
            _ => ch,
        })
        .collect();
    Ok(output)
}

pub fn decode(input: &str, key: &str) -> Result<String, String> {
    let shifts = extract_shifts(key)?;
    let mut key_idx = 0usize;
    let output = input
        .chars()
        .map(|ch| match ch {
            'A'..='Z' => {
                let shift = shifts[key_idx % shifts.len()];
                key_idx += 1;
                (b'A' + (ch as u8 - b'A' + 26 - shift) % 26) as char
            }
            'a'..='z' => {
                let shift = shifts[key_idx % shifts.len()];
                key_idx += 1;
                (b'a' + (ch as u8 - b'a' + 26 - shift) % 26) as char
            }
            _ => ch,
        })
        .collect();
    Ok(output)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrips_vigenere_preserving_case_and_punctuation() {
        let encoded = encode("Attack at Dawn!", "LEMON").unwrap();
        assert_eq!(encoded, "Lxfopv ef Rnhr!");
        assert_eq!(decode(&encoded, "LEMON").unwrap(), "Attack at Dawn!");
    }

    #[test]
    fn rejects_empty_or_numeric_key() {
        assert!(encode("HELLO", "").is_err());
        assert!(decode("HELLO", "12345").is_err());
    }
}
