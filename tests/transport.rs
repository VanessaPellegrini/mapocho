use mapocho::transport::{Experiment, simulate};

fn trial() -> Experiment {
    Experiment {
        cells: 12,
        steps: 30,
        cell_metres: 100.,
        seconds: 30.,
        velocity: 1.,
        dispersion: 3.,
        load_kg: 10.,
        diversion: 0.25,
        settling: 0.001,
        resuspension: 0.0001,
        infiltration: 0.0001,
        uptake: 0.0002,
        release: 0.00001,
    }
}
#[test]
fn balance_survives_reversible_transfers_and_diversion() {
    for steps in [0, 1, 5, 80, 300] {
        for diversion in [0., 0.5, 1.] {
            let input = Experiment {
                steps,
                diversion,
                ..trial()
            };
            let out = simulate(&input).unwrap();
            assert!(out.residual_kg.abs() < 1e-9);
            assert!(
                out.cells
                    .iter()
                    .all(|c| c.water >= 0. && c.bed >= 0. && c.aquifer >= 0. && c.biota >= 0.)
            );
            assert!((out.canal_kg - diversion * (out.canal_kg + out.river_kg)).abs() < 1e-9);
        }
    }
}
#[test]
fn exact_shift_and_collection_when_courant_is_one() {
    let mut input = Experiment {
        seconds: 100.,
        dispersion: 0.,
        settling: 0.,
        resuspension: 0.,
        infiltration: 0.,
        uptake: 0.,
        release: 0.,
        steps: 11,
        ..trial()
    };
    assert_eq!(simulate(&input).unwrap().cells[11].water, 10.);
    input.steps = 12;
    let out = simulate(&input).unwrap();
    assert_eq!((out.river_kg, out.canal_kg), (7.5, 2.5));
}
#[test]
fn reject_unstable_inputs_and_invalid_parameters() {
    for input in [
        Experiment {
            velocity: -1.,
            ..trial()
        },
        Experiment {
            diversion: 1.1,
            ..trial()
        },
        Experiment {
            seconds: 1000.,
            ..trial()
        },
        Experiment {
            cell_metres: 0.,
            ..trial()
        },
        Experiment {
            release: f64::NAN,
            ..trial()
        },
        Experiment {
            cells: 0,
            ..trial()
        },
    ] {
        assert!(simulate(&input).is_err())
    }
}
#[test]
fn diffusion_symmetry_and_internal_sources() {
    let input = Experiment {
        steps: 1,
        velocity: 0.,
        ..trial()
    };
    let out = simulate(&input).unwrap();
    assert!((out.cells[1].water - 0.09).abs() < 1e-10);
    assert_eq!(out.river_kg, 0.);
    assert!((out.cells[0].bed - 0.3).abs() < 1e-10);
    assert!((out.cells[0].aquifer - 0.03).abs() < 1e-10);
    assert!((out.cells[0].biota - 0.06).abs() < 1e-10);
}
