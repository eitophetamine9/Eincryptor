use serde::{Deserialize, Serialize};

const LOW_FREQS: [u16; 4] = [697, 770, 852, 941];
const HIGH_FREQS: [u16; 4] = [1209, 1336, 1477, 1633];
const KEYPAD: [[char; 4]; 4] = [
    ['1', '2', '3', 'A'],
    ['4', '5', '6', 'B'],
    ['7', '8', '9', 'C'],
    ['*', '0', '#', 'D'],
];
const TOLERANCE_HZ: f64 = 25.0;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DtmfTone {
    pub symbol: String,
    pub low_hz: u16,
    pub high_hz: u16,
}

pub fn dtmf_frequencies(symbol: &str) -> Result<DtmfTone, String> {
    let trimmed = symbol.trim();
    let mut chars = trimmed.chars();
    let Some(ch) = chars.next() else {
        return Err("DTMF symbol must not be empty".to_string());
    };
    if chars.next().is_some() {
        return Err("DTMF lookup expects a single symbol".to_string());
    }

    let upper = ch.to_ascii_uppercase();
    for (row_idx, row) in KEYPAD.iter().enumerate() {
        for (col_idx, &key) in row.iter().enumerate() {
            if key == upper {
                return Ok(DtmfTone {
                    symbol: upper.to_string(),
                    low_hz: LOW_FREQS[row_idx],
                    high_hz: HIGH_FREQS[col_idx],
                });
            }
        }
    }

    Err(format!("Unsupported DTMF symbol: '{trimmed}'"))
}

fn match_band(freq: f64, bands: &[u16; 4]) -> Option<usize> {
    if !freq.is_finite() || freq <= 0.0 {
        return None;
    }
    let mut best: Option<(usize, f64)> = None;
    for (idx, &target) in bands.iter().enumerate() {
        let diff = (freq - f64::from(target)).abs();
        if diff <= TOLERANCE_HZ {
            match best {
                None => best = Some((idx, diff)),
                Some((_, best_diff)) if diff < best_diff => best = Some((idx, diff)),
                _ => {}
            }
        }
    }
    best.map(|(idx, _)| idx)
}

fn parse_pair(token: &str) -> Result<(f64, f64), String> {
    let sep = if token.contains(':') {
        ':'
    } else if token.contains('+') {
        '+'
    } else {
        return Err(format!(
            "Invalid DTMF pair '{token}': expected low:high or low+high"
        ));
    };

    let mut parts = token.split(sep);
    let Some(low_str) = parts.next() else {
        return Err(format!("Missing low frequency in '{token}'"));
    };
    let Some(high_str) = parts.next() else {
        return Err(format!("Missing high frequency in '{token}'"));
    };
    if parts.next().is_some() {
        return Err(format!(
            "Too many separators in DTMF pair '{token}'"
        ));
    }

    let low = low_str
        .trim()
        .parse::<f64>()
        .map_err(|_| format!("Invalid low frequency '{low_str}' in '{token}'"))?;
    let high = high_str
        .trim()
        .parse::<f64>()
        .map_err(|_| format!("Invalid high frequency '{high_str}' in '{token}'"))?;

    Ok((low, high))
}

pub fn dtmf_decode_pairs(pairs_csv: &str) -> Result<String, String> {
    let tokens: Vec<&str> = pairs_csv
        .split(|ch: char| ch == ',' || ch.is_whitespace())
        .filter(|tok| !tok.is_empty())
        .collect();

    if tokens.is_empty() {
        return Err("DTMF frequency pair list must not be empty".to_string());
    }

    let mut decoded = String::with_capacity(tokens.len());
    for token in tokens {
        let (low, high) = parse_pair(token)?;
        let Some(row_idx) = match_band(low, &LOW_FREQS) else {
            return Err(format!(
                "Low frequency {low} Hz in '{token}' does not match any ITU-T Q.23 row within +-25 Hz"
            ));
        };
        let Some(col_idx) = match_band(high, &HIGH_FREQS) else {
            return Err(format!(
                "High frequency {high} Hz in '{token}' does not match any ITU-T Q.23 column within +-25 Hz"
            ));
        };
        decoded.push(KEYPAD[row_idx][col_idx]);
    }

    Ok(decoded)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_all_sixteen_itu_dtmf_symbols_case_insensitively() {
        let all_symbols = [
            ("1", 697, 1209),
            ("2", 697, 1336),
            ("3", 697, 1477),
            ("a", 697, 1633),
            ("4", 770, 1209),
            ("5", 770, 1336),
            ("6", 770, 1477),
            ("b", 770, 1633),
            ("7", 852, 1209),
            ("8", 852, 1336),
            ("9", 852, 1477),
            ("C", 852, 1633),
            ("*", 941, 1209),
            ("0", 941, 1336),
            ("#", 941, 1477),
            ("d", 941, 1633),
        ];

        for (sym, low, high) in all_symbols {
            let tone = dtmf_frequencies(sym).unwrap();
            assert_eq!(tone.symbol, sym.to_ascii_uppercase());
            assert_eq!(tone.low_hz, low);
            assert_eq!(tone.high_hz, high);
        }

        assert!(dtmf_frequencies("").is_err());
        assert!(dtmf_frequencies("12").is_err());
        assert!(dtmf_frequencies("E").is_err());
    }

    #[test]
    fn decodes_frequency_pairs_with_tolerance_and_rejects_out_of_range() {
        let decoded = dtmf_decode_pairs("697:1209, 770+1336 852:1477,941+1336").unwrap();
        assert_eq!(decoded, "1590");

        let drifted = dtmf_decode_pairs("722:1184 916+1658").unwrap();
        assert_eq!(drifted, "1D");

        assert!(dtmf_decode_pairs("").is_err());
        assert!(dtmf_decode_pairs("697-1209").is_err());
        assert!(dtmf_decode_pairs("723:1209").is_err());
        assert!(dtmf_decode_pairs("697:1183").is_err());
        assert!(dtmf_decode_pairs("1209:697").is_err());
    }
}
