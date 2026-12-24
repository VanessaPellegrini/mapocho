//! Travel envelopes on an ordered main stem, in metres and elapsed minutes.
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
pub struct Journey {
    sectors: Vec<Sector>,
    duration_min: u32,
    lag_min: u32,
    at_min: f64,
}

#[derive(Deserialize)]
#[serde(untagged, deny_unknown_fields)]
enum HydraulicInput {
    Speed {
        meters: f64,
        slow: f64,
        fast: f64,
    },
    Discharge {
        meters: f64,
        q_min: f64,
        q_max: f64,
        area: f64,
    },
}

impl TryFrom<HydraulicInput> for Sector {
    type Error = &'static str;
    fn try_from(input: HydraulicInput) -> Result<Self, Self::Error> {
        match input {
            HydraulicInput::Speed { meters, slow, fast } => Ok(Self { meters, slow, fast }),
            HydraulicInput::Discharge {
                meters,
                q_min,
                q_max,
                area,
            } => {
                if area <= 0. {
                    return Err("Invalid wetted area");
                }
                Ok(Self {
                    meters,
                    slow: q_min / area,
                    fast: q_max / area,
                })
            }
        }
    }
}

#[derive(Deserialize)]
#[serde(try_from = "HydraulicInput")]
struct Sector {
    meters: f64,
    slow: f64,
    fast: f64,
}

#[derive(Serialize)]
pub struct Report {
    stops: Vec<[f64; 2]>,
    span: Option<[f64; 2]>,
}

impl Sector {
    fn valid(&self) -> bool {
        (0.01..=1_000_000.).contains(&self.meters)
            && (0.05..=10.).contains(&self.slow)
            && (self.slow..=10.).contains(&self.fast)
    }
}

fn validate(q: &Journey) -> Result<(), &'static str> {
    if !(1..=64).contains(&q.sectors.len()) || !q.sectors.iter().all(Sector::valid) {
        return Err("Invalid distance or speed interval");
    }
    if !(1..=44640).contains(&q.duration_min) || q.lag_min > 10080 {
        return Err("Invalid source window");
    }
    if !(0.0..=525600.0).contains(&q.at_min) {
        return Err("Invalid playback time");
    }
    Ok(())
}

pub fn travel(q: &Journey) -> Result<Report, &'static str> {
    validate(q)?;
    let mut first = f64::from(q.lag_min);
    let mut last = first + f64::from(q.duration_min);
    let mut stops = Vec::new();
    let (mut tail, mut head) = (0., 0.);
    for s in &q.sectors {
        head += ((q.at_min - first) * 60. * s.fast).clamp(0., s.meters);
        tail += ((q.at_min - last) * 60. * s.slow).clamp(0., s.meters);
        first += s.meters / (60. * s.fast);
        last += s.meters / (60. * s.slow);
        stops.push([first, last]);
    }
    let span = (f64::from(q.lag_min)..=last)
        .contains(&q.at_min)
        .then_some([tail, head]);
    Ok(Report { stops, span })
}
