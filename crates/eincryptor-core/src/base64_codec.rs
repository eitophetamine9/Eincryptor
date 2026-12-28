use base64::engine::general_purpose::STANDARD;
use base64::Engine;

pub fn encode(input: &str) -> String {
    STANDARD.encode(input.as_bytes())
}

pub fn decode(input: &str) -> Result<String, String> {
    let compact: String = input.chars().filter(|ch| !ch.is_whitespace()).collect();
    let bytes = STANDARD
        .decode(compact.as_bytes())
        .map_err(|_| "Invalid Base64 input".to_string())?;
    String::from_utf8(bytes).map_err(|_| "Decoded Base64 bytes are not valid UTF-8".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrips_utf8_text() {
        let encoded = encode("OBSIDIAN RACCOON");
        assert_eq!(encoded, "T0JTSURJQU4gUkFDQ09PTg==");
        assert_eq!(decode(&encoded).unwrap(), "OBSIDIAN RACCOON");
    }

    #[test]
    fn rejects_corrupted_base64() {
        assert!(decode("%%%invalid%%%").is_err());
    }
}
