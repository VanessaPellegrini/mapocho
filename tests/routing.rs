use serde_json::{Value, json};

fn sample() -> Value {
    serde_json::from_str(include_str!("../fixtures/routing.json")).unwrap()
}
fn run(input: &Value) -> Value {
    serde_json::from_str(&mapocho::run(&input.to_string()).unwrap()).unwrap()
}
fn near(v: &Value, x: f64) {
    let measured = v.as_f64().unwrap();
    assert!((measured - x).abs() <= 1e-9, "{measured} != {x}");
}
#[test]
fn reference_balance_includes_outlet_and_in_flight_water() {
    let result = run(&sample());
    assert_eq!(result["solver"], "mix-delay-v1");
    let balance = &result["balance"];
    near(&balance["input"]["m3"], 9600.);
    near(&balance["input"]["kg"], 1.44);
    near(&balance["transit"]["kg"], 0.);
    near(&balance["out"]["kg"], 1.44);
    near(&balance["error"]["m3"], 0.);
    near(&balance["error"]["kg"], 0.);
    let nodes = &result["nodes"];
    assert_eq!(nodes["north"]["outlet"], true);
    assert_eq!(nodes["junction"]["outlet"], false);
    near(&nodes["north"]["total"]["kg"], 0.072);
    near(&nodes["south"]["total"]["kg"], 0.108);
    near(&nodes["river"]["total"]["kg"], 1.26);
    near(
        &nodes["north"]["total"]["m3"],
        0.4 * 0.25 * (4. * 60. * 2. + 10. * 60. * 9.),
    );
}
#[test]
fn dilution_and_half_open_closure_do_not_recall_water_in_transit() {
    let result = run(&sample());
    let nodes = &result["nodes"];
    near(&nodes["upper"]["series"][1]["mg_l"], 1.);
    near(&nodes["junction"]["series"][3]["mg_l"], 0.6);
    near(&nodes["junction"]["series"][3]["m3_s"], 10.);
    let canal = &nodes["divider"]["series"];
    assert_eq!(canal[0]["mg_l"], Value::Null);
    near(&canal[2]["mg_l"], 0.);
    near(&canal[5]["mg_l"], 0.6);
    near(&canal[6]["kg"], 0.09);
    near(&canal[7]["m3_s"], 0.);
    assert_eq!(canal[8]["mg_l"], Value::Null);
    near(&canal[9]["m3_s"], 2.5);
    near(&nodes["river"]["series"][9]["m3_s"], 10.);
}
#[test]
fn partial_horizon_counts_delayed_mass_exactly_once() {
    let mut input = sample();
    input["steps"] = json!(6);
    input["sources"][1]["pulse"][1] = json!(6);
    input["links"][1]["closed"] = json!([[5, 6]]);
    let result = run(&input);
    near(&result["balance"]["transit"]["kg"], 1.44);
    near(&result["balance"]["out"]["kg"], 0.);
    near(&result["balance"]["error"]["kg"], 0.);
}
#[test]
fn parallel_rejoining_paths_preserve_the_budget() {
    let mut input = sample();
    input["links"][4]["to"] = json!("north");
    let a = run(&input);
    near(&a["nodes"]["north"]["total"]["kg"], 0.18);
    near(&a["balance"]["error"]["m3"], 0.);
    input["links"].as_array_mut().unwrap().reverse();
    let b = run(&input);
    assert_eq!(a["balance"], b["balance"]);
    assert_eq!(a["output_sha256"], b["output_sha256"]);
    assert_ne!(a["input_sha256"], b["input_sha256"]);
    assert_eq!(a["output_sha256"].as_str().unwrap().len(), 64);
}
#[test]
fn doubling_resolution_preserves_physical_times_and_totals() {
    let mut input = sample();
    let original = run(&input);
    input["seconds"] = json!(30);
    input["steps"] = json!(32);
    for ptr in ["/sources/0/pulse", "/sources/1/pulse", "/links/1/closed/0"] {
        for t in input.pointer_mut(ptr).unwrap().as_array_mut().unwrap() {
            *t = json!(2 * t.as_u64().unwrap());
        }
    }
    for edge in input["links"].as_array_mut().unwrap() {
        edge["lag"] = json!(2 * edge["lag"].as_u64().unwrap());
    }
    let refined = run(&input);
    for name in ["river", "north", "south"] {
        for field in ["m3", "kg"] {
            near(
                &refined["nodes"][name]["total"][field],
                original["nodes"][name]["total"][field].as_f64().unwrap(),
            );
        }
    }
}
#[test]
fn split_sweep_conserves_mass_and_keeps_concentration_nonnegative() {
    for percent in [0, 1, 20, 50, 87, 100] {
        let mut input = sample();
        input["links"][1]["allocation"]["share"] = json!(percent as f64 / 100.);
        let result = run(&input);
        near(&result["balance"]["error"]["kg"], 0.);
        near(&result["balance"]["error"]["m3"], 0.);
        near(
            &result["nodes"]["divider"]["total"]["kg"],
            0.72 * percent as f64 / 100.,
        );
        for row in result["nodes"]["river"]["series"].as_array().unwrap() {
            assert!(row["kg"].as_f64().unwrap() >= 0.);
            assert!(row["mg_l"].as_f64().unwrap_or(0.) >= 0.);
        }
    }
}
#[test]
fn reject_invalid_durations_rates_allocations_and_cycles() {
    for (path, wrong) in [
        ("/solver", json!("unknown")),
        ("/steps", json!(0)),
        ("/steps", json!(721)),
        ("/seconds", json!(0)),
        ("/sources", json!([])),
        ("/sources/0/kg_s", json!(-1)),
        ("/sources/1/m3_s", json!(0)),
        ("/sources/0/pulse", json!([4, 4])),
        ("/links/0/lag", json!(0)),
        ("/links/1/closed", json!([[3, 17]])),
        ("/links/1/allocation", json!({"share":1.1})),
        ("/links/1/allocation", json!("remainder")),
        ("/links/2/allocation", json!({"share":0.3})),
        ("/links/2/closed", json!([[3, 4]])),
        ("/links/1/to", json!("upper")),
        ("/links/3/from", json!("missing")),
        ("/sources/0/node", json!("missing")),
        ("/links/0/from", json!("")),
    ] {
        let mut input = sample();
        *input.pointer_mut(path).unwrap() = wrong;
        assert!(mapocho::run(&input.to_string()).is_err(), "{path}");
    }
}
#[test]
fn require_explicit_remainder_and_valid_outgoing_total() {
    let mut input = sample();
    let mut link = input["links"][1].clone();
    link["allocation"] = json!({"share":0.8});
    input["links"].as_array_mut().unwrap().push(link);
    assert!(mapocho::run(&input.to_string()).is_err());
    input["links"][5]["allocation"] = json!({"share":0.75});
    near(&run(&input)["balance"]["error"]["kg"], 0.);
    input["links"][1]
        .as_object_mut()
        .unwrap()
        .remove("allocation");
    assert!(mapocho::run(&input.to_string()).is_err());
}

#[test]
fn reject_subnormal_splits_that_could_create_mass_without_water() {
    let mut input = sample();
    input["sources"][0]["m3_s"] = json!(1e-6);
    input["sources"][1]["m3_s"] = json!(1e-6);
    input["links"][1]["allocation"]["share"] = json!(1e-320);
    assert!(mapocho::run(&input.to_string()).is_err());
}
#[test]
fn a_full_closure_sends_the_entire_pulse_to_the_bypass() {
    let mut input = sample();
    input["links"][1]["closed"] = json!([[3, 7]]);
    let result = run(&input);
    near(&result["nodes"]["divider"]["total"]["kg"], 0.);
    near(&result["nodes"]["river"]["total"]["kg"], 1.44);
}
#[test]
fn larger_trees_keep_the_previous_space_time_budget() {
    let mut input = sample();
    input["sources"].as_array_mut().unwrap().truncate(1);
    let mut from = "upper".to_owned();
    let mut edges = vec![];
    for i in 1..=144 {
        let to = format!("r{i}");
        edges.push(json!({"from":from,"to":to,"lag":1,"allocation":"remainder","closed":[]}));
        from = to;
    }
    input["links"] = json!(edges);
    assert_eq!(run(&input)["nodes"].as_object().unwrap().len(), 145);
    input["steps"] = json!(477);
    assert!(mapocho::run(&input.to_string()).is_err());
    input["steps"] = json!(1);
    input["links"] = json!(vec![input["links"][0].clone(); 513]);
    assert!(mapocho::run(&input.to_string()).is_err());
}
