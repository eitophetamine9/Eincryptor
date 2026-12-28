pub fn encode(input: &str) -> String {
    let mut words: Vec<String> = Vec::new();
    let mut current: Vec<String> = Vec::new();

    for ch in input.chars() {
        if ch.is_ascii_alphabetic() {
            let value = (ch.to_ascii_uppercase() as u8 - b'A' + 1).to_string();
            current.push(value);
        } else if ch.is_whitespace() && !current.is_empty() {
            words.push(current.join("-"));
            current.clear();
        }
    }

    if !current.is_empty() {
        words.push(current.join("-"));
    }

    words.join(" ")
}

pub fn decode(input: &str) -> Result<String, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }

    let mut words: Vec<String> = Vec::new();
    for raw_word in trimmed.split(['/', '\n']) {
        for spaced_word in raw_word.split_whitespace() {
            let mut decoded_word = String::new();
            for token in spaced_word.split(['-', ',', '.']) {
                if token.is_empty() {
                    continue;
                }
                let num: u8 = token
                    .parse()
                    .map_err(|_| format!("Invalid A1Z26 token: {token}"))?;
                if !(1..=26).contains(&num) {
                    return Err(format!("A1Z26 value out of range (1-26): {num}"));
                }
                decoded_word.push((b'A' + num - 1) as char);
            }
            if !decoded_word.is_empty() {
                words.push(decoded_word);
            }
        }
    }

    Ok(words.join(" "))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_and_decodes_words() {
        let encoded = encode("HELLO WORLD");
        assert_eq!(encoded, "8-5-12-12-15 23-15-18-12-4");
        assert_eq!(decode(&encoded).unwrap(), "HELLO WORLD");
    }

    #[test]
    fn decodes_slash_and_comma_separators() {
        assert_eq!(decode("1,2,3 / 24-25-26").unwrap(), "ABC XYZ");
    }

    #[test]
    fn rejects_out_of_range_values() {
        assert!(decode("0-5-12").is_err());
        assert!(decode("27-1").is_err());
        assert!(decode("8-X-12").is_err());
    }
}
