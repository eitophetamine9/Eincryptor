const MORSE_TABLE: &[(char, &str)] = &[
    ('A', ".-"),
    ('B', "-..."),
    ('C', "-.-."),
    ('D', "-.."),
    ('E', "."),
    ('F', "..-."),
    ('G', "--."),
    ('H', "...."),
    ('I', ".."),
    ('J', ".---"),
    ('K', "-.-"),
    ('L', ".-.."),
    ('M', "--"),
    ('N', "-."),
    ('O', "---"),
    ('P', ".--."),
    ('Q', "--.-"),
    ('R', ".-."),
    ('S', "..."),
    ('T', "-"),
    ('U', "..-"),
    ('V', "...-"),
    ('W', ".--"),
    ('X', "-..-"),
    ('Y', "-.--"),
    ('Z', "--.."),
    ('0', "-----"),
    ('1', ".----"),
    ('2', "..---"),
    ('3', "...--"),
    ('4', "....-"),
    ('5', "....."),
    ('6', "-...."),
    ('7', "--..."),
    ('8', "---.."),
    ('9', "----."),
    ('.', ".-.-.-"),
    (',', "--..--"),
    ('?', "..--.."),
    ('\'', ".----."),
    ('!', "-.-.--"),
    ('/', "-..-."),
    ('(', "-.--."),
    (')', "-.--.-"),
    ('&', ".-..."),
    (':', "---..."),
    (';', "-.-.-."),
    ('=', "-...-"),
    ('+', ".-.-."),
    ('-', "-....-"),
    ('_', "..--.-"),
    ('"', ".-..-."),
    ('$', "...-..-"),
    ('@', ".--.-."),
];

pub fn encode(input: &str) -> String {
    let mut words: Vec<String> = Vec::new();
    let mut current: Vec<&str> = Vec::new();

    for ch in input.chars() {
        if ch.is_whitespace() {
            if !current.is_empty() {
                words.push(current.join(" "));
                current.clear();
            }
            continue;
        }
        let upper = ch.to_ascii_uppercase();
        if let Some((_, code)) = MORSE_TABLE.iter().find(|(c, _)| *c == upper) {
            current.push(code);
        }
    }

    if !current.is_empty() {
        words.push(current.join(" "));
    }

    words.join(" / ")
}

pub fn decode(input: &str) -> Result<String, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }

    let normalized = trimmed
        .replace('•', ".")
        .replace('·', ".")
        .replace('–', "-")
        .replace('—', "-")
        .replace("   ", " / ");

    let mut words: Vec<String> = Vec::new();
    for raw_word in normalized.split('/') {
        let mut word = String::new();
        for token in raw_word.split_whitespace() {
            let ch = MORSE_TABLE
                .iter()
                .find(|(_, code)| *code == token)
                .map(|(c, _)| *c)
                .ok_or_else(|| format!("Unknown Morse sequence: {token}"))?;
            word.push(ch);
        }
        if !word.is_empty() {
            words.push(word);
        }
    }

    if words.is_empty() {
        return Err("No valid Morse code symbols found".to_string());
    }

    Ok(words.join(" "))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_and_decodes_sos_and_phrases() {
        let encoded = encode("SOS ARG");
        assert_eq!(encoded, "... --- ... / .- .-. --.");
        assert_eq!(decode(&encoded).unwrap(), "SOS ARG");
    }

    #[test]
    fn decodes_triple_space_word_break() {
        assert_eq!(decode(".... ..   - .... . .-. .").unwrap(), "HI THERE");
    }

    #[test]
    fn rejects_invalid_and_delimiter_only_morse() {
        assert!(decode("........").is_err());
        assert!(decode("/").is_err());
        assert!(decode(" / / ").is_err());
    }
}
