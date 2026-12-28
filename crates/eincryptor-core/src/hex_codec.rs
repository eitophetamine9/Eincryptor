pub fn encode(input: &str) -> String {
    input
        .as_bytes()
        .iter()
        .map(|b| format!("{b:02X}"))
        .collect::<Vec<String>>()
        .join(" ")
}

pub fn decode(input: &str) -> Result<String, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }

    let cleaned: String = trimmed
        .replace("0x", "")
        .replace("0X", "")
        .chars()
        .filter(|ch| !ch.is_whitespace() && *ch != ':' && *ch != '-')
        .collect();

    if cleaned.is_empty() {
        return Err("No hexadecimal digits found".to_string());
    }
    if cleaned.len() % 2 != 0 {
        return Err("Hexadecimal input must have an even number of hex digits".to_string());
    }

    let mut bytes = Vec::with_capacity(cleaned.len() / 2);
    let raw = cleaned.as_bytes();
    for pair in raw.chunks_exact(2) {
        let hex_str = std::str::from_utf8(pair).map_err(|_| "Invalid hex sequence".to_string())?;
        let byte = u8::from_str_radix(hex_str, 16)
            .map_err(|_| format!("Invalid hexadecimal byte: {hex_str}"))?;
        bytes.push(byte);
    }

    String::from_utf8(bytes).map_err(|_| "Decoded hex bytes are not valid UTF-8".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrips_hex_utf8() {
        let encoded = encode("ARG 42");
        assert_eq!(encoded, "41 52 47 20 34 32");
        assert_eq!(decode(&encoded).unwrap(), "ARG 42");
        assert_eq!(decode("0x48:0x49").unwrap(), "HI");
    }

    #[test]
    fn rejects_odd_or_invalid_hex() {
        assert!(decode("415").is_err());
        assert!(decode("ZZ").is_err());
        assert!(decode("---").is_err());
    }
}
