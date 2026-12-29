use std::collections::{BTreeSet, HashMap};

use serde::{Deserialize, Serialize};

const MAX_NONOGRAM_DIM: usize = 15;
const MAX_FSM_INPUTS: usize = 64;
const MAX_FSM_TRANSITIONS: usize = 256;
const MAX_JSON_BYTES: usize = 64 * 1024;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct NonogramCheck {
    pub solved: bool,
    pub row_matches: Vec<bool>,
    pub col_matches: Vec<bool>,
}

#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct CellCoord {
    pub row: usize,
    pub col: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SudokuCheck {
    pub solved: bool,
    pub filled_count: usize,
    pub total_cells: usize,
    pub conflicts: Vec<CellCoord>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SlidingCheck {
    pub solvable: bool,
    pub solved: bool,
    pub inversions: usize,
    pub blank_row_from_bottom: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct StateTransition {
    pub from: String,
    pub symbol: String,
    pub to: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct StateMachineResult {
    pub accepted: bool,
    pub final_state: String,
    pub trace: Vec<String>,
    pub halted_at: Option<usize>,
}

fn check_json_byte_limit(payload: &str, label: &str) -> Result<(), String> {
    if payload.len() > MAX_JSON_BYTES {
        return Err(format!(
            "{label} JSON payload exceeds maximum size of {MAX_JSON_BYTES} bytes"
        ));
    }
    Ok(())
}

fn compute_runs<I: IntoIterator<Item = u8>>(line: I) -> Vec<usize> {
    let mut runs = Vec::new();
    let mut current = 0usize;
    for cell in line {
        if cell == 1 {
            current += 1;
        } else if current > 0 {
            runs.push(current);
            current = 0;
        }
    }
    if current > 0 {
        runs.push(current);
    }
    runs
}

fn normalize_nonogram_clue(clue: &[usize]) -> Result<Vec<usize>, String> {
    if clue.len() > MAX_NONOGRAM_DIM {
        return Err(format!(
            "Nonogram clue sequence exceeds maximum length of {MAX_NONOGRAM_DIM}"
        ));
    }
    if clue == [0] {
        return Ok(Vec::new());
    }
    if clue.contains(&0) {
        return Err("Nonogram clue cannot contain zero alongside positive runs".to_string());
    }
    if clue.iter().any(|&run| run > MAX_NONOGRAM_DIM) {
        return Err(format!(
            "Nonogram clue value exceeds maximum dimension {MAX_NONOGRAM_DIM}"
        ));
    }
    Ok(clue.to_vec())
}

pub fn verify_nonogram(
    grid_json: &str,
    row_clues_json: &str,
    col_clues_json: &str,
) -> Result<NonogramCheck, String> {
    check_json_byte_limit(grid_json, "Nonogram grid")?;
    check_json_byte_limit(row_clues_json, "Nonogram row clues")?;
    check_json_byte_limit(col_clues_json, "Nonogram column clues")?;

    let grid: Vec<Vec<u8>> = serde_json::from_str(grid_json)
        .map_err(|err| format!("Invalid nonogram grid JSON: {err}"))?;
    let row_clues: Vec<Vec<usize>> = serde_json::from_str(row_clues_json)
        .map_err(|err| format!("Invalid nonogram row clues JSON: {err}"))?;
    let col_clues: Vec<Vec<usize>> = serde_json::from_str(col_clues_json)
        .map_err(|err| format!("Invalid nonogram column clues JSON: {err}"))?;

    let rows = grid.len();
    if rows == 0 || rows > MAX_NONOGRAM_DIM {
        return Err(format!(
            "Nonogram height must be between 1 and {MAX_NONOGRAM_DIM}"
        ));
    }

    let cols = grid[0].len();
    if cols == 0 || cols > MAX_NONOGRAM_DIM {
        return Err(format!(
            "Nonogram width must be between 1 and {MAX_NONOGRAM_DIM}"
        ));
    }

    for (r_idx, row) in grid.iter().enumerate() {
        if row.len() != cols {
            return Err(format!(
                "Nonogram grid must be rectangular (row {r_idx} has length {}, expected {cols})",
                row.len()
            ));
        }
        if let Some(&bad) = row.iter().find(|&&cell| cell > 1) {
            return Err(format!(
                "Nonogram cells must be 0 or 1 (found {bad} in row {r_idx})"
            ));
        }
    }

    if row_clues.len() != rows {
        return Err(format!(
            "Row clues count ({}) does not match grid height ({rows})",
            row_clues.len()
        ));
    }
    if col_clues.len() != cols {
        return Err(format!(
            "Column clues count ({}) does not match grid width ({cols})",
            col_clues.len()
        ));
    }

    let mut row_matches = Vec::with_capacity(rows);
    for (r_idx, row) in grid.iter().enumerate() {
        let expected = normalize_nonogram_clue(&row_clues[r_idx])?;
        let actual = compute_runs(row.iter().copied());
        row_matches.push(actual == expected);
    }

    let mut col_matches = Vec::with_capacity(cols);
    for c_idx in 0..cols {
        let expected = normalize_nonogram_clue(&col_clues[c_idx])?;
        let actual = compute_runs((0..rows).map(|r_idx| grid[r_idx][c_idx]));
        col_matches.push(actual == expected);
    }

    let solved = row_matches.iter().all(|&m| m) && col_matches.iter().all(|&m| m);
    Ok(NonogramCheck {
        solved,
        row_matches,
        col_matches,
    })
}

pub fn verify_sudoku(grid_json: &str, box_rows: u8, box_cols: u8) -> Result<SudokuCheck, String> {
    if !matches!((box_rows, box_cols), (2, 2) | (2, 3) | (3, 3)) {
        return Err(format!(
            "Unsupported Sudoku box dimensions {box_rows}x{box_cols} (supported: 2x2, 2x3, 3x3)"
        ));
    }
    check_json_byte_limit(grid_json, "Sudoku grid")?;

    let br = usize::from(box_rows);
    let bc = usize::from(box_cols);
    let size = br * bc;

    let grid: Vec<Vec<u8>> = serde_json::from_str(grid_json)
        .map_err(|err| format!("Invalid Sudoku grid JSON: {err}"))?;

    if grid.len() != size {
        return Err(format!(
            "Sudoku grid height ({}) does not match expected size {size}",
            grid.len()
        ));
    }

    let mut filled_count = 0usize;
    for (r_idx, row) in grid.iter().enumerate() {
        if row.len() != size {
            return Err(format!(
                "Sudoku row {r_idx} has width {}, expected {size}",
                row.len()
            ));
        }
        for &val in row {
            if usize::from(val) > size {
                return Err(format!(
                    "Sudoku cell value {val} out of bounds for {size}x{size} grid"
                ));
            }
            if val > 0 {
                filled_count += 1;
            }
        }
    }

    let mut conflict_set: BTreeSet<CellCoord> = BTreeSet::new();

    for r in 0..size {
        let mut seen: HashMap<u8, Vec<usize>> = HashMap::new();
        for c in 0..size {
            let val = grid[r][c];
            if val > 0 {
                seen.entry(val).or_default().push(c);
            }
        }
        for cols in seen.values() {
            if cols.len() > 1 {
                for &c in cols {
                    conflict_set.insert(CellCoord { row: r, col: c });
                }
            }
        }
    }

    for c in 0..size {
        let mut seen: HashMap<u8, Vec<usize>> = HashMap::new();
        for r in 0..size {
            let val = grid[r][c];
            if val > 0 {
                seen.entry(val).or_default().push(r);
            }
        }
        for rows in seen.values() {
            if rows.len() > 1 {
                for &r in rows {
                    conflict_set.insert(CellCoord { row: r, col: c });
                }
            }
        }
    }

    for box_r in 0..(size / br) {
        for box_c in 0..(size / bc) {
            let mut seen: HashMap<u8, Vec<CellCoord>> = HashMap::new();
            for dr in 0..br {
                for dc in 0..bc {
                    let r = box_r * br + dr;
                    let c = box_c * bc + dc;
                    let val = grid[r][c];
                    if val > 0 {
                        seen.entry(val).or_default().push(CellCoord { row: r, col: c });
                    }
                }
            }
            for coords in seen.values() {
                if coords.len() > 1 {
                    for coord in coords {
                        conflict_set.insert(coord.clone());
                    }
                }
            }
        }
    }

    let total_cells = size * size;
    let conflicts: Vec<CellCoord> = conflict_set.into_iter().collect();
    let solved = conflicts.is_empty() && filled_count == total_cells;

    Ok(SudokuCheck {
        solved,
        filled_count,
        total_cells,
        conflicts,
    })
}

pub fn check_sliding_puzzle(tiles_json: &str, size: u8) -> Result<SlidingCheck, String> {
    if !(2..=5).contains(&size) {
        return Err(format!(
            "Sliding puzzle size must be between 2 and 5 (got {size})"
        ));
    }
    check_json_byte_limit(tiles_json, "Sliding puzzle tiles")?;

    let width = usize::from(size);
    let total = width * width;

    let tiles: Vec<u8> = serde_json::from_str(tiles_json)
        .map_err(|err| format!("Invalid sliding puzzle tiles JSON: {err}"))?;

    if tiles.len() != total {
        return Err(format!(
            "Expected {total} tiles for a {size}x{size} puzzle, got {}",
            tiles.len()
        ));
    }

    let mut seen = vec![false; total];
    let mut blank_index = None;
    for (idx, &tile) in tiles.iter().enumerate() {
        let tile_idx = usize::from(tile);
        if tile_idx >= total {
            return Err(format!(
                "Tile value {tile} out of range for {size}x{size} puzzle"
            ));
        }
        if seen[tile_idx] {
            return Err(format!("Duplicate tile value {tile} in sliding puzzle"));
        }
        seen[tile_idx] = true;
        if tile == 0 {
            blank_index = Some(idx);
        }
    }

    let blank_pos = blank_index.ok_or_else(|| "Sliding puzzle missing blank tile 0".to_string())?;
    let blank_row_from_top = blank_pos / width;
    let blank_row_from_bottom = width - blank_row_from_top;

    let mut inversions = 0usize;
    for i in 0..total {
        if tiles[i] == 0 {
            continue;
        }
        for j in (i + 1)..total {
            if tiles[j] != 0 && tiles[i] > tiles[j] {
                inversions += 1;
            }
        }
    }

    let solvable = if width % 2 == 1 {
        inversions % 2 == 0
    } else {
        (inversions + blank_row_from_bottom) % 2 == 1
    };

    let solved = tiles[total - 1] == 0
        && (0..(total - 1)).all(|idx| usize::from(tiles[idx]) == idx + 1);

    Ok(SlidingCheck {
        solvable,
        solved,
        inversions,
        blank_row_from_bottom,
    })
}

pub fn evaluate_state_machine(
    transitions_json: &str,
    start: &str,
    accept: &str,
    inputs_json: &str,
) -> Result<StateMachineResult, String> {
    if start.trim().is_empty() {
        return Err("State machine start state must not be empty".to_string());
    }
    if accept.trim().is_empty() {
        return Err("State machine accept state must not be empty".to_string());
    }
    check_json_byte_limit(transitions_json, "State machine transitions")?;
    check_json_byte_limit(inputs_json, "State machine inputs")?;

    let transitions: Vec<StateTransition> = serde_json::from_str(transitions_json)
        .map_err(|err| format!("Invalid transitions JSON: {err}"))?;
    let inputs: Vec<String> =
        serde_json::from_str(inputs_json).map_err(|err| format!("Invalid inputs JSON: {err}"))?;

    if transitions.len() > MAX_FSM_TRANSITIONS {
        return Err(format!(
            "State machine transition count exceeds maximum of {MAX_FSM_TRANSITIONS}"
        ));
    }
    if inputs.len() > MAX_FSM_INPUTS {
        return Err(format!(
            "State machine input sequence exceeds maximum length of {MAX_FSM_INPUTS}"
        ));
    }

    let mut table: HashMap<(String, String), String> = HashMap::with_capacity(transitions.len());
    for transition in transitions {
        if transition.from.trim().is_empty()
            || transition.symbol.is_empty()
            || transition.to.trim().is_empty()
        {
            return Err(
                "State machine transitions must have non-empty from, symbol, and to fields"
                    .to_string(),
            );
        }
        let key = (transition.from, transition.symbol);
        if table.contains_key(&key) {
            return Err(format!(
                "Non-deterministic duplicate transition for state '{}' on symbol '{}'",
                key.0, key.1
            ));
        }
        table.insert(key, transition.to);
    }

    let mut current = start.to_string();
    let mut trace = Vec::with_capacity(inputs.len() + 1);
    trace.push(current.clone());
    let mut halted_at: Option<usize> = None;

    for (idx, symbol) in inputs.into_iter().enumerate() {
        if let Some(next_state) = table.get(&(current.clone(), symbol)) {
            current = next_state.clone();
            trace.push(current.clone());
        } else {
            halted_at = Some(idx);
            break;
        }
    }

    let accepted = halted_at.is_none() && current == accept;

    Ok(StateMachineResult {
        accepted,
        final_state: current,
        trace,
        halted_at,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn verifies_nonogram_solved_partial_and_invalid_inputs() {
        let grid = "[[1,0,1],[1,1,1],[0,0,0]]";
        let row_clues = "[[1,1],[3],[0]]";
        let col_clues = "[[2],[1],[2]]";

        let res = verify_nonogram(grid, row_clues, col_clues).unwrap();
        assert!(res.solved);
        assert_eq!(res.row_matches, vec![true, true, true]);
        assert_eq!(res.col_matches, vec![true, true, true]);

        let wrong = verify_nonogram("[[1,0,0],[1,1,1],[0,0,0]]", row_clues, col_clues).unwrap();
        assert!(!wrong.solved);
        assert_eq!(wrong.row_matches, vec![false, true, true]);
        assert_eq!(wrong.col_matches, vec![true, true, false]);

        assert!(verify_nonogram("[[2]]", "[[1]]", "[[1]]").is_err());
        assert!(verify_nonogram("[[1],[1,0]]", "[[1],[1]]", "[[1]]").is_err());
        assert!(verify_nonogram("[[1]]", "[[0,1]]", "[[1]]").is_err());

        let grid_16 = serde_json::to_string(&vec![vec![0u8; 16]; 16]).unwrap();
        let clues_16 = serde_json::to_string(&vec![Vec::<usize>::new(); 16]).unwrap();
        assert!(verify_nonogram(&grid_16, &clues_16, &clues_16).is_err());

        let oversized_json = " ".repeat(MAX_JSON_BYTES + 1);
        assert!(verify_nonogram(&oversized_json, "[[1]]", "[[1]]").is_err());
    }

    #[test]
    fn verifies_sudoku_4x4_6x6_9x9_and_reports_conflicts() {
        let valid_4x4 = "[[1,2,3,4],[3,4,1,2],[2,1,4,3],[4,3,2,1]]";
        let res4 = verify_sudoku(valid_4x4, 2, 2).unwrap();
        assert!(res4.solved);
        assert_eq!(res4.filled_count, 16);
        assert_eq!(res4.total_cells, 16);
        assert!(res4.conflicts.is_empty());

        let valid_6x6 = "[[1,2,3,4,5,6],[4,5,6,1,2,3],[2,3,1,5,6,4],[5,6,4,2,3,1],[3,1,2,6,4,5],[6,4,5,3,1,2]]";
        let res6 = verify_sudoku(valid_6x6, 2, 3).unwrap();
        assert!(res6.solved);
        assert_eq!(res6.filled_count, 36);
        assert_eq!(res6.total_cells, 36);

        let valid_9x9 = "[[5,3,4,6,7,8,9,1,2],[6,7,2,1,9,5,3,4,8],[1,9,8,3,4,2,5,6,7],[8,5,9,7,6,1,4,2,3],[4,2,6,8,5,3,7,9,1],[7,1,3,9,2,4,8,5,6],[9,6,1,5,3,7,2,8,4],[2,8,7,4,1,9,6,3,5],[3,4,5,2,8,6,1,7,9]]";
        let res9 = verify_sudoku(valid_9x9, 3, 3).unwrap();
        assert!(res9.solved);
        assert_eq!(res9.total_cells, 81);

        let conflict_4x4 = "[[1,1,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]]";
        let bad = verify_sudoku(conflict_4x4, 2, 2).unwrap();
        assert!(!bad.solved);
        assert_eq!(bad.filled_count, 2);
        assert_eq!(
            bad.conflicts,
            vec![CellCoord { row: 0, col: 0 }, CellCoord { row: 0, col: 1 }]
        );

        assert!(verify_sudoku(valid_4x4, 3, 2).is_err());
        assert!(verify_sudoku("[[5,2,3,4],[3,4,1,2],[2,1,4,3],[4,3,2,1]]", 2, 2).is_err());
    }

    #[test]
    fn checks_sliding_puzzle_solvability_for_odd_and_even_widths() {
        let solved_3x3 = check_sliding_puzzle("[1,2,3,4,5,6,7,8,0]", 3).unwrap();
        assert!(solved_3x3.solvable);
        assert!(solved_3x3.solved);
        assert_eq!(solved_3x3.inversions, 0);
        assert_eq!(solved_3x3.blank_row_from_bottom, 1);

        let unsolvable_3x3 = check_sliding_puzzle("[1,2,3,4,5,6,8,7,0]", 3).unwrap();
        assert!(!unsolvable_3x3.solvable);
        assert!(!unsolvable_3x3.solved);
        assert_eq!(unsolvable_3x3.inversions, 1);

        let solvable_4x4 =
            check_sliding_puzzle("[1,2,3,4,5,6,7,8,9,10,11,0,13,14,15,12]", 4).unwrap();
        assert!(solvable_4x4.solvable);
        assert!(!solvable_4x4.solved);
        assert_eq!(solvable_4x4.inversions, 3);
        assert_eq!(solvable_4x4.blank_row_from_bottom, 2);

        let unsolvable_4x4 =
            check_sliding_puzzle("[1,2,3,4,5,6,7,8,9,10,11,12,13,15,14,0]", 4).unwrap();
        assert!(!unsolvable_4x4.solvable);
        assert!(!unsolvable_4x4.solved);

        assert!(check_sliding_puzzle("[1,2,3,0]", 1).is_err());
        assert!(check_sliding_puzzle("[1,1,2,0]", 2).is_err());
    }

    #[test]
    fn evaluates_deterministic_state_machine_and_halts_cleanly() {
        let transitions = r#"[
            {"from":"LOCKED","symbol":"A","to":"STAGE1"},
            {"from":"STAGE1","symbol":"B","to":"UNLOCKED"},
            {"from":"UNLOCKED","symbol":"R","to":"LOCKED"}
        ]"#;

        let accepted =
            evaluate_state_machine(transitions, "LOCKED", "UNLOCKED", r#"["A","B"]"#).unwrap();
        assert!(accepted.accepted);
        assert_eq!(accepted.final_state, "UNLOCKED");
        assert_eq!(accepted.trace, vec!["LOCKED", "STAGE1", "UNLOCKED"]);
        assert_eq!(accepted.halted_at, None);

        let halted =
            evaluate_state_machine(transitions, "LOCKED", "UNLOCKED", r#"["A","B","Z"]"#).unwrap();
        assert!(!halted.accepted);
        assert_eq!(halted.final_state, "UNLOCKED");
        assert_eq!(halted.halted_at, Some(2));

        let too_many = serde_json::to_string(&vec!["A"; 65]).unwrap();
        assert!(evaluate_state_machine(transitions, "LOCKED", "UNLOCKED", &too_many).is_err());

        let too_many_transitions: Vec<StateTransition> = (0..257)
            .map(|i| StateTransition {
                from: format!("S{i}"),
                symbol: "a".to_string(),
                to: "S0".to_string(),
            })
            .collect();
        let too_many_transitions_json = serde_json::to_string(&too_many_transitions).unwrap();
        assert!(
            evaluate_state_machine(&too_many_transitions_json, "S0", "S0", "[]").is_err()
        );
        assert!(evaluate_state_machine(transitions, " ", "UNLOCKED", "[]").is_err());
        assert!(evaluate_state_machine(transitions, "LOCKED", "", "[]").is_err());
    }
}
