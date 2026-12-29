use serde::{Deserialize, Serialize};

const ZW_ZERO: char = '\u{200B}';
const ZW_ONE: char = '\u{200C}';
const ZW_MARKER: char = '\u{200D}';
const MAX_SECRET_BYTES: usize = 256;
const MAX_CHUNKS: usize = 4096;
const MAX_ENTRIES: usize = 256;
const MAX_WARNINGS: usize = 64;
const MAX_ENTRY_KEY_CHARS: usize = 128;
const MAX_ENTRY_VALUE_CHARS: usize = 2048;
const MAX_APP1_STRINGS: usize = 32;
const MAX_HTML_COMMENTS: usize = 32;
const MAX_HTML_META: usize = 32;
const MAX_PREVIEW_CHARS: usize = 512;
const PNG_SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MetadataEntry {
    pub source: String,
    pub key: String,
    pub value: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MetadataReport {
    pub format: String,
    pub byte_length: usize,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub chunks: Vec<String>,
    pub entries: Vec<MetadataEntry>,
    pub trailing_bytes: usize,
    pub trailing_preview: String,
    pub zero_width_secret: Option<String>,
    pub warnings: Vec<String>,
}

fn truncate_chars(value: &str, max_chars: usize) -> String {
    value.chars().take(max_chars).collect()
}

struct ReportBuilder {
    report: MetadataReport,
    chunks_truncated: bool,
    entries_truncated: bool,
    warnings_truncated: bool,
}

impl ReportBuilder {
    fn new(format: &str, byte_length: usize) -> Self {
        Self {
            report: MetadataReport {
                format: format.to_string(),
                byte_length,
                width: None,
                height: None,
                chunks: Vec::new(),
                entries: Vec::new(),
                trailing_bytes: 0,
                trailing_preview: String::new(),
                zero_width_secret: None,
                warnings: Vec::new(),
            },
            chunks_truncated: false,
            entries_truncated: false,
            warnings_truncated: false,
        }
    }

    fn push_warning(&mut self, msg: String) {
        if self.report.warnings.len() < MAX_WARNINGS {
            self.report
                .warnings
                .push(truncate_chars(&msg, MAX_ENTRY_VALUE_CHARS));
        } else if !self.warnings_truncated {
            self.warnings_truncated = true;
            if let Some(last) = self.report.warnings.last_mut() {
                *last = format!("Additional warnings truncated at {MAX_WARNINGS} entries");
            }
        }
    }

    fn push_chunk(&mut self, name: String) {
        if self.report.chunks.len() < MAX_CHUNKS {
            self.report.chunks.push(truncate_chars(&name, 32));
        } else if !self.chunks_truncated {
            self.chunks_truncated = true;
            self.push_warning(format!("Chunk listing truncated at {MAX_CHUNKS} entries"));
        }
    }

    fn push_entry(&mut self, source: &str, key: String, value: String) {
        if self.report.entries.len() < MAX_ENTRIES {
            self.report.entries.push(MetadataEntry {
                source: truncate_chars(source, 32),
                key: truncate_chars(&key, MAX_ENTRY_KEY_CHARS),
                value: truncate_chars(&value, MAX_ENTRY_VALUE_CHARS),
            });
        } else if !self.entries_truncated {
            self.entries_truncated = true;
            self.push_warning(format!("Metadata entries truncated at {MAX_ENTRIES} entries"));
        }
    }

    fn finish(self) -> MetadataReport {
        self.report
    }
}

pub fn zero_width_encode(cover: &str, secret: &str) -> Result<String, String> {
    if secret.is_empty() {
        return Err("Secret payload must not be empty".to_string());
    }
    if secret.len() > MAX_SECRET_BYTES {
        return Err(format!(
            "Secret payload exceeds maximum length of {MAX_SECRET_BYTES} bytes"
        ));
    }

    let mut payload = String::with_capacity(secret.len() * 8 * 3 + 6);
    payload.push(ZW_MARKER);
    for &byte in secret.as_bytes() {
        for bit_index in (0..8).rev() {
            if ((byte >> bit_index) & 1) == 1 {
                payload.push(ZW_ONE);
            } else {
                payload.push(ZW_ZERO);
            }
        }
    }
    payload.push(ZW_MARKER);

    let mut output = String::with_capacity(cover.len() + payload.len());
    let mut chars = cover.chars();
    if let Some(first) = chars.next() {
        output.push(first);
        output.push_str(&payload);
        output.push_str(chars.as_str());
    } else {
        output.push_str(&payload);
    }
    Ok(output)
}

fn collect_zw_bits(slice: &str) -> Vec<u8> {
    let mut bits = Vec::new();
    for ch in slice.chars() {
        if ch == ZW_ZERO {
            bits.push(0);
        } else if ch == ZW_ONE {
            bits.push(1);
        }
    }
    bits
}

fn is_pure_zw_bits(slice: &str) -> bool {
    !slice.is_empty() && slice.chars().all(|ch| ch == ZW_ZERO || ch == ZW_ONE)
}

pub fn zero_width_decode(text: &str) -> Result<String, String> {
    let marker_positions: Vec<usize> = text
        .char_indices()
        .filter_map(|(idx, ch)| if ch == ZW_MARKER { Some(idx) } else { None })
        .collect();

    let marker_len = ZW_MARKER.len_utf8();
    let mut extracted_bits: Vec<u8> = Vec::new();

    if marker_positions.len() >= 2 {
        let mut fallback_span_bits: Option<Vec<u8>> = None;
        for pair in marker_positions.windows(2) {
            let start = pair[0] + marker_len;
            let end = pair[1];
            if start <= end {
                let segment = &text[start..end];
                if is_pure_zw_bits(segment) {
                    extracted_bits = collect_zw_bits(segment);
                    break;
                }
                if fallback_span_bits.is_none() {
                    let candidate = collect_zw_bits(segment);
                    if !candidate.is_empty() {
                        fallback_span_bits = Some(candidate);
                    }
                }
            }
        }
        if extracted_bits.is_empty() {
            if let Some(candidate) = fallback_span_bits {
                extracted_bits = candidate;
            }
        }
    }

    if extracted_bits.is_empty() {
        extracted_bits = collect_zw_bits(text);
    }

    if extracted_bits.is_empty() {
        return Err("No hidden zero-width payload found".to_string());
    }
    if extracted_bits.len() % 8 != 0 {
        return Err(format!(
            "Invalid zero-width bit stream length: {} bits (expected a multiple of 8)",
            extracted_bits.len()
        ));
    }

    let mut decoded_bytes = Vec::with_capacity(extracted_bits.len() / 8);
    for chunk in extracted_bits.chunks_exact(8) {
        let mut byte = 0u8;
        for &bit in chunk {
            byte = (byte << 1) | bit;
        }
        decoded_bytes.push(byte);
    }

    String::from_utf8(decoded_bytes)
        .map_err(|_| "Hidden zero-width payload is not valid UTF-8".to_string())
}

fn extract_ascii_strings(data: &[u8], min_len: usize, max_count: usize) -> Vec<String> {
    let mut results = Vec::new();
    let mut current = String::new();

    for &byte in data {
        if (0x20..=0x7E).contains(&byte) {
            if current.len() < 256 {
                current.push(byte as char);
            }
        } else {
            let trimmed = current.trim();
            if trimmed.len() >= min_len {
                results.push(trimmed.to_string());
                if results.len() >= max_count {
                    return results;
                }
            }
            current.clear();
        }
    }

    if results.len() < max_count {
        let trimmed = current.trim();
        if trimmed.len() >= min_len {
            results.push(trimmed.to_string());
        }
    }

    results
}

fn build_trailing_preview(trailing: &[u8]) -> String {
    let strings = extract_ascii_strings(trailing, 3, 16);
    if !strings.is_empty() {
        let joined = strings.join(" | ");
        return truncate_chars(&joined, MAX_PREVIEW_CHARS);
    }

    let printable: String = trailing
        .iter()
        .filter(|&&b| (0x20..=0x7E).contains(&b))
        .take(128)
        .map(|&b| b as char)
        .collect();
    if !printable.trim().is_empty() {
        return printable.trim().to_string();
    }

    trailing
        .iter()
        .take(16)
        .map(|b| format!("{b:02X}"))
        .collect::<Vec<String>>()
        .join(" ")
}

fn decode_latin1_or_utf8(bytes: &[u8]) -> String {
    match std::str::from_utf8(bytes) {
        Ok(text) => text.to_string(),
        Err(_) => bytes.iter().map(|&b| b as char).collect(),
    }
}

fn inspect_png(bytes: &[u8]) -> MetadataReport {
    let mut builder = ReportBuilder::new("png", bytes.len());
    let mut offset = PNG_SIGNATURE.len();
    let mut seen_iend = false;

    while offset < bytes.len() {
        if offset + 12 > bytes.len() {
            builder.push_warning("Truncated PNG chunk header encountered".to_string());
            break;
        }

        let chunk_len = u32::from_be_bytes([
            bytes[offset],
            bytes[offset + 1],
            bytes[offset + 2],
            bytes[offset + 3],
        ]) as usize;

        let chunk_type: String = bytes[offset + 4..offset + 8]
            .iter()
            .map(|&b| if b.is_ascii_graphic() { b as char } else { '?' })
            .collect();

        let data_start = offset + 8;
        let Some(data_end) = data_start.checked_add(chunk_len) else {
            builder.push_warning(format!("Overflow in PNG chunk length for {chunk_type}"));
            break;
        };
        let Some(next_offset) = data_end.checked_add(4) else {
            builder.push_warning(format!("Overflow in PNG chunk CRC offset for {chunk_type}"));
            break;
        };

        if next_offset > bytes.len() {
            builder.push_warning(format!("Truncated PNG chunk payload for {chunk_type}"));
            break;
        }

        builder.push_chunk(chunk_type.clone());

        let data = &bytes[data_start..data_end];

        match chunk_type.as_str() {
            "IHDR" => {
                if data.len() >= 13 {
                    builder.report.width =
                        Some(u32::from_be_bytes([data[0], data[1], data[2], data[3]]));
                    builder.report.height =
                        Some(u32::from_be_bytes([data[4], data[5], data[6], data[7]]));
                    builder.push_entry("IHDR", "bit_depth".to_string(), data[8].to_string());
                    builder.push_entry("IHDR", "color_type".to_string(), data[9].to_string());
                } else {
                    builder.push_warning("Malformed PNG IHDR chunk shorter than 13 bytes".to_string());
                }
            }
            "tEXt" => {
                if let Some(sep) = data.iter().position(|&b| b == 0) {
                    let key = decode_latin1_or_utf8(&data[..sep]);
                    let value = decode_latin1_or_utf8(&data[sep + 1..]);
                    if builder.report.zero_width_secret.is_none() {
                        if let Ok(secret) = zero_width_decode(&value) {
                            builder.report.zero_width_secret = Some(secret);
                        }
                    }
                    builder.push_entry("tEXt", key, value);
                }
            }
            "iTXt" => {
                if let Some(sep) = data.iter().position(|&b| b == 0) {
                    let key = decode_latin1_or_utf8(&data[..sep]);
                    if sep + 3 <= data.len() {
                        let compression_flag = data[sep + 1];
                        let rest = &data[sep + 3..];
                        if let Some(lang_sep) = rest.iter().position(|&b| b == 0) {
                            let after_lang = &rest[lang_sep + 1..];
                            if let Some(trans_sep) = after_lang.iter().position(|&b| b == 0) {
                                let text_bytes = &after_lang[trans_sep + 1..];
                                if compression_flag == 0 {
                                    let value = String::from_utf8_lossy(text_bytes).into_owned();
                                    if builder.report.zero_width_secret.is_none() {
                                        if let Ok(secret) = zero_width_decode(&value) {
                                            builder.report.zero_width_secret = Some(secret);
                                        }
                                    }
                                    builder.push_entry("iTXt", key, value);
                                } else {
                                    builder.push_entry(
                                        "iTXt",
                                        key,
                                        "[compressed iTXt payload]".to_string(),
                                    );
                                }
                            }
                        }
                    }
                }
            }
            "tIME" => {
                if data.len() == 7 {
                    let year = u16::from_be_bytes([data[0], data[1]]);
                    let month = data[2];
                    let day = data[3];
                    let hour = data[4];
                    let minute = data[5];
                    let second = data[6];
                    builder.push_entry(
                        "tIME",
                        "timestamp".to_string(),
                        format!(
                            "{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}Z"
                        ),
                    );
                } else {
                    builder.push_warning("Malformed PNG tIME chunk length".to_string());
                }
            }
            "IEND" => {
                seen_iend = true;
                offset = next_offset;
                if offset < bytes.len() {
                    let trailing = &bytes[offset..];
                    builder.report.trailing_bytes = trailing.len();
                    builder.report.trailing_preview = build_trailing_preview(trailing);
                    if builder.report.zero_width_secret.is_none() {
                        if let Ok(text) = std::str::from_utf8(trailing) {
                            if let Ok(secret) = zero_width_decode(text) {
                                builder.report.zero_width_secret = Some(secret);
                            }
                        }
                    }
                    builder.push_warning(format!(
                        "Detected {} trailing bytes after PNG IEND marker",
                        trailing.len()
                    ));
                }
                break;
            }
            _ => {}
        }

        offset = next_offset;
    }

    if !seen_iend {
        builder.push_warning("PNG stream ended before IEND terminator".to_string());
    }

    builder.finish()
}

fn jpeg_marker_name(marker: u8) -> String {
    match marker {
        0xC0 => "SOF0".to_string(),
        0xC1 => "SOF1".to_string(),
        0xC2 => "SOF2".to_string(),
        0xC4 => "DHT".to_string(),
        0xD8 => "SOI".to_string(),
        0xD9 => "EOI".to_string(),
        0xDA => "SOS".to_string(),
        0xDB => "DQT".to_string(),
        0xDD => "DRI".to_string(),
        0xE0..=0xEF => format!("APP{}", marker - 0xE0),
        0xFE => "COM".to_string(),
        0xD0..=0xD7 => format!("RST{}", marker - 0xD0),
        _ => format!("0xFF{marker:02X}"),
    }
}

fn inspect_jpeg(bytes: &[u8]) -> MetadataReport {
    let mut builder = ReportBuilder::new("jpeg", bytes.len());
    builder.push_chunk("SOI".to_string());

    let mut offset = 2usize;
    let mut seen_eoi = false;

    while offset < bytes.len() {
        if bytes[offset] != 0xFF {
            builder.push_warning("Unexpected non-marker byte in JPEG segment stream".to_string());
            break;
        }

        while offset < bytes.len() && bytes[offset] == 0xFF {
            offset += 1;
        }
        if offset >= bytes.len() {
            builder.push_warning("Truncated JPEG marker at end of buffer".to_string());
            break;
        }

        let marker = bytes[offset];
        offset += 1;

        if marker == 0x00 {
            continue;
        }

        builder.push_chunk(jpeg_marker_name(marker));

        if marker == 0xD9 {
            seen_eoi = true;
            if offset < bytes.len() {
                let trailing = &bytes[offset..];
                builder.report.trailing_bytes = trailing.len();
                builder.report.trailing_preview = build_trailing_preview(trailing);
                if builder.report.zero_width_secret.is_none() {
                    if let Ok(text) = std::str::from_utf8(trailing) {
                        if let Ok(secret) = zero_width_decode(text) {
                            builder.report.zero_width_secret = Some(secret);
                        }
                    }
                }
                builder.push_warning(format!(
                    "Detected {} trailing bytes after JPEG EOI marker",
                    trailing.len()
                ));
            }
            break;
        }

        if marker == 0x01 || (0xD0..=0xD8).contains(&marker) {
            continue;
        }

        if offset + 2 > bytes.len() {
            builder.push_warning(format!(
                "Truncated JPEG length for {}",
                jpeg_marker_name(marker)
            ));
            break;
        }

        let seg_len = u16::from_be_bytes([bytes[offset], bytes[offset + 1]]) as usize;
        if seg_len < 2 {
            builder.push_warning(format!(
                "Invalid JPEG segment length for {}",
                jpeg_marker_name(marker)
            ));
            break;
        }

        let Some(seg_end) = offset.checked_add(seg_len) else {
            builder.push_warning("JPEG segment length overflow".to_string());
            break;
        };
        if seg_end > bytes.len() {
            builder.push_warning(format!(
                "Truncated JPEG segment payload for {}",
                jpeg_marker_name(marker)
            ));
            break;
        }

        let payload = &bytes[offset + 2..seg_end];

        match marker {
            0xC0 | 0xC1 | 0xC2 => {
                if payload.len() >= 5 && builder.report.width.is_none() {
                    builder.report.height =
                        Some(u16::from_be_bytes([payload[1], payload[2]]) as u32);
                    builder.report.width =
                        Some(u16::from_be_bytes([payload[3], payload[4]]) as u32);
                }
            }
            0xFE => {
                let comment = String::from_utf8_lossy(payload).trim().to_string();
                if builder.report.zero_width_secret.is_none() {
                    if let Ok(secret) = zero_width_decode(&comment) {
                        builder.report.zero_width_secret = Some(secret);
                    }
                }
                builder.push_entry("COM", "comment".to_string(), comment);
            }
            0xE1 => {
                let strings = extract_ascii_strings(payload, 5, MAX_APP1_STRINGS);
                for (idx, item) in strings.into_iter().enumerate() {
                    builder.push_entry("APP1", format!("string_{}", idx + 1), item);
                }
            }
            _ => {}
        }

        offset = seg_end;

        if marker == 0xDA {
            while offset < bytes.len() {
                if bytes[offset] == 0xFF {
                    let mut look = offset + 1;
                    while look < bytes.len() && bytes[look] == 0xFF {
                        look += 1;
                    }
                    if look >= bytes.len() {
                        offset = bytes.len();
                        break;
                    }
                    let next_marker = bytes[look];
                    if next_marker == 0x00 || (0xD0..=0xD7).contains(&next_marker) {
                        offset = look + 1;
                    } else {
                        offset = look - 1;
                        break;
                    }
                } else {
                    offset += 1;
                }
            }
        }
    }

    if !seen_eoi {
        builder.push_warning("JPEG stream ended before EOI terminator".to_string());
    }

    builder.finish()
}

fn extract_html_attr(tag: &str, attr_name: &str) -> Option<String> {
    let lower = tag.to_ascii_lowercase();
    let bytes = lower.as_bytes();
    let needle = attr_name.as_bytes();
    let mut pos = 0usize;

    while pos + needle.len() < bytes.len() {
        let Some(found) = lower[pos..].find(attr_name) else {
            return None;
        };
        let start = pos + found;
        let boundary_ok = start == 0
            || bytes[start - 1].is_ascii_whitespace()
            || bytes[start - 1] == b'<'
            || bytes[start - 1] == b'/';
        let mut cursor = start + needle.len();
        if boundary_ok {
            while cursor < bytes.len() && bytes[cursor].is_ascii_whitespace() {
                cursor += 1;
            }
            if cursor < bytes.len() && bytes[cursor] == b'=' {
                cursor += 1;
                while cursor < bytes.len() && bytes[cursor].is_ascii_whitespace() {
                    cursor += 1;
                }
                if cursor < bytes.len() {
                    let quote = bytes[cursor];
                    if quote == b'"' || quote == b'\'' {
                        let val_start = cursor + 1;
                        if let Some(rel_end) = tag[val_start..].find(quote as char) {
                            return Some(tag[val_start..val_start + rel_end].trim().to_string());
                        }
                    } else {
                        let val_start = cursor;
                        let mut val_end = val_start;
                        while val_end < tag.len()
                            && !tag.as_bytes()[val_end].is_ascii_whitespace()
                            && tag.as_bytes()[val_end] != b'>'
                            && tag.as_bytes()[val_end] != b'/'
                        {
                            val_end += 1;
                        }
                        if val_end > val_start {
                            return Some(tag[val_start..val_end].trim().to_string());
                        }
                    }
                }
            }
        }
        pos = start + needle.len();
    }

    None
}

fn inspect_text_or_html(bytes: &[u8]) -> MetadataReport {
    let mut builder = ReportBuilder::new("text", bytes.len());

    let Ok(text) = std::str::from_utf8(bytes) else {
        builder.report.format = "binary".to_string();
        builder.push_warning(
            "Unrecognized binary format (not PNG, JPEG, or valid UTF-8 text)".to_string(),
        );
        return builder.finish();
    };

    if text.is_empty() {
        builder.push_warning("Empty input buffer".to_string());
        return builder.finish();
    }

    let mut search_pos = 0usize;
    let mut comment_count = 0usize;
    while comment_count < MAX_HTML_COMMENTS && search_pos < text.len() {
        let Some(rel_start) = text[search_pos..].find("<!--") else {
            break;
        };
        let content_start = search_pos + rel_start + 4;
        let Some(rel_end) = text[content_start..].find("-->") else {
            break;
        };
        let comment = text[content_start..content_start + rel_end].trim();
        comment_count += 1;
        builder.push_entry(
            "html-comment",
            format!("comment_{comment_count}"),
            comment.to_string(),
        );
        search_pos = content_start + rel_end + 3;
    }

    let lower = text.to_ascii_lowercase();
    let mut meta_pos = 0usize;
    let mut meta_count = 0usize;
    while meta_count < MAX_HTML_META && meta_pos < lower.len() {
        let Some(rel_start) = lower[meta_pos..].find("<meta") else {
            break;
        };
        let tag_start = meta_pos + rel_start;
        let after_keyword = tag_start + 5;
        let valid_tag_boundary = after_keyword < lower.len()
            && (lower.as_bytes()[after_keyword].is_ascii_whitespace()
                || lower.as_bytes()[after_keyword] == b'>'
                || lower.as_bytes()[after_keyword] == b'/');
        if !valid_tag_boundary {
            meta_pos = after_keyword;
            continue;
        }
        let Some(rel_end) = lower[tag_start..].find('>') else {
            break;
        };
        let tag = &text[tag_start..=tag_start + rel_end];
        let name = extract_html_attr(tag, "name")
            .or_else(|| extract_html_attr(tag, "property"))
            .or_else(|| extract_html_attr(tag, "http-equiv"));
        let content = extract_html_attr(tag, "content");
        if let (Some(key), Some(value)) = (name, content) {
            meta_count += 1;
            builder.push_entry("html-meta", key, value);
        }
        meta_pos = tag_start + rel_end + 1;
    }

    let looks_html = comment_count > 0
        || meta_count > 0
        || lower.contains("<!doctype html")
        || lower.contains("<html")
        || lower.contains("<head")
        || lower.contains("<body");
    if looks_html {
        builder.report.format = "html".to_string();
    }

    let has_zw = text
        .chars()
        .any(|ch| ch == ZW_ZERO || ch == ZW_ONE || ch == ZW_MARKER);
    if has_zw {
        match zero_width_decode(text) {
            Ok(secret) => builder.report.zero_width_secret = Some(secret),
            Err(err) => builder.push_warning(format!(
                "Zero-width Unicode characters detected but could not be decoded: {err}"
            )),
        }
    }

    builder.finish()
}

pub fn inspect_file_metadata(bytes: &[u8]) -> MetadataReport {
    if bytes.starts_with(&PNG_SIGNATURE) {
        return inspect_png(bytes);
    }
    if bytes.len() >= 2 && bytes[0] == 0xFF && bytes[1] == 0xD8 {
        return inspect_jpeg(bytes);
    }
    inspect_text_or_html(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_png_chunk(chunk_type: &[u8; 4], data: &[u8]) -> Vec<u8> {
        let mut out = Vec::with_capacity(12 + data.len());
        out.extend_from_slice(&(data.len() as u32).to_be_bytes());
        out.extend_from_slice(chunk_type);
        out.extend_from_slice(data);
        out.extend_from_slice(&[0u8; 4]);
        out
    }

    #[test]
    fn zero_width_roundtrip_handles_ascii_unicode_and_empty_cover() {
        let encoded = zero_width_encode("Hello world", "ARG-KEY-42").unwrap();
        assert!(encoded.starts_with('H'));
        assert!(encoded.ends_with("ello world"));
        assert_eq!(zero_width_decode(&encoded).unwrap(), "ARG-KEY-42");

        let unicode_encoded = zero_width_encode("🔍 Clue", "ᚱᚢᚾᛖ").unwrap();
        assert_eq!(zero_width_decode(&unicode_encoded).unwrap(), "ᚱᚢᚾᛖ");

        let empty_cover = zero_width_encode("", "SECRET").unwrap();
        assert_eq!(zero_width_decode(&empty_cover).unwrap(), "SECRET");
    }

    #[test]
    fn zero_width_decodes_raw_stream_without_markers_and_rejects_invalid() {
        let raw_a = format!(
            "cover{}{}{}{}{}{}{}{}",
            ZW_ZERO, ZW_ONE, ZW_ZERO, ZW_ZERO, ZW_ZERO, ZW_ZERO, ZW_ZERO, ZW_ONE
        );
        assert_eq!(zero_width_decode(&raw_a).unwrap(), "A");

        assert!(zero_width_encode("cover", "").is_err());
        assert!(zero_width_encode("cover", &"x".repeat(257)).is_err());
        assert!(zero_width_encode("cover", &"x".repeat(256)).is_ok());

        assert!(zero_width_decode("plain text with no hidden bits").is_err());
        assert!(zero_width_decode(&format!("{ZW_MARKER}{ZW_ZERO}{ZW_ONE}{ZW_MARKER}")).is_err());

        let bad_utf8 = format!(
            "{ZW_MARKER}{ZW_ONE}{ZW_ONE}{ZW_ONE}{ZW_ONE}{ZW_ONE}{ZW_ONE}{ZW_ONE}{ZW_ONE}{ZW_MARKER}"
        );
        assert!(zero_width_decode(&bad_utf8).is_err());
    }

    #[test]
    fn inspects_png_chunks_metadata_and_trailing_bytes() {
        let mut png = PNG_SIGNATURE.to_vec();
        let mut ihdr = Vec::new();
        ihdr.extend_from_slice(&320u32.to_be_bytes());
        ihdr.extend_from_slice(&240u32.to_be_bytes());
        ihdr.extend_from_slice(&[8, 6, 0, 0, 0]);
        png.extend_from_slice(&make_png_chunk(b"IHDR", &ihdr));
        png.extend_from_slice(&make_png_chunk(b"tEXt", b"Author\0Obsidian Agent"));

        let mut itxt = Vec::new();
        itxt.extend_from_slice(b"Clue\0");
        itxt.push(0);
        itxt.push(0);
        itxt.extend_from_slice(b"en\0Clue\0Follow the raccoon");
        png.extend_from_slice(&make_png_chunk(b"iTXt", &itxt));

        let mut time_data = Vec::new();
        time_data.extend_from_slice(&2026u16.to_be_bytes());
        time_data.extend_from_slice(&[12, 29, 4, 28, 38]);
        png.extend_from_slice(&make_png_chunk(b"tIME", &time_data));

        png.extend_from_slice(&make_png_chunk(b"IEND", &[]));
        png.extend_from_slice(b"\x00\x01HIDDEN_TRAILING_CLUE\x00");

        let report = inspect_file_metadata(&png);
        assert_eq!(report.format, "png");
        assert_eq!(report.width, Some(320));
        assert_eq!(report.height, Some(240));
        assert_eq!(report.chunks, vec!["IHDR", "tEXt", "iTXt", "tIME", "IEND"]);
        assert_eq!(report.trailing_bytes, 23);
        assert!(report.trailing_preview.contains("HIDDEN_TRAILING_CLUE"));
        assert!(report
            .entries
            .iter()
            .any(|e| e.source == "tEXt" && e.key == "Author" && e.value == "Obsidian Agent"));
        assert!(report
            .entries
            .iter()
            .any(|e| e.source == "iTXt" && e.key == "Clue" && e.value == "Follow the raccoon"));
        assert!(report
            .entries
            .iter()
            .any(|e| e.source == "tIME" && e.value == "2026-12-29T04:28:38Z"));
        assert!(!report.warnings.is_empty());
    }

    #[test]
    fn inspects_jpeg_com_app1_and_trailing_bytes() {
        let mut jpeg: Vec<u8> = vec![0xFF, 0xD8];
        let com_payload = b"Vault key: 4815";
        let com_len = (com_payload.len() + 2) as u16;
        jpeg.extend_from_slice(&[0xFF, 0xFE]);
        jpeg.extend_from_slice(&com_len.to_be_bytes());
        jpeg.extend_from_slice(com_payload);

        let app1_payload = b"Exif\0\0Canon EOS\0\0SECRET_EXIF_NOTE\0\x01\x02";
        let app1_len = (app1_payload.len() + 2) as u16;
        jpeg.extend_from_slice(&[0xFF, 0xE1]);
        jpeg.extend_from_slice(&app1_len.to_be_bytes());
        jpeg.extend_from_slice(app1_payload);

        jpeg.extend_from_slice(&[0xFF, 0xD9]);
        jpeg.extend_from_slice(b"POST_EOI_SECRET");

        let report = inspect_file_metadata(&jpeg);
        assert_eq!(report.format, "jpeg");
        assert!(report
            .entries
            .iter()
            .any(|e| e.source == "COM" && e.value == "Vault key: 4815"));
        assert!(report
            .entries
            .iter()
            .any(|e| e.source == "APP1" && e.value == "Canon EOS"));
        assert!(report
            .entries
            .iter()
            .any(|e| e.source == "APP1" && e.value == "SECRET_EXIF_NOTE"));
        assert_eq!(report.trailing_bytes, 15);
        assert_eq!(report.trailing_preview, "POST_EOI_SECRET");
    }

    #[test]
    fn inspects_html_comments_meta_tags_and_zero_width_secret() {
        let hidden = zero_width_encode("Welcome", "FLAG{zw}").unwrap();
        let html = format!(
            "<!doctype html><html><head><meta name=\"clue\" content=\"midnight\"><meta content='sector-7' name='location'></head><body><!-- check the basement --><p>{hidden}</p></body></html>"
        );
        let report = inspect_file_metadata(html.as_bytes());
        assert_eq!(report.format, "html");
        assert_eq!(report.zero_width_secret, Some("FLAG{zw}".to_string()));
        assert!(report
            .entries
            .iter()
            .any(|e| e.source == "html-comment" && e.value == "check the basement"));
        assert!(report
            .entries
            .iter()
            .any(|e| e.source == "html-meta" && e.key == "clue" && e.value == "midnight"));
        assert!(report
            .entries
            .iter()
            .any(|e| e.source == "html-meta" && e.key == "location" && e.value == "sector-7"));
    }

    #[test]
    fn handles_adversarial_png_overflow_truncation_and_chunk_flood() {
        let mut overflow_png = PNG_SIGNATURE.to_vec();
        overflow_png.extend_from_slice(&u32::MAX.to_be_bytes());
        overflow_png.extend_from_slice(b"tEXt");
        overflow_png.extend_from_slice(&[0u8; 4]);
        let overflow_report = inspect_file_metadata(&overflow_png);
        assert_eq!(overflow_report.format, "png");
        assert!(!overflow_report.warnings.is_empty());

        let mut truncated_header = PNG_SIGNATURE.to_vec();
        truncated_header.extend_from_slice(&[0, 0, 0, 1, b'I']);
        let trunc_report = inspect_file_metadata(&truncated_header);
        assert!(trunc_report
            .warnings
            .iter()
            .any(|w| w.contains("Truncated PNG chunk header")));

        let mut flood_png = PNG_SIGNATURE.to_vec();
        for _ in 0..(MAX_CHUNKS + 100) {
            flood_png.extend_from_slice(&make_png_chunk(b"IDAT", &[]));
        }
        flood_png.extend_from_slice(&make_png_chunk(b"IEND", &[]));
        let flood_report = inspect_file_metadata(&flood_png);
        assert_eq!(flood_report.chunks.len(), MAX_CHUNKS);
        assert!(flood_report.warnings.len() <= MAX_WARNINGS);
        let truncation_warnings = flood_report
            .warnings
            .iter()
            .filter(|w| w.contains("Chunk listing truncated"))
            .count();
        assert_eq!(truncation_warnings, 1);
    }

    #[test]
    fn handles_adversarial_jpeg_bad_length_entry_flood_and_multibyte_html() {
        let bad_len_jpeg = [0xFF, 0xD8, 0xFF, 0xFE, 0x00, 0x01, 0xFF, 0xD9];
        let bad_report = inspect_file_metadata(&bad_len_jpeg);
        assert_eq!(bad_report.format, "jpeg");
        assert!(bad_report
            .warnings
            .iter()
            .any(|w| w.contains("Invalid JPEG segment length")));

        let mut flood_jpeg: Vec<u8> = vec![0xFF, 0xD8];
        let long_comment = "A".repeat(3000);
        let long_len = (long_comment.len() + 2) as u16;
        flood_jpeg.extend_from_slice(&[0xFF, 0xFE]);
        flood_jpeg.extend_from_slice(&long_len.to_be_bytes());
        flood_jpeg.extend_from_slice(long_comment.as_bytes());
        for i in 0..300usize {
            let msg = format!("note_{i}");
            let len = (msg.len() + 2) as u16;
            flood_jpeg.extend_from_slice(&[0xFF, 0xFE]);
            flood_jpeg.extend_from_slice(&len.to_be_bytes());
            flood_jpeg.extend_from_slice(msg.as_bytes());
        }
        flood_jpeg.extend_from_slice(&[0xFF, 0xD9]);

        let flood_report = inspect_file_metadata(&flood_jpeg);
        assert_eq!(flood_report.entries.len(), MAX_ENTRIES);
        assert_eq!(flood_report.entries[0].value.chars().count(), MAX_ENTRY_VALUE_CHARS);
        assert!(flood_report.warnings.len() <= MAX_WARNINGS);
        let entry_trunc_warnings = flood_report
            .warnings
            .iter()
            .filter(|w| w.contains("Metadata entries truncated"))
            .count();
        assert_eq!(entry_trunc_warnings, 1);

        let utf8_html = "<!doctype html><html><head><meta name=\"clé\" content=\"秘密 ᚱᚢᚾᛖ\"></head><body><!-- 🦊 café secret --></body></html>";
        let html_report = inspect_file_metadata(utf8_html.as_bytes());
        assert_eq!(html_report.format, "html");
        assert!(html_report
            .entries
            .iter()
            .any(|e| e.source == "html-meta" && e.key == "clé" && e.value == "秘密 ᚱᚢᚾᛖ"));
        assert!(html_report
            .entries
            .iter()
            .any(|e| e.source == "html-comment" && e.value == "🦊 café secret"));
    }
}
