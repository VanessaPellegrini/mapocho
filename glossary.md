# Mapocho glossary · Glosario

**Cómo leer el mapa.** Un canal puede conectar dos lugares y estar cerrado el día del derrame. Una muestra describe un punto y un momento. Si faltan datos, el mapa debe explicitar qué falta. El color por sí solo nunca alcanza para interpretar un resultado.

The Spanish labels are intended for residents and growers. English terms define the same concepts for engineering and scientific work. The [design](design.md) uses these terms throughout.

## Water routes · Recorrido del agua

| Español | English | Meaning in Mapocho |
| --- | --- | --- |
| Cuenca | Basin | Area draining toward a common outlet. Engineered transfers can cross its boundary. |
| Cauce | Channel bed | Physical course of a stream or river. Its geometry alone cannot establish flow on a particular date. |
| Afluente | Tributary | Watercourse flowing into another. A downstream trace cannot turn upstream into a tributary without evidence for that direction. |
| Confluencia | Confluence | Junction where two or more incoming flows meet. |
| Sección de río | River section | Part of a river used to group diversions. The third Maipo section begins where the Mapocho joins it. |
| Fuente de agua | Supply source | River or section identified by the canal inventory. A branch can share its source with an upstream canal. |
| Origen declarado | Declared origin | Immediate parent named in the canal record. A match within the section supports a candidate connection. |
| Bifurcación | Split | Junction with multiple outgoing routes. Their flow fractions may be unknown. |
| Bocatoma | Intake | Structure that can divert water from a river or canal. An order to close it and an observed closure are separate records. |
| Obra de riego | Irrigation structure | An inventory feature such as a gate, tunnel or intake. The coordinate record can be disputed. Its presence alone gives no operating interval. |
| Marco partidor | Flow divider | A structure designed to divide water between branches. Actual proportions require flow or operational evidence. |
| Bitácora de operación | Operating log | Dated observations of controls with start and end times, actions and source identifiers. An order alone cannot establish a gate state. |
| Compuerta | Gate | Control that can change the flow through a route. Its operating history has time bounds and a source. |
| Canal matriz y derivados | Main canal and branches | Managed distribution routes. Branch order describes hierarchy and does not prove that water was delivered. |
| Tramo | Reach | Directed segment between junctions or controls in a particular network version. |
| Nodo | Node | A junction, control or endpoint in the hydraulic graph. Crossing lines need evidence of a physical connection. |
| Caudal | Discharge | Volume passing a section per unit time, typically m³/s. Velocity is distance per unit time. |
| Polígono de riego | Irrigation polygon | A mapped irrigation area. Geometry alone does not identify the supplying canal, a property boundary or a delivery. |
| Registro de entrega | Delivery record | A dated statement about whether a canal supplied a specific area. Independent sources may disagree. |
| Área de riego | Irrigation service area | Land a distribution system can supply according to a cited record. Actual irrigation needs evidence of delivery. |
| Predio | Parcel | Land unit linked to a service area or delivery point when supported by evidence. No owner identity is needed. |
| Desembocadura | Mouth | Endpoint of a river. The Mapocho joins the Maipo. The Maipo reaches the Pacific. |
| Acuífero | Aquifer | Subsurface formation that stores and transmits groundwater. A surface route alone cannot establish a path to a well. |

## Evidence · Evidencia

| Español | English | Meaning in Mapocho |
| --- | --- | --- |
| Conexión cartográfica | Mapped connection | Candidate link from a source map, subject to topology and field verification. |
| Alcance hidráulico | Hydraulic reachability | A directed path allowed by the available operating evidence and assumptions. This says nothing about contaminant concentrations. |
| Exposición potencial | Potential exposure | A plausible contact pathway for a specified event, place, receptor and time window. Its assumptions must be visible. |
| Receptor | Receptor | A person, crop, soil, ecosystem or other target that might come into contact with a substance. |
| Aporte comunitario | Community submission | A private note and category for one reach and day. A reviewer from another account decides whether to publish the structured fields. |
| Ficha pública | Public observation | Reviewed category, source type, reach, date and decision history. It provides no chemical result or gate status. |
| Muestra | Sample | Material collected at a specified place and time from a medium such as water, sediment or soil. |
| Cobertura de muestreo | Sampling coverage | The sites with observations associated with a named reach on the selected day. A name match leaves the exact location unresolved. |
| Residuo de predicción | Prediction residual | Observed value minus the corresponding prediction in the same units. The channel comparison uses the published median. |
| Medición | Measurement | Result for a parameter in a sample, including units, method, qualifier and source. One sample can yield many measurements. |
| No detectado | Non-detect | An analytical result reported below a detection limit. Preserve the qualifier and limit. Never substitute zero. |
| Sin datos | No data | No applicable observation is available for this selection. The absence of evidence gives no safety classification. |
| Excedencia medida | Measured exceedance | A compatible measurement above a cited limit for one specific use. Cause and downstream extent require separate evidence. |
| Línea de base | Baseline | Historical observations comparable in place, method, season and flow. Record gaps and changes in coverage. |
| Afectación | Impact | A documented change to a receptor. A route, an exceedance or a modeled plume alone cannot establish harm or attribution. |
| Fecha de observación | Observation time | When sampling or an operational event occurred. May be an interval or a date of limited precision. |
| Fecha del documento | Document date | The date printed by the author or issuing body. The document may cite earlier samples and reach the public later. |
| Fecha de publicación | Publication time | When the source made a record or revision available. |
| Fecha de incorporación | Ingestion time | When Mapocho first recorded a specific revision. |
| Procedencia | Provenance | Source, attribution, version, rights, transformations and review history needed to trace a claim. |

## Modeling · Modelación

| Español | English | Meaning in Mapocho |
| --- | --- | --- |
| Recorrido interrumpido | Interrupted route | An observed closure in a supplied log excludes every remaining passage time at one control. Downstream controls on that route remain unevaluated. |
| Ventana de referencia | Reference window | Five calendar years ending immediately before an explicit event date. Each annual interval includes its first day and excludes its end. |
| Escenario | Scenario | Explicit assumptions, boundary conditions and inputs used in a calculation. A hypothetical gate opening stays separate from observed operations. |
| Tiempo de tránsito | Travel time | Time required to traverse a reach under specified flow assumptions. A path without timing cannot establish arrival. |
| Trazador conservativo | Conservative tracer | A substance whose mass is preserved during transport in the experiment. |
| Mezcla completa | Complete mixing | All departures at a junction share the concentration of the combined arrivals and local inputs at that step. |
| Fracción de desvío | Diversion fraction | Share of the mixture sent to a branch when open. The remainder includes the share of any closed branch. |
| Masa en tránsito | Mass in transit | Tracer that has left a junction and has yet to arrive at the next station when the run ends. |
| Advección | Advection | Transport with the moving water. |
| Dispersión | Dispersion | Spreading of material around its mean movement. |
| Sedimentación y resuspensión | Settling and resuspension | Transfer of particles to the bed and back into the water. |
| Balance de masa | Mass balance | Accounting for stored mass, inflows, outflows, sources, sinks and numerical residual over a defined interval. |
| Validación | Validation | Evaluation against independent evidence for a declared use, place, parameter and range of conditions. |
| Versión de datos | Data release | Identified snapshot of reviewed inputs and their processing history. An offline view must state its release date. |
| Manifiesto de archivos | File manifest | List of assets in one build, with their sizes, checksums and the versions of the underlying datasets. |
| Ejecución | Run | One calculation tied to a scenario, input release, model version and reproducibility record. |
