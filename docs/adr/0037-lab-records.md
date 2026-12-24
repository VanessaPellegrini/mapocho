# ADR 0037 · Open the lab on sourced observations

Accepted · 2026-12-24

## Context

The default lab opened on a fictitious gate. The operator's account in the [SMA report](https://snifa.sma.gob.cl/General/Descargar/1104458097#page=91) documents individual stops and sampling times, but cannot supply a complete gate history.

## Decision

Change the default presentation in [0018](0018-timed-paths.md) and [0019](0019-document-clock-and-comparisons.md). Start with the November 25 event from [0035](0035-incident-replay.md). Link each group of records to the relevant page. Show the additional [ACHIPIA observations](0022-channel-monitoring.md) in their own dated table. Keep [0016](0016-experimental-transport.md) in force. Synthetic controls require an explicit selection and never produce a classification of real samples.

Add the approximate delay reported by the SMA to the reported start for a retrospective comparison only. The ten-minute search radius filters stop instants inclusively. A day-only stop stays out of the minute filter. Retain units, missing values, time zone and sources in the November export.

## Alternatives and consequences

Converting detection times to velocities or extending a stop into an operating interval would require evidence we lack. Mass balance and diversion exercises retain hypothetical inputs. Switching lab sections returns to records where available. The main map calendar and solver stay unchanged.

## Checks

Run the [case tests](../../tests/records.test.mjs) and [browser checks](../../tests/records.mjs) for simultaneous stops, source pages, civil time, missing observations, download provenance and the boundary between field records and synthetic exercises.
