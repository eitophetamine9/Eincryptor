pub fn lookup(bits: u8) -> char {
    match bits {
        0x00 => ' ',
        0x01 => 'A',
        0x03 => 'B',
        0x09 => 'C',
        0x19 => 'D',
        0x11 => 'E',
        0x0B => 'F',
        0x1B => 'G',
        0x13 => 'H',
        0x0A => 'I',
        0x1A => 'J',
        0x05 => 'K',
        0x07 => 'L',
        0x0D => 'M',
        0x1D => 'N',
        0x15 => 'O',
        0x0F => 'P',
        0x1F => 'Q',
        0x17 => 'R',
        0x0E => 'S',
        0x1E => 'T',
        0x25 => 'U',
        0x27 => 'V',
        0x3A => 'W',
        0x2D => 'X',
        0x3D => 'Y',
        0x35 => 'Z',
        0x02 => ',',
        0x06 => ';',
        0x12 => ':',
        0x32 => '.',
        0x16 => '!',
        0x26 => '?',
        0x24 => '-',
        0x04 => '\'',
        0x3C => '#',
        _ => '\u{FFFD}',
    }
}

pub fn decode_unicode(input: &str) -> Result<String, String> {
    let mut output = String::new();
    let mut found_braille = false;

    for ch in input.chars() {
        if ('\u{2800}'..='\u{283F}').contains(&ch) {
            found_braille = true;
            let bits = (ch as u32 - 0x2800) as u8;
            let mapped = lookup(bits);
            if mapped == '\u{FFFD}' {
                return Err(format!("Unmapped 6-dot Braille cell: 0x{bits:02X}"));
            }
            output.push(mapped);
        } else if ch.is_whitespace() {
            output.push(' ');
        } else {
            return Err(format!("Non-Braille character encountered: {ch}"));
        }
    }

    if !found_braille {
        return Err("No Braille cells found".to_string());
    }

    Ok(output)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_grade1_alphabet_bits() {
        assert_eq!(lookup(0x01), 'A');
        assert_eq!(lookup(0x03), 'B');
        assert_eq!(lookup(0x09), 'C');
        assert_eq!(lookup(0x3A), 'W');
        assert_eq!(lookup(0x35), 'Z');
        assert_eq!(lookup(0x00), ' ');
    }

    #[test]
    fn returns_replacement_char_for_unmapped_and_out_of_range_bits() {
        assert_eq!(lookup(0x3F), '\u{FFFD}');
        assert_eq!(lookup(64), '\u{FFFD}');
        assert_eq!(lookup(65), '\u{FFFD}');
        assert_eq!(lookup(255), '\u{FFFD}');
    }

    #[test]
    fn decodes_unicode_braille_word() {
        let word = "\u{2813}\u{2811}\u{2807}\u{2807}\u{2815}";
        assert_eq!(decode_unicode(word).unwrap(), "HELLO");
    }
}
