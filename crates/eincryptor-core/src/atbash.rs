pub fn transform(input: &str) -> String {
    input
        .chars()
        .map(|ch| match ch {
            'A'..='Z' => (b'Z' - (ch as u8 - b'A')) as char,
            'a'..='z' => (b'z' - (ch as u8 - b'a')) as char,
            _ => ch,
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn is_involution_preserving_case() {
        let cipher = transform("Eincryptor 42!");
        assert_eq!(cipher, "Vrmxibkgli 42!");
        assert_eq!(transform(&cipher), "Eincryptor 42!");
    }
}
