use mapocho::{Link, Query, State, evaluate, pulse, trace};
fn route(from: &str, to: &str, state: State) -> Link {
    Link {
        from: from.into(),
        to: to.into(),
        state,
    }
}
fn search(
    start: &str,
    upstream: bool,
    links: Vec<Link>,
) -> std::collections::BTreeMap<String, State> {
    trace(Query {
        start: start.into(),
        upstream,
        links,
    })
    .unwrap()
}
#[test]
fn crossing_and_tributary_do_not_receive_flow() {
    let links = vec![
        route("A", "J", State::Open),
        route("T", "J", State::Open),
        route("J", "B", State::Open),
        route("P", "X", State::Open),
    ];
    let down = search("A", false, links.clone());
    assert_eq!(down.keys().cloned().collect::<Vec<_>>(), ["A", "B", "J"]);
    let up = search("B", true, links);
    assert_eq!(up["T"], State::Open);
    assert!(!up.contains_key("P"));
}
#[test]
fn uncertainty_propagates_but_other_paths_can_supply_a_field() {
    let mut edges = vec![
        route("A", "G", State::Unknown),
        route("G", "F", State::Open),
        route("F", "A", State::Open),
        route("G", "C", State::Closed),
    ];
    let first = search("A", false, edges.clone());
    assert_eq!(first["F"], State::Unknown);
    assert!(!first.contains_key("C"));
    edges.push(route("A", "F", State::Open));
    assert_eq!(search("A", false, edges)["F"], State::Open);
}
#[test]
fn gate_passage_is_half_open_and_order_is_not_observation() {
    assert_eq!(
        evaluate(585, 585, &[(480, 600, true), (600, 720, false)]),
        State::Open
    );
    assert_eq!(
        evaluate(600, 615, &[(480, 600, true), (600, 720, false)]),
        State::Closed
    );
    assert_eq!(
        evaluate(590, 610, &[(480, 600, true), (600, 720, false)]),
        State::Unknown
    );
    assert_eq!(evaluate(615, 615, &[]), State::Unknown);
    assert_eq!(
        evaluate(615, 615, &[(600, 720, true), (600, 720, false)]),
        State::Unknown
    );
    assert_eq!(evaluate(615, 615, &[(600, 720, true)]), State::Open);
}
#[test]
fn reject_unknown_starts() {
    assert!(
        trace(Query {
            start: "absent".into(),
            upstream: false,
            links: vec![route("A", "B", State::Open)]
        })
        .is_err()
    );
}
#[test]
fn conserved_pulse_cannot_outrun_current() {
    let cells = pulse(5, 0.5, 2).unwrap();
    assert_eq!(cells, vec![0.25, 0.5, 0.25, 0., 0., 0.]);
    for steps in [0, 1, 10, 100, 1000] {
        let cells = pulse(10, 0.8, steps).unwrap();
        assert!((cells.iter().sum::<f64>() - 1.).abs() < 1e-10);
        assert!(cells.iter().all(|v| *v >= 0.));
    }
    assert!(pulse(10, 1.1, 3).is_err());
}

#[test]
fn parallel_links_are_independent_of_import_order() {
    let mut links = vec![route("A", "B", State::Closed), route("A", "B", State::Open)];
    let before = search("A", false, links.clone());
    links.reverse();
    assert_eq!(before, search("A", false, links));
    assert_eq!(before["B"], State::Open);
}

#[test]
fn invalid_or_incomplete_windows_do_not_report_an_open_gate() {
    assert_eq!(evaluate(600, 590, &[(480, 720, true)]), State::Unknown);
    assert_eq!(evaluate(480, 720, &[(480, 720, true)]), State::Unknown);
    assert_eq!(
        evaluate(480, 720, &[(480, 560, true), (590, 730, true)]),
        State::Unknown
    );
}

#[test]
fn every_outlet_receives_the_pulse_without_an_extra_time_step() {
    assert_eq!(pulse(1, 1., 1).unwrap(), [0., 1.]);
    assert_eq!(pulse(1, 0., 2).unwrap(), [1., 0.]);
    assert!(pulse(0, 1., 1).is_err());
    assert!(pulse(1, -1., 1).is_err());
    assert!(pulse(1, 0., 10001).is_err());
}
