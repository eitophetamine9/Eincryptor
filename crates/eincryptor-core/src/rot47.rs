pub fn transform(input: &str) -> String {
    input
        .chars()
        .map(|ch| {
            let code = ch as u32;
            if (33..=126).contains(&code) {
                let shifted = 33 + ((code - 33 + 47) % 94);
                char::from_u32(shifted).unwrap_or(ch)
            } else {
                ch
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn is_symmetric_over_printable_ascii() {
        let encoded = transform("Eincryptor #42!");
        assert_eq!(encoded, "t:?4CJAE@C RcaP");
        assert_eq!(transform(&encoded), "Eincryptor #42!");
    }
}
