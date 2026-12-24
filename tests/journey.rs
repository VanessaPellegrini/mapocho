use mapocho::run;
use serde_json::{Value, json};

fn query() -> Value {
    serde_json::from_str(include_str!("../fixtures/journey.json")).unwrap()
}

fn check(at: u32) -> Value {
    let mut input = query();
    input["at_min"] = json!(at);
    serde_json::from_str(&run(&input.to_string()).unwrap()).unwrap()
}

#[test]
fn front_and_last_departure_accumulate_sector_delays() {
    let result = check(25);
    assert_eq!(result["stops"], json!([[15.0, 35.0], [25.0, 55.0]]));
    assert_eq!(result["span"], json!([600.0, 1800.0]));
    assert_eq!(check(20)["span"], json!([300.0, 1500.0]));
    assert_eq!(check(45)["span"], json!([1500.0, 1800.0]));
}

#[test]
fn no_tracer_before_the_reference_or_after_the_coast() {
    assert!(check(4)["span"].is_null());
    assert_eq!(check(5)["span"], json!([0.0, 0.0]));
    assert_eq!(check(55)["span"], json!([1800.0, 1800.0]));
    assert!(check(56)["span"].is_null());
}

#[test]
fn reject_unusable_or_unbounded_inputs() {
    for (key, value) in [
        ("slow", 0.),
        ("slow", 3.),
        ("fast", 50.),
        ("meters", -1.),
        ("meters", 1e20),
    ] {
        let mut bad = query();
        bad["sectors"][0][key] = json!(value);
        assert!(run(&bad.to_string()).is_err());
    }
    for (key, value) in [
        ("sectors", json!([])),
        ("sectors", json!(vec![query()["sectors"][0].clone(); 65])),
        ("lag_min", json!(-1)),
        ("duration_min", json!(0)),
        ("at_min", json!(1e10)),
    ] {
        let mut bad = query();
        bad[key] = value;
        assert!(run(&bad.to_string()).is_err());
    }
}

#[test]
fn discharge_requires_a_wetted_cross_section_and_preserves_units() {
    let mut q = query();
    q["sectors"][0] = json!({"meters":1200,"q_min":3,"q_max":6,"area":3});
    let answer: Value = serde_json::from_str(&run(&q.to_string()).unwrap()).unwrap();
    assert_eq!(answer, check(25));
    q["sectors"][0]["area"] = json!(0);
    assert!(run(&q.to_string()).is_err());
    q["sectors"][0]["area"] = json!(-1);
    assert!(run(&q.to_string()).is_err());
    q["sectors"][0] = json!({"meters":1200,"q_min":3,"q_max":6});
    assert!(run(&q.to_string()).is_err());
}
