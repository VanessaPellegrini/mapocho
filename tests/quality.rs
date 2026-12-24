use serde_json::{Value, json};
fn example() -> Value {
    serde_json::from_str(include_str!("../fixtures/quality.json")).unwrap()
}
fn evaluate(data: &Value) -> Value {
    serde_json::from_str(&mapocho::run(&data.to_string()).unwrap()).unwrap()
}
#[test]
fn reconstruct_visible_revisions_and_withdrawals_without_averaging() {
    let mut data = example();
    data["as_of"] = json!(5);
    assert_eq!(evaluate(&data), json!([]));
    data["as_of"] = json!(7);
    let current = evaluate(&data);
    assert_eq!(current[0]["assessment"], "above");
    assert_eq!(current[1]["assessment"], "below_detection");
    assert_eq!(current.as_array().unwrap().len(), 2);
    data["as_of"] = json!(9);
    let later = evaluate(&data);
    assert_eq!(later[0]["assessment"], "superseded");
    assert_eq!(later[1]["assessment"], "superseded");
    assert_eq!(later[2]["assessment"], "within");
    assert_eq!(later[3]["assessment"], "withdrawn");
    assert_eq!(later[3]["source"], "example:lab-b2");
}
#[test]
fn nondetection_above_limit_is_unresolved_and_missing_is_distinct() {
    let mut data = example();
    data["records"][1]["result"] = json!({"below":2.0});
    assert_eq!(evaluate(&data)[1]["assessment"], "indeterminate");
    data["records"][1]["result"] = json!("missing");
    assert_eq!(evaluate(&data)[1]["assessment"], "missing");
    data["records"][0]["result"] = json!({"value":1.0});
    assert_eq!(evaluate(&data)[0]["assessment"], "within");
}
#[test]
fn check_intended_use_method_medium_fraction_units_and_dates() {
    for (key, value) in [
        ("usage", json!("drinking")),
        ("medium", json!("sediment")),
        ("fraction", json!("total")),
        ("method", json!("other")),
        ("unit", json!("ug/L")),
        ("parameter", json!("Y")),
        ("valid", json!([6, 12])),
        ("issued", json!(9)),
    ] {
        let mut data = example();
        data["reference"][key] = value;
        assert_eq!(evaluate(&data)[0]["assessment"], "incompatible", "{key}");
    }
    let mut data = example();
    data["reference"] = Value::Null;
    assert_eq!(evaluate(&data)[0]["assessment"], "no_reference");
}
#[test]
fn reject_invalid_units_limits_and_revision_history() {
    for (i, field, value) in [
        (0, "unit", json!("")),
        (2, "revision", json!(1)),
        (2, "issued", json!(5)),
        (1, "issued", json!(3)),
        (2, "site", json!("other")),
        (0, "result", json!({"value":-1})),
        (0, "result", json!({"below":0.0})),
    ] {
        let mut data = example();
        data["records"][i][field] = value;
        assert!(mapocho::run(&data.to_string()).is_err(), "{field}");
    }
}
