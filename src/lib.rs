pub mod journey;
pub mod paths;
pub mod quality;
pub mod routing;
pub mod transport;
use petgraph::graphmap::DiGraphMap;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, VecDeque};

#[derive(Debug, Copy, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum State {
    Closed,
    Unknown,
    Open,
}

#[derive(Clone, Deserialize)]
pub struct Link {
    pub from: String,
    pub to: String,
    pub state: State,
}
#[derive(Deserialize)]
pub struct Query {
    pub start: String,
    pub upstream: bool,
    pub links: Vec<Link>,
}

fn network(query: &Query) -> DiGraphMap<&str, State> {
    let mut graph = DiGraphMap::new();
    for edge in &query.links {
        let (a, b) = (edge.from.as_str(), edge.to.as_str());
        let (from, to) = if query.upstream { (b, a) } else { (a, b) };
        let previous = graph
            .edge_weight(from, to)
            .copied()
            .unwrap_or(State::Closed);
        graph.add_edge(from, to, previous.max(edge.state));
    }
    graph
}

/// Widest path in a three-state lattice. A node can improve at most twice.
pub fn trace(query: Query) -> Result<BTreeMap<String, State>, &'static str> {
    let graph = network(&query);
    let start = query.start.as_str();
    if !graph.contains_node(start) {
        return Err("Unknown start");
    }
    let mut best = BTreeMap::from([(query.start.clone(), State::Open)]);
    let mut queue = VecDeque::from([start]);
    while let Some(from) = queue.pop_front() {
        for (_, to, state) in graph.edges(from) {
            let next = best[from].min(*state);
            if next > best.get(to).copied().unwrap_or(State::Closed) {
                best.insert(to.to_owned(), next);
                queue.push_back(to);
            }
        }
    }
    Ok(best)
}

fn at(minute: u16, records: &[(u16, u16, bool)]) -> State {
    let mut active = records
        .iter()
        .filter(|&&(a, b, _)| a <= minute && minute < b)
        .map(|x| x.2);
    let Some(first) = active.next() else {
        return State::Unknown;
    };
    if active.any(|value| value != first) {
        return State::Unknown;
    }
    if first { State::Open } else { State::Closed }
}

/// Passage window includes both endpoints. Operating intervals exclude their end.
pub fn evaluate(start: u16, end: u16, records: &[(u16, u16, bool)]) -> State {
    let initial = at(start, records);
    if start > end || (start..=end).any(|m| at(m, records) != initial) {
        State::Unknown
    } else {
        initial
    }
}

/// First-order conservative advection in equal cells. Last entry collects outflow.
pub fn pulse(cells: usize, courant: f64, steps: usize) -> Result<Vec<f64>, &'static str> {
    if !(1..=1000).contains(&cells) || !(0.0..=1.0).contains(&courant) || steps > 10000 {
        return Err("Invalid pulse settings");
    }
    let mut mass = vec![0.; cells + 1];
    mass[0] = 1.;
    for _ in 0..steps {
        for i in (0..cells).rev() {
            let transfer = mass[i] * courant;
            mass[i] -= transfer;
            mass[i + 1] += transfer;
        }
    }
    Ok(mass)
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
enum Request {
    Journey(journey::Journey),
    Routing(routing::Scenario),
    Quality(Box<quality::Query>),
    Baseline(Box<quality::baseline::Query>),
    Paths(paths::Query),
    Trace(Query),
    Transport(transport::Experiment),
    Gate {
        start: u16,
        end: u16,
        records: Vec<(u16, u16, bool)>,
    },
    Pulse {
        cells: usize,
        courant: f64,
        steps: usize,
    },
}

#[cfg_attr(target_arch = "wasm32", wasm_bindgen::prelude::wasm_bindgen)]
pub fn run(input: &str) -> Result<String, String> {
    let request = serde_json::from_str(input).map_err(|e| e.to_string())?;
    match request {
        Request::Journey(q) => serde_json::to_string(&journey::travel(&q)?),
        Request::Routing(s) => serde_json::to_string(&routing::route(&s)?),
        Request::Baseline(q) => serde_json::to_string(&quality::baseline::review(&q)?),
        Request::Quality(q) => serde_json::to_string(&quality::evaluate(&q)?),
        Request::Paths(q) => serde_json::to_string(&paths::trace(q)?),
        Request::Transport(e) => serde_json::to_string(&transport::simulate(&e)?),
        Request::Trace(query) => serde_json::to_string(&trace(query)?),
        Request::Gate {
            start,
            end,
            records,
        } => serde_json::to_string(&evaluate(start, end, &records)),
        Request::Pulse {
            cells,
            courant,
            steps,
        } => serde_json::to_string(&pulse(cells, courant, steps)?),
    }
    .map_err(|e| e.to_string())
}
#[cfg(target_arch = "wasm32")]
mod terrain;
