pub fn encode(input: &str) -> String {
    let chars: Vec<char> = input.chars().collect();
    let mut output = String::with_capacity(input.len());
    let mut i = 0;

    while i < chars.len() {
        let current = chars[i].to_ascii_uppercase();
        if i + 1 < chars.len() {
            let next = chars[i + 1].to_ascii_uppercase();
            if current == 'T' && next == 'H' {
                output.push('ᚦ');
                i += 2;
                continue;
            }
            if current == 'N' && next == 'G' {
                output.push('ᛜ');
                i += 2;
                continue;
            }
        }

        let mapped = match current {
            'F' => 'ᚠ',
            'U' => 'ᚢ',
            'A' => 'ᚨ',
            'R' => 'ᚱ',
            'K' | 'C' | 'Q' => 'ᚲ',
            'G' => 'ᚷ',
            'W' | 'V' => 'ᚹ',
            'H' => 'ᚺ',
            'N' => 'ᚾ',
            'I' => 'ᛁ',
            'J' | 'Y' => 'ᛃ',
            'P' => 'ᛈ',
            'Z' | 'X' => 'ᛉ',
            'S' => 'ᛊ',
            'T' => 'ᛏ',
            'B' => 'ᛒ',
            'E' => 'ᛖ',
            'M' => 'ᛗ',
            'L' => 'ᛚ',
            'D' => 'ᛞ',
            'O' => 'ᛟ',
            _ => chars[i],
        };
        output.push(mapped);
        i += 1;
    }

    output
}

pub fn decode(input: &str) -> Result<String, String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return Ok(String::new());
    }

    let mut output = String::with_capacity(trimmed.len());
    let mut found_rune = false;

    for ch in trimmed.chars() {
        match ch {
            'ᚠ' => {
                found_rune = true;
                output.push('F');
            }
            'ᚢ' => {
                found_rune = true;
                output.push('U');
            }
            'ᚦ' => {
                found_rune = true;
                output.push_str("TH");
            }
            'ᚨ' => {
                found_rune = true;
                output.push('A');
            }
            'ᚱ' => {
                found_rune = true;
                output.push('R');
            }
            'ᚲ' => {
                found_rune = true;
                output.push('K');
            }
            'ᚷ' => {
                found_rune = true;
                output.push('G');
            }
            'ᚹ' => {
                found_rune = true;
                output.push('W');
            }
            'ᚺ' | 'ᚻ' => {
                found_rune = true;
                output.push('H');
            }
            'ᚾ' => {
                found_rune = true;
                output.push('N');
            }
            'ᛁ' => {
                found_rune = true;
                output.push('I');
            }
            'ᛃ' => {
                found_rune = true;
                output.push('J');
            }
            'ᛇ' => {
                found_rune = true;
                output.push_str("EI");
            }
            'ᛈ' => {
                found_rune = true;
                output.push('P');
            }
            'ᛉ' => {
                found_rune = true;
                output.push('Z');
            }
            'ᛊ' | 'ᛋ' => {
                found_rune = true;
                output.push('S');
            }
            'ᛏ' => {
                found_rune = true;
                output.push('T');
            }
            'ᛒ' => {
                found_rune = true;
                output.push('B');
            }
            'ᛖ' => {
                found_rune = true;
                output.push('E');
            }
            'ᛗ' => {
                found_rune = true;
                output.push('M');
            }
            'ᛚ' => {
                found_rune = true;
                output.push('L');
            }
            'ᛜ' | 'ᛝ' => {
                found_rune = true;
                output.push_str("NG");
            }
            'ᛞ' => {
                found_rune = true;
                output.push('D');
            }
            'ᛟ' => {
                found_rune = true;
                output.push('O');
            }
            c if c.is_whitespace() || c.is_ascii_punctuation() || c.is_ascii_digit() => {
                output.push(c);
            }
            other => {
                return Err(format!("Unsupported Elder Futhark symbol: {other}"));
            }
        }
    }

    if !found_rune {
        return Err("No Elder Futhark runes found in input".to_string());
    }

    Ok(output)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_and_decodes_elder_futhark_with_digraphs() {
        let runes = encode("THING RUNE");
        assert_eq!(runes, "ᚦᛁᛜ ᚱᚢᚾᛖ");
        assert_eq!(decode(&runes).unwrap(), "THING RUNE");
    }

    #[test]
    fn rejects_non_runic_text_on_decode() {
        assert!(decode("HELLO").is_err());
        assert!(decode("12345").is_err());
    }
}
