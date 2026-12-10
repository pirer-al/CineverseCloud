# CineVerse Cloud

Prototipo de persistencia políglota para un servicio de streaming. XML representa el catálogo de origen, MongoDB almacena el catálogo y la actividad de reproducción, y Neo4j representa las relaciones que alimentan las recomendaciones sociales.

## Inicio rápido

Los comandos se ejecutan desde la raíz del repositorio en PowerShell. Para la demostración completa, sigue este orden:

1. Instala BaseX y Python, y arranca MongoDB y Neo4j. Comprueba que `basex`, `mongosh` y `cypher-shell` estén disponibles.
2. [Carga los datos de MongoDB](#cargar-los-datos-de-mongodb) y [carga el grafo de Neo4j](#cargar-el-grafo-de-neo4j).
3. [Ejecuta la integración](#ejecutar-la-integración-local) para cargar una película desde el XML en ambos motores y ver las recomendaciones en consola.

## Alcance de la entrega

| Módulo | Lo que pide la especificación | Estado |
| --- | --- | --- |
| XML | Feed de al menos cinco películas, dos consultas XPath y una transformación FLWOR | Implementado con datos ficticios de tres distribuidoras |
| MongoDB | Tres colecciones con al menos diez documentos cada una, dos operaciones MQL, dos agregaciones e índice compuesto con evidencia de ejecución | Implementado y verificado localmente |
| Neo4j | Unicidad y carga con MERGE de al menos seis usuarios y seis películas, recomendación social, camino mínimo y evidencia de PROFILE | Implementado y verificado localmente |
| Distribución | Comparación de dos claves de fragmentación, réplica de tres nodos y matriz CAP | Diseño resumido |
| Integración | Script que lea XML, escriba en ambos motores, muestre recomendaciones y sirva para la demo | Flujo verificado localmente |

## Modelo inicial

- En `cineverse_db`, `media_catalog` contendrá las fichas de películas con reparto y especificaciones técnicas embebidos, porque la ficha se consulta como una unidad. `users` contendrá el historial de las últimas cinco búsquedas. `playback_sessions` referenciará al usuario y a la película por ID, ya que ambos se reutilizan en muchas sesiones y el historial de reproducción crece de forma independiente.
- En Neo4j, `User` seguirá a otros usuarios mediante `FOLLOWS` y se conectará con películas mediante `WATCHED` y `RATED`. `Person` se conectará con `Movie` mediante `DIRECTED`, y `Movie` con `Genre` mediante `IN_GENRE`.
- El identificador de película del XML se usa como `media_catalog._id` en MongoDB y como `Movie.id` en Neo4j. La transformación JSON incluye el reparto y las especificaciones técnicas del feed.

## Ejecutar el módulo XML

Desde la raíz del proyecto con BaseX disponible en PATH:

```powershell
basex -i xml/syndication_feed.xml xml/titulos-4k-es-mx.xq
basex -i xml/syndication_feed.xml xml/directores-sci-fi.xq
basex -i xml/syndication_feed.xml xml/catalogo-para-mongo.xq
```

La primera consulta devuelve *Órbita de cristal* y *La última marea*. La segunda devuelve a Elena Vega y Mara Soto, con sus premios. De las 11 películas del feed, la transformación genera 10 documentos ordenados por año descendente. *Cartas de invierno* (`m011`) queda fuera porque su calificación es exactamente 7.5.

## Cargar los datos de MongoDB

Con MongoDB local activo y `basex` y `mongosh` disponibles en PATH, ejecuta desde la raíz del proyecto:

```powershell
./mongo/seed.ps1
```

El script ejecuta `catalogo-para-mongo.xq` sobre `syndication_feed.xml` y carga el JSON resultante en `cineverse_db.media_catalog`. La carga inserta o actualiza las 10 películas por ID. También genera 10 usuarios y 16 sesiones de prueba. Repetirla conserva el historial de los usuarios y las sesiones existentes. Para usar otra instancia, pasa su URI con `-MongoUri`.

## Ejecutar las operaciones MQL

Después de cargar los datos de prueba:

```powershell
mongosh 'mongodb://localhost:27017' --file mongo/operations.js
```

La consulta con `$elemMatch` busca películas donde una misma entrada del reparto identifica a Lucía Mora como protagonista. La actualización agrega seis búsquedas de ejemplo al usuario `u001` mediante `$push` y `$each`. Con `$slice: -5` el historial queda en `4K-HDR`, `Faro`, `suspenso`, `comedia` y `Sci-Fi`, en ese orden. Ejecutar el script modifica el historial de esa cuenta de prueba.

## Ejecutar las agregaciones de MongoDB

Después de cargar los datos de prueba:

```powershell
mongosh 'mongodb://localhost:27017' --file mongo/aggregations.js
```

La primera agregación suma los minutos por película, obtiene el título con `$lookup` y devuelve los cinco contenidos más reproducidos. La segunda usa `$unwind` para contar películas y promediar la calificación crítica por género. Una película con varios géneros contribuye a cada uno de ellos.

## Comparar los planes de ejecución de MongoDB

Después de cargar los datos de prueba:

```powershell
mongosh 'mongodb://localhost:27017' --quiet --file mongo/index-comparison.js
```

La consulta recupera las sesiones de `u001` de noviembre de 2026 y las ordena por fecha descendente. El índice `{ user_id: 1, started_at: -1 }` usa la igualdad por usuario seguida del rango de fechas y entrega las sesiones en el orden solicitado. La línea base usa `hint({ $natural: 1 })` para reproducir el recorrido completo incluso si el índice ya existe. El segundo plan se obtiene dejando que MongoDB elija el índice.

| Plan ganador | Resultados | Documentos examinados | Claves examinadas |
| --- | ---: | ---: | ---: |
| `SORT` sobre `COLLSCAN` | 2 | 16 | 0 |
| `FETCH` sobre `IXSCAN` | 2 | 2 | 2 |

[Evidencia de `explain('executionStats')`](mongo/index-evidence.json)

## Cargar el grafo de Neo4j

En Neo4j Desktop con soporte para varias bases, ejecuta `` CREATE DATABASE `cineverse-graph` IF NOT EXISTS; `` desde la base `system`. El nombre usa un guion para ajustarse a las reglas de Neo4j. Si tu instancia usa la base `neo4j`, indica ese nombre en el comando de carga. [Reglas de nombres de Neo4j](https://neo4j.com/docs/operations-manual/current/database-administration/standard-databases/naming-databases/)

Con la instancia activa y Cypher Shell disponible, ejecuta desde la raíz del proyecto:

```powershell
cypher-shell -a bolt://localhost:7687 -u neo4j -d cineverse-graph -f neo4j/seed.cypher
```

La carga crea cuatro restricciones de unicidad, seis usuarios y seis películas con los mismos IDs que en MongoDB. También carga sus directores, géneros, seguimientos, reproducciones y calificaciones de usuarios en escala de 1 a 5. El script usa `IF NOT EXISTS` y `MERGE` para poder repetir la carga.

## Ejecutar las consultas de Neo4j

Después de cargar el grafo:

```powershell
cypher-shell -a bolt://localhost:7687 -u neo4j -d cineverse-graph -P "{viewerId: 'u001'}" -f neo4j/recommendations.cypher
cypher-shell -a bolt://localhost:7687 -u neo4j -d cineverse-graph -P "{sourceId: 'u001', targetId: 'u004'}" -f neo4j/shortest-path.cypher
```

La recomendación considera calificaciones de al menos 4 de personas a las que el usuario sigue directamente y excluye las películas que ya vio. Para `u001`, devuelve *Archipiélago rojo* (dos recomendaciones, promedio 4.5) y *Ruido de fondo* (una recomendación, promedio 4.0), en ese orden.

La consulta de camino mínimo sigue la dirección de `FOLLOWS`. Entre `u001` y `u004` encuentra la ruta `u001 → u002 → u004`, de dos saltos. Si el destino no es alcanzable, devuelve cero filas.

## Inspeccionar los planes de Neo4j con PROFILE

En Neo4j Browser, abre la base donde cargaste el grafo y define los parámetros:

```cypher
:param {viewerId: 'u001', sourceId: 'u001', targetId: 'u004'}
```

Copia el contenido de cada archivo de consulta en una ejecución separada y escribe `PROFILE` al inicio. Neo4j ejecuta la consulta y muestra las filas reales y los accesos internos (`DB Hits`) de cada operador. [Manual de planes de ejecución de Neo4j](https://neo4j.com/docs/cypher-manual/current/planning-and-tuning/execution-plans/)

| Consulta | Filas devueltas | DB Hits totales | Operadores observados |
| --- | ---: | ---: | --- |
| Recomendación social | 2 | 35 | `NodeUniqueIndexSeek` localiza al usuario, `Expand(All)` recorre los seguimientos y las calificaciones, y `AntiSemiApply` excluye las películas vistas |
| Camino mínimo | 1 | 12 | Dos `NodeUniqueIndexSeek` localizan los extremos y `ShortestPath` encuentra la ruta de dos saltos |

La [evidencia de PROFILE](neo4j/profile-evidence.txt) contiene los parámetros, resultados y planes que devolvió Neo4j 2026.10.2 Community con los datos de prueba.

## Módulo 4 · Distribución y escalabilidad

El módulo pide un análisis de diseño y se puede entregar sin desplegar un clúster.

- **Fragmentación de `playback_sessions`.** Una fecha o un ID creciente concentra nuevas escrituras en el rango más reciente. Se propone `{ country: 1, user_id: 'hashed' }` para agrupar por país y repartir usuarios entre los shards asignados a cada zona. [Selección de shard key en MongoDB](https://www.mongodb.com/docs/manual/core/sharding-choose-a-shard-key/)
- **Replica set de tres nodos.** Un primario recibe escrituras y dos secundarios replican. Con `writeConcern: { w: 'majority' }`, confirmar una escritura requiere dos de los tres miembros con datos. Si cae el primario, los dos secundarios pueden elegir un nuevo primario. [Arquitectura de tres nodos](https://www.mongodb.com/docs/manual/core/replica-set-architecture-three-members/)
- **Matriz CAP.** Durante una partición de red, Catálogo y Streaming priorizan disponibilidad y aceptan datos temporalmente desactualizados (AP con BASE). Facturación y Licencias priorizan decisiones consistentes y posponen operaciones que no pueden confirmar (CP con transacciones ACID). [Teorema CAP, Gilbert y Lynch](https://groups.csail.mit.edu/tds/papers/Gilbert/Brewer2.pdf)

## Ejecutar la integración local

Con MongoDB y Neo4j activos, BaseX en PATH y el grafo de [prueba cargado](#cargar-el-grafo-de-neo4j), ejecuta desde la raíz:

```powershell
python -m pip install -r integration/requirements.txt
python -X utf8 integration/demo.py
```

Copia `.env.example` a `.env` para guardar tu configuración local. Ajusta las URI, los nombres de las bases y el usuario si usas otra instancia. Por ejemplo, pon `NEO4J_DATABASE=neo4j` si esa es la base en la que cargaste el grafo. El script lee el archivo desde la raíz del proyecto. Las variables ya definidas en la terminal tienen prioridad. Si dejas `NEO4J_PASSWORD` vacío, la demo te solicita la contraseña. Git ignora `.env`.

Con las dependencias instaladas, puedes cargar ambas bases usando la misma configuración de `.env`:

```powershell
python -m dotenv -f .env run --no-override -- powershell -NoProfile -File mongo/seed.ps1
python -m dotenv -f .env run --no-override -- cypher-shell -f neo4j/seed.cypher
```

La segunda línea usa las variables `NEO4J_*` de Cypher Shell. Para los ejemplos de `mongosh`, usa la URI de tu instancia. Los scripts MQL toman el nombre de la base de `MONGODB_DATABASE` si está definida en el entorno.

La demo usa `catalogo-para-mongo.xq` para leer *Ecos del norte* (`m008`) del XML, inserta o actualiza su ficha en `media_catalog` y enlaza su nodo `Movie` con `Genre` mediante `IN_GENRE`. Luego ejecuta `neo4j/recommendations.cypher` para `u001` y muestra *Archipiélago rojo* y *Ruido de fondo* con el grafo de prueba. Puedes elegir otros IDs con `--movie-id` y `--viewer-id`.

MongoDB y Neo4j confirman sus escrituras por separado. Si falla un paso después de una escritura, vuelve a ejecutar el mismo comando para completar el flujo. Ambos pasos reutilizan el identificador de la película.
