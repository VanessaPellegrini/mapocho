use serde_json::{Value, json};
fn sample() -> Value {
    serde_json::from_str(include_str!("../fixtures/paths.json")).unwrap()
}
fn calculate(input: Value) -> Value {
    serde_json::from_str(&mapocho::run(&input.to_string()).unwrap()).unwrap()
}
#[test]
fn closure_filters_passage_times_without_losing_parallel_paths() {
    let answer = calculate(sample());
    let steps = answer["steps"].as_array().unwrap();
    assert_eq!(steps.len(), 3);
    assert_eq!(steps[0]["control"], "G");
    assert_eq!(
        steps[0]["intervals"],
        json!([[590, 599, "open"], [600, 610, "closed"]])
    );
    assert_eq!(steps[0]["sources"], json!(["log-1", "log-2", "notice"]));
    assert_eq!(steps[1]["path"], json!(["A", "F"]));
    assert_eq!(steps[2]["path"], json!(["A", "C", "F"]));
    assert_eq!(steps[2]["intervals"], json!([[600, 609, "unknown"]]));
    assert_eq!(answer["truncated"], false);
}
#[test]
fn reverse_trace_subtracts_transit_and_preserves_real_flow_direction() {
    let mut input = sample();
    input["start"] = json!("F");
    input["upstream"] = json!(true);
    input["window"] = json!([615, 615]);
    let result = calculate(input);
    assert_eq!(result["steps"][0]["path"], json!(["C", "F"]));
    assert_eq!(
        result["steps"][0]["intervals"],
        json!([[610, 610, "closed"]])
    );
    assert_eq!(
        result["steps"][1]["intervals"],
        json!([[585, 615, "unknown"]])
    );
    assert_eq!(result["steps"][2]["path"], json!(["T", "A", "F"]));
    assert_eq!(result["steps"].as_array().unwrap().len(), 3);
}
#[test]
fn conflict_order_and_missing_travel_are_not_confirmed_closures() {
    let mut input = sample();
    input["links"][0]["records"][1]["end"] = json!(608);
    input["links"][0]["records"][1]["start"] = json!(595);
    input["links"][0]["travel"] = Value::Null;
    let result = calculate(input);
    assert_eq!(
        result["steps"][0]["intervals"],
        json!([
            [590, 594, "unknown"],
            [595, 599, "open"],
            [600, 607, "conflict"],
            [608, 610, "closed"]
        ])
    );
    assert_eq!(result["steps"][2]["intervals"], json!([]));
    assert_eq!(result["steps"][2]["control"], "H");
}
#[test]
fn cycles_and_parallel_gates_are_explicit() {
    let mut input = sample();
    input["links"]
        .as_array_mut()
        .unwrap()
        .push(json!({"from":"C","to":"A"}));
    input["links"]
        .as_array_mut()
        .unwrap()
        .push(json!({"from":"A","to":"C","control":"K"}));
    let result = calculate(input);
    assert_eq!(result["cycles"], 2);
    assert_eq!(result["steps"][2]["control"], "K");
    assert_eq!(result["steps"].as_array().unwrap().len(), 5);
    assert_eq!(result["steps"][4]["parent"], 2);
}
#[test]
fn malformed_or_unbounded_experiments_fail() {
    for patch in [
        json!({"window":[2,1]}),
        json!({"start":"missing"}),
        json!({"links":[{"from":"A","to":"B","travel":[-1,2]}]}),
        json!({"links":[{"from":"A","to":"B","records":[{"action":"open","start":1,"end":1,"source":"X"}]}]}),
    ] {
        let mut data = sample();
        data.as_object_mut()
            .unwrap()
            .extend(patch.as_object().unwrap().clone());
        assert!(mapocho::run(&data.to_string()).is_err());
    }
}
#[test]
fn branching_limit_is_reported() {
    let mut data = sample();
    data["links"]=Value::Array((0..12).flat_map(|n|[0,1].map(move |i|json!({"from":if n==0{"A".into()}else{n.to_string()},"to":(n+1).to_string(),"control":format!("G{n}-{i}")}))).collect());
    let result = calculate(data);
    assert_eq!(result["truncated"], true);
    assert_eq!(result["steps"].as_array().unwrap().len(), 512);
}
