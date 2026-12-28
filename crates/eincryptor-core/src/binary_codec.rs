pub fn encode(input: &str) -> String {
    input
        .as_bytes()
        .iter()
        .map(|b| format!("{b:08b}"))
        .collect::<Vec<String>>()
        .join(" ")
}

pub fn decode(input: &str) -> Result<String, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }

    let bits: String = trimmed.chars().filter(|ch| !ch.is_whitespace()).collect();
    if bits.is_empty() {
        return Err("No binary bits found".to_string());
    }
    if !bits.bytes().all(|b| b == b'0' || b == b'1') {
        return Err("Binary input may only contain 0, 1, and spaces".to_string());
    }
    if bits.len() % 8 != 0 {
        return Err("Binary bit length must be a multiple of 8".to_string());
    }

    let mut bytes = Vec::with_capacity(bits.len() / 8);
    for octet in bits.as_bytes().chunks_exact(8) {
        let s = std::str::from_utf8(octet).map_err(|_| "Invalid binary octet".to_string())?;
        let byte = u8::from_str_radix(s, 2).map_err(|_| format!("Invalid binary octet: {s}"))?;
        bytes.push(byte);
    }

    String::from_utf8(bytes).map_err(|_| "Decoded binary bytes are not valid UTF-8".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrips_binary_ascii() {
        let encoded = encode("HI");
        assert_eq!(encoded, "01001000 01001001");
        assert_eq!(decode(&encoded).unwrap(), "HI");
    }

    #[test]
    fn rejects_invalid_binary_inputs() {
        assert!(decode("0101").is_err());
        assert!(decode("01001002").is_err());
    }
}
