//! Route prefixes with explicit gate observations. Minutes share one clock.
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, VecDeque};

const LIMIT: usize = 512;
type Range = (i64, i64);
type Segment = (i64, i64, Passage);

#[derive(Deserialize)]
pub struct Query {
    release: String,
    revision: String,
    start: String,
    upstream: bool,
    window: Option<(i32, i32)>,
    links: Vec<Edge>,
}
#[derive(Deserialize)]
struct Edge {
    from: String,
    to: String,
    control: Option<String>,
    travel: Option<(u32, u32)>,
    #[serde(default)]
    records: Vec<Record>,
}
#[derive(Deserialize)]
struct Record {
    start: i32,
    end: i32,
    action: Action,
    source: String,
}
#[derive(Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Action {
    Order,
    Open,
    Closed,
}

#[derive(Serialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Passage {
    Structural,
    Unknown,
    Open,
    Closed,
    Conflict,
}

#[derive(Serialize)]
pub struct Report {
    release: String,
    revision: String,
    steps: Vec<Step>,
    truncated: bool,
    cycles: usize,
}
#[derive(Serialize)]
struct Step {
    parent: Option<usize>,
    path: Vec<String>,
    link: usize,
    control: Option<String>,
    intervals: Vec<Segment>,
    sources: BTreeSet<String>,
}
struct Cursor {
    parent: Option<usize>,
    path: Vec<String>,
    windows: Vec<Range>,
}
fn valid_id(id: &str) -> bool {
    !id.trim().is_empty() && id.len() <= 256
}
fn valid_edge(edge: &Edge) -> bool {
    valid_id(&edge.from)
        && valid_id(&edge.to)
        && edge.control.as_deref().is_none_or(valid_id)
        && edge.travel.is_none_or(|(lo, hi)| lo <= hi)
        && valid_records(edge)
}
fn valid_records(edge: &Edge) -> bool {
    if !edge.records.is_empty() && edge.control.is_none() {
        return false;
    }
    edge.records.len() <= 64
        && edge
            .records
            .iter()
            .all(|r| r.start < r.end && valid_id(&r.source))
}
fn validate(q: &Query) -> Result<(), &'static str> {
    if !valid_id(&q.release) || !valid_id(&q.revision) {
        return Err("Missing revision");
    }
    if q.window.is_some_and(|(a, b)| a > b) {
        return Err("Invalid passage window");
    }
    validate_links(&q.links, &q.start)
}
fn validate_links(edges: &[Edge], start: &str) -> Result<(), &'static str> {
    if edges.len() > 2048 || !edges.iter().all(valid_edge) {
        return Err("Invalid network or control record");
    }
    if !edges.iter().any(|e| e.from == start || e.to == start) {
        return Err("Unknown start");
    }
    Ok(())
}
fn passage(edge: &Edge, minute: i64) -> Passage {
    if edge.control.is_none() {
        return Passage::Structural;
    }
    let active = |r: &&Record| i64::from(r.start) <= minute && minute < i64::from(r.end);
    let has = |action| {
        edge.records
            .iter()
            .filter(active)
            .any(|r| r.action == action)
    };
    match (has(Action::Open), has(Action::Closed)) {
        (true, true) => Passage::Conflict,
        (true, false) => Passage::Open,
        (false, true) => Passage::Closed,
        _ => Passage::Unknown,
    }
}
fn partition(edge: &Edge, (lo, hi): Range, sources: &mut BTreeSet<String>) -> Vec<Segment> {
    let mut cuts = vec![lo, hi + 1];
    for r in &edge.records {
        let (a, b) = (i64::from(r.start), i64::from(r.end));
        if b <= lo || a > hi {
            continue;
        }
        sources.insert(r.source.clone());
        cuts.extend([a.max(lo), b.min(hi + 1)]);
    }
    cuts.sort_unstable();
    cuts.dedup();
    cuts.windows(2)
        .map(|p| (p[0], p[1] - 1, passage(edge, p[0])))
        .collect()
}
fn transit(windows: &[Range], edge: &Edge, reverse: bool) -> Vec<Range> {
    let Some((min, max)) = edge.travel else {
        return Vec::new();
    };
    let (a, b) = (i64::from(min), i64::from(max));
    let (low, high) = if reverse { (-b, -a) } else { (a, b) };
    let mut result: Vec<Range> = Vec::new();
    for &(start, end) in windows {
        if let Some(last) = result.last_mut().filter(|last| last.1 + 1 >= start + low) {
            last.1 = last.1.max(end + high)
        } else {
            result.push((start + low, end + high))
        }
    }
    result
}
fn assess(cursor: &Cursor, index: usize, edge: &Edge, reverse: bool) -> Step {
    let mut path = cursor.path.clone();
    if reverse {
        path.insert(0, edge.from.clone())
    } else {
        path.push(edge.to.clone())
    }
    let windows = if reverse {
        transit(&cursor.windows, edge, true)
    } else {
        cursor.windows.clone()
    };
    let mut sources = BTreeSet::new();
    let intervals = windows
        .into_iter()
        .flat_map(|w| partition(edge, w, &mut sources))
        .collect();
    Step {
        parent: cursor.parent,
        path,
        link: index,
        control: edge.control.clone(),
        intervals,
        sources,
    }
}
fn advance(step: &Step, edge: &Edge, parent: usize, reverse: bool) -> Option<Cursor> {
    let viable: Vec<_> = step
        .intervals
        .iter()
        .filter(|s| s.2 != Passage::Closed)
        .map(|s| (s.0, s.1))
        .collect();
    if !step.intervals.is_empty() && viable.is_empty() {
        return None;
    }
    let windows = if reverse {
        viable
    } else {
        transit(&viable, edge, false)
    };
    Some(Cursor {
        parent: Some(parent),
        path: step.path.clone(),
        windows,
    })
}
fn adjacent<'a>(links: &'a [Edge], cursor: &Cursor, reverse: bool) -> Vec<(usize, &'a Edge)> {
    links
        .iter()
        .enumerate()
        .filter(|(_, edge)| {
            if reverse {
                cursor.path.first() == Some(&edge.to)
            } else {
                cursor.path.last() == Some(&edge.from)
            }
        })
        .collect()
}
fn extend(cursor: &Cursor, q: &Query, queue: &mut VecDeque<Cursor>, report: &mut Report) {
    for (index, edge) in adjacent(&q.links, cursor, q.upstream) {
        let next = if q.upstream { &edge.from } else { &edge.to };
        if cursor.path.contains(next) {
            report.cycles += 1;
            continue;
        }
        if report.steps.len() == LIMIT || cursor.path.len() >= 64 {
            report.truncated = true;
            return;
        }
        let step = assess(cursor, index, edge, q.upstream);
        queue.extend(advance(&step, edge, report.steps.len(), q.upstream));
        report.steps.push(step);
    }
}
pub fn trace(q: Query) -> Result<Report, &'static str> {
    validate(&q)?;
    let mut report = Report {
        release: q.release.clone(),
        revision: q.revision.clone(),
        steps: vec![],
        truncated: false,
        cycles: 0,
    };
    let windows = q
        .window
        .into_iter()
        .map(|(a, b)| (i64::from(a), i64::from(b)))
        .collect();
    let mut queue = VecDeque::from([Cursor {
        parent: None,
        path: vec![q.start.clone()],
        windows,
    }]);
    while let Some(cursor) = queue.pop_front() {
        extend(&cursor, &q, &mut queue, &mut report);
        if report.truncated {
            break;
        }
    }
    Ok(report)
}
