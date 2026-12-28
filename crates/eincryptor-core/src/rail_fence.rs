fn build_rail_pattern(len: usize, rails: usize) -> Vec<usize> {
    let mut pattern = Vec::with_capacity(len);
    let mut rail: isize = 0;
    let mut direction: isize = 1;
    let max_rail = (rails - 1) as isize;

    for _ in 0..len {
        pattern.push(rail as usize);
        if rail == 0 {
            direction = 1;
        } else if rail == max_rail {
            direction = -1;
        }
        rail += direction;
    }

    pattern
}

pub fn encode(input: &str, rails: u8) -> Result<String, String> {
    if !(2..=10).contains(&rails) {
        return Err("Rail Fence rail count must be between 2 and 10".to_string());
    }
    let chars: Vec<char> = input.chars().collect();
    if chars.len() <= 1 {
        return Ok(input.to_string());
    }

    let rail_count = rails as usize;
    let pattern = build_rail_pattern(chars.len(), rail_count);
    let mut buckets: Vec<String> = vec![String::new(); rail_count];

    for (ch, row) in chars.into_iter().zip(pattern.into_iter()) {
        buckets[row].push(ch);
    }

    Ok(buckets.concat())
}

pub fn decode(input: &str, rails: u8) -> Result<String, String> {
    if !(2..=10).contains(&rails) {
        return Err("Rail Fence rail count must be between 2 and 10".to_string());
    }
    let chars: Vec<char> = input.chars().collect();
    if chars.len() <= 1 {
        return Ok(input.to_string());
    }

    let rail_count = rails as usize;
    let pattern = build_rail_pattern(chars.len(), rail_count);
    let mut counts = vec![0usize; rail_count];
    for &row in &pattern {
        counts[row] += 1;
    }

    let mut slices: Vec<Vec<char>> = Vec::with_capacity(rail_count);
    let mut cursor = 0usize;
    for count in counts {
        slices.push(chars[cursor..cursor + count].to_vec());
        cursor += count;
    }

    let mut positions = vec![0usize; rail_count];
    let mut output = String::with_capacity(input.len());
    for row in pattern {
        let idx = positions[row];
        output.push(slices[row][idx]);
        positions[row] += 1;
    }

    Ok(output)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrips_rail_fence_cipher() {
        let encoded = encode("WEAREDISCOVEREDFLEEATONCE", 3).unwrap();
        assert_eq!(encoded, "WECRLTEERDSOEEFEAOCAIVDEN");
        assert_eq!(decode(&encoded, 3).unwrap(), "WEAREDISCOVEREDFLEEATONCE");
    }

    #[test]
    fn rejects_invalid_rail_counts() {
        assert!(encode("HELLO", 1).is_err());
        assert!(decode("HELLO", 11).is_err());
    }
}
