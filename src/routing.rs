//! Discrete travel delays, complete mixing at junctions and conservative splits.
//! Synthetic experiments begin with empty links. No flows come from map geometry.
use petgraph::{algo::is_cyclic_directed, graphmap::DiGraphMap};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, BTreeSet};

type Check<T> = Result<T, &'static str>;
type Interval = [usize; 2];
const SOLVER: &str = "mix-delay-v1";
const TOLERANCE: f64 = 1e-9;

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Scenario {
    solver: String,
    seconds: u32,
    steps: usize,
    sources: Vec<Source>,
    links: Vec<Link>,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Source {
    node: String,
    m3_s: f64,
    kg_s: f64,
    pulse: Interval,
}
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
enum Allocation {
    Share(f64),
    Remainder,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Link {
    from: String,
    to: String,
    lag: usize,
    allocation: Allocation,
    closed: Vec<Interval>,
}
#[derive(Clone, Copy, Default, Serialize)]
struct Amount {
    m3: f64,
    kg: f64,
}
fn scaled(amount: f64, share: f64) -> Check<f64> {
    let part = amount * share;
    if amount > 0. && share > 0. && !part.is_normal() {
        return Err("Unrepresentable split");
    }
    Ok(part)
}
impl Amount {
    fn add(&mut self, other: Self) {
        self.m3 += other.m3;
        self.kg += other.kg;
    }
    fn fraction(self, share: f64) -> Check<Self> {
        Ok(Self {
            m3: scaled(self.m3, share)?,
            kg: scaled(self.kg, share)?,
        })
    }
    fn sample(self, seconds: f64) -> Sample {
        Sample {
            m3_s: self.m3 / seconds,
            kg: self.kg,
            mg_l: (self.m3 > 0.).then(|| 1000. * self.kg / self.m3),
        }
    }
}
#[derive(Serialize)]
struct Sample {
    m3_s: f64,
    kg: f64,
    mg_l: Option<f64>,
}
#[derive(Serialize)]
struct Station {
    outlet: bool,
    total: Amount,
    series: Vec<Sample>,
}
#[derive(Default, Serialize)]
struct Balance {
    input: Amount,
    out: Amount,
    transit: Amount,
    error: Amount,
}
#[derive(Serialize)]
pub struct Run {
    solver: &'static str,
    version: &'static str,
    input_sha256: String,
    output_sha256: String,
    tolerance: f64,
    balance: Balance,
    nodes: BTreeMap<String, Station>,
}

fn valid_window([start, end]: Interval, steps: usize) -> bool {
    start < end && end <= steps
}
fn valid_source(s: &Source, steps: usize) -> bool {
    (1e-6..=1e6).contains(&s.m3_s) && (0.0..=1e6).contains(&s.kg_s) && valid_window(s.pulse, steps)
}
fn valid_label(id: &str) -> bool {
    (1..=64).contains(&id.len())
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_".contains(&b))
}
fn valid_control(link: &Link, steps: usize) -> bool {
    if !link
        .closed
        .iter()
        .all(|&window| valid_window(window, steps))
    {
        return false;
    }
    match link.allocation {
        Allocation::Share(f) => (0.0..=1.).contains(&f),
        Allocation::Remainder => link.closed.is_empty(),
    }
}
fn valid_link(link: &Link, steps: usize) -> bool {
    (1..=720).contains(&link.lag)
        && link.closed.len() <= 32
        && [link.from.as_str(), link.to.as_str()]
            .into_iter()
            .all(valid_label)
        && valid_control(link, steps)
}
fn fits_grid(count: usize, steps: usize, previous_limit: usize) -> bool {
    (1..=512).contains(&count) && count * steps <= previous_limit * 720
}
fn check_dimensions(s: &Scenario) -> Check<()> {
    if s.solver != SOLVER || !(1..=3600).contains(&s.seconds) || !(1..=720).contains(&s.steps) {
        return Err("Unsupported routing solver or time grid");
    }
    if !(1..=32).contains(&s.sources.len()) || !fits_grid(s.links.len(), s.steps, 128) {
        return Err("Invalid routing dimensions");
    }
    Ok(())
}
struct Split<'a> {
    branches: Vec<(&'a Link, f64)>,
    remainder: &'a Link,
}
fn split(links: Vec<&Link>) -> Check<Split<'_>> {
    let mut rest = None;
    let mut branches = Vec::new();
    let mut sum = 0.;
    for link in links {
        if let Allocation::Share(f) = link.allocation {
            sum += f;
            branches.push((link, f));
        } else if rest.replace(link).is_some() {
            return Err("Multiple remainder links");
        }
    }
    if sum > 1. {
        return Err("Overflowing split");
    }
    Ok(Split {
        branches,
        remainder: rest.ok_or("Missing remainder link")?,
    })
}
type Network<'a> = BTreeMap<&'a str, Vec<&'a Link>>;
fn validate_sources(s: &Scenario, network: &Network) -> Check<()> {
    let mut supplied: BTreeSet<&str> = s.links.iter().map(|e| e.to.as_str()).collect();
    for source in &s.sources {
        if !network.contains_key(source.node.as_str()) || !valid_source(source, s.steps) {
            return Err("Invalid source");
        }
        supplied.insert(&source.node);
    }
    if supplied.len() != network.len() {
        return Err("Missing source at network boundary");
    }
    Ok(())
}
fn network(s: &Scenario) -> Check<Network<'_>> {
    check_dimensions(s)?;
    let mut links = Network::new();
    let mut graph = DiGraphMap::<&str, ()>::new();
    for e in &s.links {
        if !valid_link(e, s.steps) {
            return Err("Invalid link or closure");
        }
        graph.add_edge(e.from.as_str(), e.to.as_str(), ());
        links.entry(&e.from).or_default().push(e);
        links.entry(&e.to).or_default();
    }
    if !fits_grid(links.len(), s.steps, 96) || is_cyclic_directed(&graph) {
        return Err("Expected a bounded acyclic network");
    }
    validate_sources(s, &links)?;
    Ok(links)
}

type Calendar<'a> = BTreeMap<&'a str, Vec<Amount>>;
fn feed(s: &Scenario, calendar: &mut Calendar, balance: &mut Balance) {
    let dt = f64::from(s.seconds);
    for src in &s.sources {
        let [a, b] = src.pulse;
        let cells = calendar
            .get_mut(src.node.as_str())
            .expect("validated source");
        for (t, cell) in cells.iter_mut().enumerate() {
            let kg = if (a..b).contains(&t) {
                src.kg_s * dt
            } else {
                0.
            };
            let incoming = Amount {
                m3: src.m3_s * dt,
                kg,
            };
            cell.add(incoming);
            balance.input.add(incoming);
        }
    }
}
fn send(calendar: &mut Calendar, transit: &mut Amount, link: &Link, t: usize, load: Amount) {
    let cells = calendar
        .get_mut(link.to.as_str())
        .expect("validated destination");
    if let Some(arrival) = cells.get_mut(t + link.lag) {
        arrival.add(load);
    } else {
        transit.add(load);
    }
}
fn distribute(
    calendar: &mut Calendar,
    transit: &mut Amount,
    junction: &Split,
    t: usize,
    load: Amount,
) -> Check<()> {
    let mut used = 0.;
    for &(link, f) in &junction.branches {
        if link.closed.iter().any(|&[a, b]| (a..b).contains(&t)) {
            continue;
        }
        send(calendar, transit, link, t, load.fraction(f)?);
        used += f;
    }
    send(
        calendar,
        transit,
        junction.remainder,
        t,
        load.fraction(1. - used)?,
    );
    Ok(())
}
fn simulate(
    s: &Scenario,
    network: Network,
    balance: &mut Balance,
) -> Check<BTreeMap<String, Station>> {
    let mut calendar: Calendar = network
        .keys()
        .map(|&id| (id, vec![Amount::default(); s.steps]))
        .collect();
    feed(s, &mut calendar, balance);
    let mut splits = Vec::new();
    for (id, links) in network {
        if !links.is_empty() {
            splits.push((id, split(links)?));
        }
    }
    for t in 0..s.steps {
        for (id, junction) in &splits {
            let incoming = calendar[id][t];
            distribute(&mut calendar, &mut balance.transit, junction, t, incoming)?;
        }
    }
    Ok(stations(s, calendar, balance))
}
fn stations(s: &Scenario, calendar: Calendar, balance: &mut Balance) -> BTreeMap<String, Station> {
    let mut result = BTreeMap::new();
    for (id, cells) in calendar {
        let outlet = !s.links.iter().any(|e| e.from == id);
        let mut total = Amount::default();
        for cell in &cells {
            total.add(*cell);
        }
        if outlet {
            balance.out.add(total);
        }
        let series = cells
            .into_iter()
            .map(|c| c.sample(s.seconds.into()))
            .collect();
        result.insert(
            id.to_owned(),
            Station {
                outlet,
                total,
                series,
            },
        );
    }
    result
}
fn residual(input: f64, out: f64, transit: f64) -> Check<f64> {
    let error = input - out - transit;
    if !error.is_finite() || error.abs() > TOLERANCE * input.max(1.) {
        return Err("Routing budget mismatch");
    }
    Ok(error)
}
fn digest(value: impl Serialize) -> Check<String> {
    let bytes = serde_json::to_vec(&value).map_err(|_| "Cannot encode run")?;
    use std::fmt::Write;
    let mut hex = String::with_capacity(64);
    for byte in Sha256::digest(bytes) {
        write!(hex, "{byte:02x}").map_err(|_| "Cannot format checksum")?;
    }
    Ok(hex)
}
pub fn route(s: &Scenario) -> Check<Run> {
    let mut b = Balance::default();
    let nodes = simulate(s, network(s)?, &mut b)?;
    b.error.m3 = residual(b.input.m3, b.out.m3, b.transit.m3)?;
    b.error.kg = residual(b.input.kg, b.out.kg, b.transit.kg)?;
    Ok(Run {
        solver: SOLVER,
        version: env!("CARGO_PKG_VERSION"),
        input_sha256: digest(s)?,
        output_sha256: digest((&b, &nodes))?,
        tolerance: TOLERANCE,
        balance: b,
        nodes,
    })
}
