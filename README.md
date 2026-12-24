# Mapocho

**¿Hasta dónde pudo llegar el agua y qué se midió en el camino?**

Mapocho es un proyecto de código abierto para seguir el agua desde el sector de Los Bronces por el San Francisco y el Mapocho, explorar los canales de riego y continuar por el Maipo hasta el Pacífico. El objetivo es que puedas elegir una fecha, recorrer un ramal y consultar la evidencia disponible para cada punto.

**Piloto local.** El [PR de implementación](https://github.com/VanessaPellegrini/mapocho/pull/3) incluye el visor, la API y el laboratorio experimental. Para probarlo, usá la rama `feature/2-basin-explorer` y seguí la [guía de ejecución](https://github.com/VanessaPellegrini/mapocho/blob/b08edf067f4b40976e3c7cda64c5b470d8c3bd6a/RUNNING.md).

En **Recorrer la cuenca → Los Bronces · Inspección SMA** podés ubicar la planta y los puntos de muestreo del 1 de diciembre de 2026. El vuelo sigue el estero Dolores desde un vértice próximo a la muestra P2. El punto exacto de ingreso de la descarga al cauce sigue sin verificar. Una conexión hidráulica por sí sola no demuestra contaminación. Para consultar mediciones oficiales, visitá el [Laboratorio Ambiental de la DGA](https://sniaqa.mop.gob.cl/informes-laboratorio-ambiental/).

En **Aportes** podés consultar las observaciones revisadas del tramo y día elegidos. La [guía de moderación local](https://github.com/VanessaPellegrini/mapocho/blob/b08edf067f4b40976e3c7cda64c5b470d8c3bd6a/COMMUNITY.md) explica cómo habilitar el servicio, emitir accesos y retirar una publicación.

## Start here

| If you want to… | Read |
| --- | --- |
| Check what the pilot covers and how to verify it | [Requirements and roadmap](docs/explorer/prd.md) |
| Understand the difference between reachability, exposure and evidence | [Bilingual glossary](glossary.md) |
| Trace water through a gate closure and explore the proposed architecture | [Technical design](design.md) |
| Find the rationale and tradeoffs behind a decision | [Architecture decision records](docs/adr/README.md) |

The public interface and community material will be in Spanish. Engineering documents are in English. The first study area is the Mapocho river system in Chile.

## Contributing

Open an issue with a specific question, data source or reproducible example. Include the source, date, units and reuse terms for data. For model changes, include references, assumptions, tests and a comparison against the previous model. Disclose relevant affiliations. Keep private addresses, landowner identities, identifiable reports and restricted files out of public issues and pull requests.

Propose changes to accepted decisions in a new numbered ADR. See the [decision process](docs/adr/README.md).

## License

Mapocho is released under the [GNU Affero General Public License v3.0](LICENSE) (AGPLv3). Third-party datasets, maps and imagery retain their own terms. A source link does not grant redistribution rights.
