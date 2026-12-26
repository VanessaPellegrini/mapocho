# Mapocho

**¿Hasta dónde pudo llegar el agua y qué se midió en el camino?**

Mapocho es un proyecto de código abierto para seguir el agua desde el sector de Los Bronces por el San Francisco y el Mapocho, explorar los canales de riego y continuar por el Maipo hasta el Pacífico. El objetivo es que puedas elegir una fecha, recorrer un ramal y consultar la evidencia disponible para cada punto.

**Piloto local.** El [PR de implementación](https://github.com/VanessaPellegrini/mapocho/pull/3) incluye el visor, la API y el laboratorio experimental. Para probarlo, usa la rama `feature/2-basin-explorer` y sigue la [guía de ejecución](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/RUNNING.md).

Abre [**Los Bronces**](https://github.com/VanessaPellegrini/mapocho/blob/4644ef56bf1089867d95a775922621b5d23c290f/RUNNING.md#replay-the-los-bronces-incidents) para simular seis episodios y comparar los horarios de cese de captación con el paso posible por el río. La franja naranja depende de los supuestos de velocidad y demora que puedes cambiar en **Parámetros**. El recorrido está pendiente de validación experta. Consulta las [fuentes y los horarios en disputa](FUENTES-LOS-BRONCES.md) antes de interpretar los resultados.

Al tocar [**Reproducir** junto a la fecha](https://github.com/VanessaPellegrini/mapocho/blob/0dba4d8f2c0ff003a17d829961f42316e916494d/RUNNING.md#play-the-calendar), el calendario avanza y los cauces quedan quietos. En **Muestras**, el modo **Acumulado** conserva las mediciones hasta el día elegido. Si retrocedes, desaparecen las posteriores. Elige **Diario** para ver solo las de esa fecha u **Oculto** para quitar las marcas y el resumen. Toca una marca o el resumen para pausar y consultar los valores, la fecha de toma y la fuente.

Para mover la cámara, elige **Recorrer la cuenca → Seguir el cauce hasta el Pacífico**.

En **Recorrer la cuenca → Los Bronces · Inspección SMA** puedes ubicar la planta y los puntos de muestreo del 1 de diciembre de 2026. El vuelo sigue el estero Dolores desde un vértice próximo a la muestra P2. El punto exacto de ingreso de la descarga al cauce sigue sin verificar. Una conexión hidráulica por sí sola no demuestra contaminación. Para consultar mediciones oficiales, visita el [Laboratorio Ambiental de la DGA](https://sniaqa.mop.gob.cl/informes-laboratorio-ambiental/).

En **Recorrer la cuenca → Muestras de canales · ACHIPIA** puedes consultar 19 muestras de agua del 21 al 23 de diciembre. Elige **Fecha de muestreo** y toca la hora para abrir la tabla original. El 23 a las 05:43 encontraron seco el canal Esperanza Bajo. Esa visita queda fuera del recuento de muestras. Elige **Ver canal** para abrir la capa de cobertura. El trazo continuo violeta identifica una coincidencia por nombre. Los trazos discontinuos marcan canales sin muestra asignada ese día. Mallarauco queda sin asignar hasta verificar a cuál entrada del inventario corresponde.

El calendario llega al **25 de diciembre de 2026**. En **Informes DGA** puedes consultar los avisos sobre los remanentes, la reapertura de Mallarauco y los antecedentes del Maipo inferior. El valor de manganeso que se informó el 24 en San Enrique carece de fecha de toma y queda fuera de la serie diaria. [Consulta las fuentes y sus límites](FUENTES-LOS-BRONCES.md#actualización-del-25-de-diciembre).

En **Explicar recorrido → Bitácora local de la ruta** puedes probar tus registros de compuertas sin subirlos al servidor. La [guía del formato](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/RUNNING.md#private-operating-log) explica qué intervalos y fuentes hacen falta.

El [inventario por fuente de agua](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/docs/adr/0029-maipo-sections.md) incluye 395 canales conectados. Desde el San Francisco se pueden seguir 142 de ellos. Seis declaran como fuente al San Francisco, 87 del Mapocho y 49 de la tercera sección del Maipo. Los canales del Molina y del Maipo aguas arriba de la confluencia quedan fuera de ese recorrido.

Busca por nombre o código de canal. **Santa Cruz** aparece con dos fuentes distintas. **Paine** queda fuera del cálculo porque su origen declarado no tiene una coincidencia exacta. La ficha avisa si el extremo más cercano del canal está a más de un kilómetro del trazado de su origen. Esa distancia sirve para priorizar verificaciones en terreno.

Para revisar esos 142 canales, elige **Río San Francisco → Ver riego aguas abajo → Revisar ramales**. Filtra por fuente de agua, muestras del día o áreas vinculadas. Con una [bitácora de operación](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/RUNNING.md#review-operating-windows-across-canals) puedes identificar qué control habría interrumpido cada recorrido. En **Ver grupo en el mapa**, el violeta destaca los canales seleccionados y el borde punteado marca vínculos de riego declarados. La selección no mide contaminación.

En **Las Mercedes → Ver riego aguas abajo → Desglose por canal** puedes consultar las obras de cada ramal y las áreas que tienen una conexión vigente en tus registros locales. Los rombos indican ubicaciones aproximadas de la CNR. Las fichas con nombres discordantes o a más de 100 m del trazado quedan en **Solo registros sin marcador**. La [guía de riego](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/RUNNING.md#inspect-irrigation-evidence) explica las diferencias entre los dos juegos de coordenadas de las fichas.

En **Laboratorio → Mezcla y desvíos** puedes cambiar el horario de cierre de un canal y ver cuánta masa llega a cada salida. En **Probar otra red sintética** descarga la plantilla del tramo elegido y completa los datos que faltan según la [guía del experimento](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/RUNNING.md#route-a-synthetic-pulse). El mapa aporta las conexiones. Los caudales, tiempos y desvíos son supuestos de quien hace el cálculo. El resultado no identifica zonas contaminadas.

Antes de salir al terreno, centra el mapa en el lugar que quieres consultar y abre **Acerca del mapa → Guardar sector**. Espera la confirmación antes de desconectarte. La [guía de uso sin conexión](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/RUNNING.md#save-a-sector-offline) explica cómo completar una descarga interrumpida y qué se conserva al actualizar.

En **Modo científico → Ficha técnica → Línea de base local** puedes contrastar una medición con los cinco años previos al evento. Usa una [serie propia autorizada](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/RUNNING.md#compare-a-local-history) y cambia la fecha del mapa para reconstruir qué resultados se habían emitido. La comparación exige caudales comparables y el mismo mes de muestreo. El ejemplo incluido usa datos ficticios.

El visor oculta **Aportes** por defecto. La [guía de moderación local](https://github.com/VanessaPellegrini/mapocho/blob/caf0ebeeece149404e3274ee60c261e4f777f44c/COMMUNITY.md) explica cómo habilitar el servicio, emitir accesos y retirar una publicación.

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
