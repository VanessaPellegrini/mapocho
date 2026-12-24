//! Local retrospective comparisons. Report individual differences, never a safety class.
use super::{ResultValue, result_ok};
use chrono::{Datelike, Months, NaiveDate as Day};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Query {
    release: String,
    reach: String,
    as_of: Day,
    event: Day,
    target: String,
    flow_range: [f64; 2],
    flow_basis: String,
    records: Vec<Observation>,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Flow {
    m3_s: f64,
    source: String,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Observation {
    id: String,
    revision: u32,
    source: String,
    site: String,
    sampled: Day,
    issued: Day,
    medium: String,
    parameter: String,
    unit: String,
    fraction: Option<String>,
    method: Option<String>,
    flow: Option<Flow>,
    result: ResultValue,
}
#[derive(Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
enum Status {
    Target,
    Unavailable,
    BeforeEvent,
    Superseded,
    Missing,
    Withdrawn,
    Incomplete,
    Site,
    Protocol,
    Outside,
    Month,
    FlowMissing,
    FlowRange,
    Bounded,
    Comparable,
}
#[derive(Serialize)]
struct Row<'a> {
    record: &'a Observation,
    status: Status,
    delta: Option<f64>,
}
#[derive(Serialize)]
struct Year {
    start: Day,
    end: Day,
    quantified: usize,
    bounded: usize,
}
#[derive(Serialize)]
pub struct Report<'a> {
    release: &'a str,
    reach: &'a str,
    as_of: Day,
    event: Day,
    flow_range: [f64; 2],
    flow_basis: &'a str,
    target_status: Status,
    years: Vec<Year>,
    rows: Vec<Row<'a>>,
}
type Check<T> = Result<T, &'static str>;
fn label(s: &str) -> bool {
    !s.trim().is_empty() && s.len() <= 256
}
fn validate_query(q: &Query) -> Check<()> {
    let [low, high] = q.flow_range;
    if ![&q.release, &q.reach, &q.flow_basis, &q.target]
        .into_iter()
        .all(|s| label(s))
    {
        return Err("Missing series context");
    }
    if low <= 0. || low > high || !(1..=4096).contains(&q.records.len()) {
        return Err("Invalid flow interval or record count");
    }
    Ok(())
}
fn fields(r: &Observation) -> bool {
    [&r.id, &r.source, &r.site, &r.medium, &r.parameter, &r.unit]
        .into_iter()
        .all(|s| label(s))
        && r.fraction.as_deref().is_none_or(label)
        && r.method.as_deref().is_none_or(label)
}
fn valid(r: &Observation) -> bool {
    fields(r)
        && r.revision > 0
        && r.sampled <= r.issued
        && result_ok(&r.result)
        && r.flow
            .as_ref()
            .is_none_or(|f| f.m3_s >= 0. && label(&f.source))
}
fn identity(r: &Observation) -> (&str, Day, &str) {
    (&r.site, r.sampled, &r.parameter)
}
fn next(old: &&Observation, r: &Observation) -> bool {
    old.revision < r.revision && old.issued <= r.issued && identity(old) == identity(r)
}
type Latest<'a> = BTreeMap<&'a str, &'a Observation>;
fn latest(q: &Query) -> Check<Latest<'_>> {
    let mut previous = Latest::new();
    let mut visible = Latest::new();
    for r in &q.records {
        if !valid(r) || previous.get(r.id.as_str()).is_some_and(|old| !next(old, r)) {
            return Err("Invalid baseline record or revision");
        }
        previous.insert(&r.id, r);
        if r.issued <= q.as_of {
            visible.insert(&r.id, r);
        }
    }
    Ok(visible)
}
fn years(event: Day) -> Check<Vec<Year>> {
    // Anchor each boundary on the event itself, including for a leap-day event.
    let boundary = |n: u32| {
        event
            .checked_sub_months(Months::new(n * 12))
            .ok_or("Invalid anniversary")
    };
    (1..=5)
        .rev()
        .map(|n| {
            Ok(Year {
                start: boundary(n)?,
                end: boundary(n - 1)?,
                quantified: 0,
                bounded: 0,
            })
        })
        .collect()
}
fn documented(text: &str) -> Option<&str> {
    const PLACEHOLDERS: [&str; 12] = [
        "unknown",
        "unspecified",
        "sin especificar",
        "n/a",
        "desconocido",
        "sin dato",
        "s/d",
        "no informado",
        "sin información",
        "sin método",
        "-",
        "?",
    ];
    (!PLACEHOLDERS.contains(&text.trim().to_lowercase().as_str())).then_some(text)
}
fn protocol(r: &Observation) -> Option<(&str, &str, &str, &str, &str)> {
    Some((
        documented(&r.medium)?,
        documented(&r.parameter)?,
        documented(&r.unit)?,
        documented(r.method.as_deref()?)?,
        documented(r.fraction.as_deref()?)?,
    ))
}
fn eligibility(r: &Observation, q: &Query) -> Option<Status> {
    if protocol(r).is_none() || documented(&r.site).is_none() {
        return Some(Status::Incomplete);
    }
    let Some(flow) = &r.flow else {
        return Some(Status::FlowMissing);
    };
    if !(q.flow_range[0]..=q.flow_range[1]).contains(&flow.m3_s) {
        return Some(Status::FlowRange);
    }
    None
}
fn absent(r: &Observation) -> Option<Status> {
    match r.result {
        ResultValue::Missing => Some(Status::Missing),
        ResultValue::Withdrawn => Some(Status::Withdrawn),
        _ => None,
    }
}
fn target_status(current: Option<&Observation>, q: &Query) -> Status {
    let Some(r) = current else {
        return Status::Unavailable;
    };
    if r.sampled < q.event {
        return Status::BeforeEvent;
    }
    let present = if matches!(r.result, ResultValue::Below(_)) {
        Status::Bounded
    } else {
        Status::Target
    };
    absent(r).or_else(|| eligibility(r, q)).unwrap_or(present)
}
fn compatible(old: &Observation, now: &Observation, q: &Query) -> Status {
    if old.site != now.site {
        return Status::Site;
    }
    if old.sampled.month() != now.sampled.month() {
        return Status::Month;
    }
    if let Some(reason) = eligibility(old, q) {
        return reason;
    }
    if protocol(old) != protocol(now) {
        return Status::Protocol;
    }
    Status::Comparable
}
fn compare(old: &Observation, now: &Observation, q: &Query) -> (Status, Option<f64>) {
    let status = compatible(old, now, q);
    if status != Status::Comparable {
        return (status, None);
    }
    match (&old.result, &now.result) {
        (ResultValue::Value(a), ResultValue::Value(b)) => (Status::Comparable, Some(b - a)),
        _ => (Status::Bounded, None),
    }
}
fn history<'a>(
    r: &'a Observation,
    target: Option<&Observation>,
    q: &Query,
    years: &mut [Year],
) -> Row<'a> {
    let mut row = Row {
        record: r,
        status: Status::Unavailable,
        delta: None,
    };
    let Some(now) = target else { return row };
    let Some(year) = years
        .iter_mut()
        .find(|y| y.start <= r.sampled && r.sampled < y.end)
    else {
        row.status = Status::Outside;
        return row;
    };
    (row.status, row.delta) = compare(r, now, q);
    year.quantified += usize::from(row.status == Status::Comparable);
    year.bounded += usize::from(row.status == Status::Bounded);
    row
}
fn existing(r: &Observation, q: &Query, active: &Latest<'_>) -> Option<Status> {
    if active[r.id.as_str()].revision != r.revision {
        return Some(Status::Superseded);
    }
    if r.id == q.target {
        return Some(Status::Target);
    }
    absent(r)
}
pub fn review(q: &Query) -> Check<Report<'_>> {
    validate_query(q)?;
    let active = latest(q)?;
    let current = active.get(q.target.as_str()).copied();
    let target_status = target_status(current, q);
    let target = current.filter(|_| target_status == Status::Target);
    let mut years = years(q.event)?;
    let rows = q
        .records
        .iter()
        .filter(|r| r.issued <= q.as_of)
        .map(|record| {
            if let Some(status) = existing(record, q, &active) {
                Row {
                    record,
                    status,
                    delta: None,
                }
            } else {
                history(record, target, q, &mut years)
            }
        })
        .collect();
    Ok(Report {
        release: &q.release,
        reach: &q.reach,
        as_of: q.as_of,
        event: q.event,
        flow_range: q.flow_range,
        flow_basis: &q.flow_basis,
        target_status,
        years,
        rows,
    })
}
