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

    let mut bytes: Vec<u8> = Vec::new();
    for segment in trimmed.split_whitespace() {
        for token in segment.split([':', '-']) {
            if token.is_empty() {
                return Err(format!("Malformed hexadecimal delimiter in: {segment}"));
            }
            let hex_part = token
                .strip_prefix("0x")
                .or_else(|| token.strip_prefix("0X"))
                .unwrap_or(token);
            if hex_part.is_empty() {
                return Err(format!("Bare 0x prefix without hex digits: {token}"));
            }
            if hex_part.len() % 2 != 0 {
                return Err(format!(
                    "Hexadecimal token must have an even number of hex digits: {token}"
                ));
            }
            if !hex_part.bytes().all(|b| b.is_ascii_hexdigit()) {
                return Err(format!("Invalid hexadecimal token: {token}"));
            }
            for pair in hex_part.as_bytes().chunks_exact(2) {
                let hex_str =
                    std::str::from_utf8(pair).map_err(|_| "Invalid hex sequence".to_string())?;
                let byte = u8::from_str_radix(hex_str, 16)
                    .map_err(|_| format!("Invalid hexadecimal byte: {hex_str}"))?;
                bytes.push(byte);
            }
        }
    }

    if bytes.is_empty() {
        return Err("No hexadecimal digits found".to_string());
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
        assert_eq!(decode("48-49").unwrap(), "HI");
        assert_eq!(decode("0x4849").unwrap(), "HI");
    }

    #[test]
    fn rejects_odd_malformed_or_spliced_hex() {
        assert!(decode("415").is_err());
        assert!(decode("ZZ").is_err());
        assert!(decode("---").is_err());
        assert!(decode("480x49").is_err());
        assert!(decode("40x1").is_err());
        assert!(decode("48 0x").is_err());
        assert!(decode("0x0x48").is_err());
        assert!(decode("4-1").is_err());
        assert!(decode("48--49").is_err());
    }
}
