//! Synthetic finite-volume experiment. Uniform cross-section, one-way velocity,
//! closed diffusive boundaries and an advective outlet split into two collectors.
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Experiment {
    pub cells: usize,
    pub steps: usize,
    pub cell_metres: f64,
    pub seconds: f64,
    pub velocity: f64,
    pub dispersion: f64,
    pub load_kg: f64,
    pub diversion: f64,
    // First-order transfer rates in inverse seconds.
    pub settling: f64,
    pub resuspension: f64,
    pub infiltration: f64,
    pub uptake: f64,
    pub release: f64,
}
#[derive(Default, Clone, Copy, Serialize)]
pub struct Storage {
    pub water: f64,
    pub bed: f64,
    pub aquifer: f64,
    pub biota: f64,
}
impl Storage {
    fn total(&self) -> f64 {
        self.water + self.bed + self.aquifer + self.biota
    }
    fn transfer(self, e: &Experiment) -> Self {
        let bed = e.seconds * (self.water * e.settling - self.bed * e.resuspension);
        let biota = e.seconds * (self.water * e.uptake - self.biota * e.release);
        let aquifer = e.seconds * self.water * e.infiltration;
        Self {
            water: self.water - (bed + biota + aquifer),
            bed: self.bed + bed,
            biota: self.biota + biota,
            aquifer: self.aquifer + aquifer,
        }
    }
}
#[derive(Serialize)]
pub struct Balance {
    pub cells: Vec<Storage>,
    pub canal_kg: f64,
    pub river_kg: f64,
    pub residual_kg: f64,
}
impl Experiment {
    fn courant(&self) -> f64 {
        self.velocity * self.seconds / self.cell_metres
    }
    fn diffusion(&self) -> f64 {
        self.dispersion * self.seconds / self.cell_metres.powi(2)
    }
    fn stable(&self) -> bool {
        let losses = self.seconds * (self.settling + self.infiltration + self.uptake);
        [
            self.courant() + 2. * self.diffusion() + losses,
            self.seconds * self.resuspension,
            self.seconds * self.release,
        ]
        .iter()
        .all(|rate| (0.0..=1.0).contains(rate))
    }
    fn valid_rates(&self) -> bool {
        [
            self.velocity,
            self.dispersion,
            self.settling,
            self.resuspension,
            self.infiltration,
            self.uptake,
            self.release,
        ]
        .iter()
        .all(|r| r.is_finite() && *r >= 0.)
    }
    fn valid_grid(&self) -> bool {
        (1..=1000).contains(&self.cells)
            && self.steps <= 10000
            && [self.cell_metres, self.seconds, self.load_kg]
                .iter()
                .all(|v| v.is_finite() && *v > 0.)
    }
    fn check(&self) -> Result<(), &'static str> {
        if !self.valid_grid() || !self.valid_rates() || !(0.0..=1.0).contains(&self.diversion) {
            return Err("Invalid experiment");
        }
        if !self.stable() {
            return Err("Unstable step");
        }
        Ok(())
    }
}
fn advance(old: &[Storage], next: &mut [Storage], e: &Experiment) -> f64 {
    for (new, prev) in next.iter_mut().zip(old) {
        *new = prev.transfer(e)
    }
    for (i, pair) in old.windows(2).enumerate() {
        let flux = e.courant() * pair[0].water + e.diffusion() * (pair[0].water - pair[1].water);
        next[i].water -= flux;
        next[i + 1].water += flux;
    }
    let last = e.cells - 1;
    let outflow = e.courant() * old[last].water;
    next[last].water -= outflow;
    outflow
}

pub fn simulate(e: &Experiment) -> Result<Balance, &'static str> {
    e.check()?;
    let mut cells = vec![Storage::default(); e.cells];
    let mut next = cells.clone();
    cells[0].water = e.load_kg;
    let mut outflow = 0.;
    for _ in 0..e.steps {
        outflow += advance(&cells, &mut next, e);
        std::mem::swap(&mut cells, &mut next);
    }
    let residual_kg = e.load_kg - outflow - cells.iter().map(Storage::total).sum::<f64>();
    if !residual_kg.is_finite() {
        return Err("Non-finite mass");
    }
    let canal_kg = outflow * e.diversion;
    Ok(Balance {
        cells,
        canal_kg,
        river_kg: outflow - canal_kg,
        residual_kg,
    })
}
