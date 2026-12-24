use serde_json::{Value, json};
fn scenario() -> Value {
    serde_json::from_str(include_str!("../fixtures/baseline.json")).unwrap()
}
fn review(data: &Value) -> Value {
    serde_json::from_str(&mapocho::run(&data.to_string()).unwrap()).unwrap()
}
fn rejected(data: &Value) {
    assert!(mapocho::run(&data.to_string()).is_err());
}
#[test]
fn separate_each_source_and_each_year_without_imputing_bounds() {
    let r = review(&scenario());
    assert_eq!(r["years"].as_array().unwrap().len(), 5);
    assert_eq!(
        r["years"][0],
        json!({"start":"2021-11-25","end":"2022-11-25","quantified":1,"bounded":0})
    );
    assert_eq!(r["years"][1]["bounded"], 1);
    assert_eq!(r["years"][2]["quantified"], 0);
    assert_eq!(r["years"][3]["quantified"], 1);
    assert_eq!(r["years"][4]["quantified"], 0);
    let rows = &r["rows"];
    assert_eq!(rows[0]["delta"], 0.25);
    assert_eq!(rows[1]["status"], "bounded");
    assert!(rows[1]["delta"].is_null());
    assert_eq!(rows[1]["record"]["result"]["below"], 0.05);
    assert_eq!(rows[2]["status"], "month");
    assert_eq!(rows[3]["status"], "superseded");
    assert_eq!(rows[4]["status"], "comparable");
    assert!((rows[4]["delta"].as_f64().unwrap() + 0.2).abs() < 1e-12);
    assert_eq!(rows[5]["status"], "flow_range");
    assert_eq!(rows[6]["status"], "target");
    assert_eq!(rows[7]["status"], "withdrawn");
}
#[test]
fn cutoff_hides_future_records_and_retains_disagreement() {
    let mut q = scenario();
    q["as_of"] = json!("2026-12-22");
    let r = review(&q);
    assert_eq!(r["years"][3]["quantified"], 2);
    assert_eq!(r["rows"].as_array().unwrap().len(), 7);
    assert_eq!(r["rows"][3]["status"], "comparable");
    q["as_of"] = json!("2026-12-21");
    let early = review(&q);
    assert_eq!(early["target_status"], "unavailable");
    assert!(!early.to_string().contains("fictional-lab-current"));
    assert_eq!(early["years"][0]["quantified"], 0);
}
#[test]
fn require_matching_site_method_fraction_unit_medium_parameter_and_flow() {
    for (field, value, reason) in [
        ("site", json!("other"), "site"),
        ("method", json!("other"), "protocol"),
        ("fraction", json!("dissolved"), "protocol"),
        ("unit", json!("ug/L"), "protocol"),
        ("parameter", json!("Y"), "protocol"),
        ("medium", json!("groundwater"), "protocol"),
        ("method", Value::Null, "incomplete"),
        ("fraction", Value::Null, "incomplete"),
        ("flow", Value::Null, "flow_missing"),
        ("result", json!("missing"), "missing"),
    ] {
        let mut data = scenario();
        data["records"][0][field] = value;
        let checked = review(&data);
        assert_eq!(checked["rows"][0]["status"], reason, "{field}");
        assert!(checked["rows"][0]["delta"].is_null());
    }
}
#[test]
fn apply_half_open_anniversaries_including_leap_day_and_inclusive_flow_limits() {
    let mut q = scenario();
    q["event"] = json!("2024-02-29");
    q["records"][6]["sampled"] = json!("2024-02-29");
    for (date, expected) in [
        ("2019-02-27", "outside"),
        ("2019-02-28", "comparable"),
        ("2024-02-28", "comparable"),
        ("2024-02-29", "outside"),
    ] {
        q["records"][0]["sampled"] = json!(date);
        q["records"][0]["issued"] = json!(date);
        let r = review(&q);
        assert_eq!(r["rows"][0]["status"], expected, "{date}");
    }
    let mut q = scenario();
    for flow in [10, 14] {
        q["records"][0]["flow"]["m3_s"] = json!(flow);
        assert_eq!(review(&q)["rows"][0]["status"], "comparable");
    }
}
#[test]
fn unsupported_target_cannot_generate_a_difference() {
    for (field, value, reason) in [
        ("method", Value::Null, "incomplete"),
        ("flow", Value::Null, "flow_missing"),
        ("result", json!("withdrawn"), "withdrawn"),
        ("result", json!({"below":0.1}), "bounded"),
        ("sampled", json!("2026-11-24"), "before_event"),
    ] {
        let mut q = scenario();
        q["records"][6][field] = value;
        let r = review(&q);
        assert_eq!(r["target_status"], reason);
        assert!(
            r["rows"]
                .as_array()
                .unwrap()
                .iter()
                .all(|v| v["delta"].is_null())
        );
    }
}
#[test]
fn reject_untraceable_or_invalid_revisions_and_dates() {
    for (index, key, value) in [
        (0, "source", json!("")),
        (0, "sampled", json!("2021-02-29")),
        (0, "issued", json!("2020-12-01")),
        (0, "result", json!({"below":0})),
        (0, "result", json!({"value":-2})),
        (0, "flow", json!({"m3_s":2,"source":" "})),
        (7, "revision", json!(1)),
        (7, "site", json!("other")),
        (7, "parameter", json!("Y")),
        (7, "sampled", json!("2020-01-01")),
        (0, "method", json!("")),
    ] {
        let mut q = scenario();
        q["records"][index][key] = value;
        rejected(&q);
    }
    for (key, value) in [
        ("flow_range", json!([3, 2])),
        ("flow_basis", json!("")),
        ("reach", json!(" ")),
        ("records", json!([])),
    ] {
        let mut q = scenario();
        q[key] = value;
        rejected(&q);
    }
}

#[test]
fn reject_unverified_method_placeholders_and_keep_missing_flows_explicit() {
    for value in [
        "unknown",
        "Sin especificar",
        " N/A ",
        "desconocido",
        "unspecified",
    ] {
        let mut q = scenario();
        q["records"][0]["method"] = json!(value);
        q["records"][6]["method"] = json!(value);
        assert_eq!(review(&q)["target_status"], "incomplete");
    }
    let mut q = scenario();
    q["records"][6]["flow"]["m3_s"] = json!(15);
    assert_eq!(review(&q)["target_status"], "flow_range");
}
