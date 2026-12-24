//! Compare concentrations only against a matching, dated upper limit.
pub mod baseline;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(PartialEq, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Usage {
    Irrigation,
    Drinking,
    Ecosystem,
    Recreation,
    Livestock,
}

#[derive(Deserialize, PartialEq)]
struct Method {
    parameter: String,
    fraction: String,
    medium: String,
    method: String,
    unit: String,
}
#[derive(Deserialize)]
struct Reference {
    #[serde(flatten)]
    method: Method,
    usage: Usage,
    limit: f64,
    valid: (i32, i32),
    issued: i32,
    version: String,
    source: String,
}
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum ResultValue {
    Value(f64),
    Below(f64),
    Missing,
    Withdrawn,
}
#[derive(Deserialize)]
struct Record {
    id: String,
    revision: u32,
    site: String,
    sampled: i32,
    issued: i32,
    source: String,
    result: ResultValue,
    #[serde(flatten)]
    method: Method,
}
#[derive(Deserialize)]
pub struct Query {
    as_of: i32,
    usage: Usage,
    reference: Option<Reference>,
    records: Vec<Record>,
}
#[derive(Serialize)]
#[serde(rename_all = "snake_case")]
enum Assessment {
    Above,
    Within,
    BelowDetection,
    Indeterminate,
    Incompatible,
    Missing,
    Withdrawn,
    Superseded,
    NoReference,
}
#[derive(Serialize)]
pub struct Entry<'a> {
    id: &'a str,
    revision: u32,
    sampled: i32,
    issued: i32,
    source: &'a str,
    assessment: Assessment,
    reference: Option<(&'a str, &'a str)>,
}
fn present(fields: &[&str]) -> bool {
    fields.iter().all(|field| !field.trim().is_empty())
}
fn method_ok(m: &Method) -> bool {
    present(&[&m.parameter, &m.fraction, &m.medium, &m.method, &m.unit])
}
fn reference_ok(r: &Reference) -> bool {
    r.limit >= 0.
        && r.valid.0 <= r.valid.1
        && method_ok(&r.method)
        && present(&[&r.source, &r.version])
}
fn result_ok(value: &ResultValue) -> bool {
    match value {
        ResultValue::Value(v) => *v >= 0.,
        ResultValue::Below(limit) => *limit > 0.,
        _ => true,
    }
}
fn valid(r: &Record) -> bool {
    r.sampled <= r.issued
        && r.revision > 0
        && present(&[&r.id, &r.site, &r.source])
        && method_ok(&r.method)
        && result_ok(&r.result)
}
fn follows(new: &Record, old: &Record) -> bool {
    new.revision > old.revision
        && new.issued >= old.issued
        && new.site == old.site
        && new.sampled == old.sampled
}
fn latest(q: &Query) -> Result<BTreeMap<&str, u32>, &'static str> {
    let mut previous = BTreeMap::<&str, &Record>::new();
    let mut visible = BTreeMap::new();
    for row in &q.records {
        let last = previous.insert(&row.id, row);
        if !valid(row) || last.is_some_and(|old| !follows(row, old)) {
            return Err("Invalid result or revision order");
        }
        if row.issued <= q.as_of {
            visible.insert(row.id.as_str(), row.revision);
        }
    }
    Ok(visible)
}
fn applicable(r: &Reference, q: &Query, row: &Record) -> bool {
    r.issued <= q.as_of
        && r.usage == q.usage
        && r.method == row.method
        && (r.valid.0..=r.valid.1).contains(&row.sampled)
}
fn compare(value: f64, limit: f64, censored: bool) -> Assessment {
    match (value > limit, censored) {
        (true, true) => Assessment::Indeterminate,
        (false, true) => Assessment::BelowDetection,
        (true, false) => Assessment::Above,
        (false, false) => Assessment::Within,
    }
}
fn assess(q: &Query, row: &Record) -> Assessment {
    let (value, censored) = match row.result {
        ResultValue::Missing => return Assessment::Missing,
        ResultValue::Withdrawn => return Assessment::Withdrawn,
        ResultValue::Value(v) => (v, false),
        ResultValue::Below(v) => (v, true),
    };
    against(q, row, value, censored)
}
fn against(q: &Query, row: &Record, value: f64, censored: bool) -> Assessment {
    let Some(r) = &q.reference else {
        return Assessment::NoReference;
    };
    if !applicable(r, q, row) {
        return Assessment::Incompatible;
    }
    compare(value, r.limit, censored)
}
pub fn evaluate(q: &Query) -> Result<Vec<Entry<'_>>, &'static str> {
    if !q.reference.as_ref().is_none_or(reference_ok) {
        return Err("Invalid reference");
    }
    let active = latest(q)?;
    let reference = q
        .reference
        .as_ref()
        .filter(|r| r.issued <= q.as_of)
        .map(|r| (r.source.as_str(), r.version.as_str()));
    Ok(q.records
        .iter()
        .filter(|row| row.issued <= q.as_of)
        .map(|row| {
            let assessment = if active[row.id.as_str()] == row.revision {
                assess(q, row)
            } else {
                Assessment::Superseded
            };
            Entry {
                id: &row.id,
                revision: row.revision,
                sampled: row.sampled,
                issued: row.issued,
                source: &row.source,
                assessment,
                reference,
            }
        })
        .collect())
}
