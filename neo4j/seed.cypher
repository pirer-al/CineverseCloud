CREATE CONSTRAINT cineverse_user_id IF NOT EXISTS
FOR (user:User) REQUIRE user.id IS UNIQUE;

CREATE CONSTRAINT cineverse_movie_id IF NOT EXISTS
FOR (movie:Movie) REQUIRE movie.id IS UNIQUE;

CREATE CONSTRAINT cineverse_person_id IF NOT EXISTS
FOR (person:Person) REQUIRE person.id IS UNIQUE;

CREATE CONSTRAINT cineverse_genre_name IF NOT EXISTS
FOR (genre:Genre) REQUIRE genre.name IS UNIQUE;

UNWIND range(1, 6) AS number
MERGE (user:User {id: 'u00' + toString(number)})
SET user.name = 'Perfil ' + toString(number);

// Los identificadores de película coinciden con el catálogo de MongoDB.
UNWIND [
  {id: 'm001', title: 'Órbita de cristal', genres: ['Sci-Fi', 'Drama'], directorId: 'p001', director: 'Elena Vega'},
  {id: 'm002', title: 'La última marea', genres: ['Drama'], directorId: 'p002', director: 'Diego Ríos'},
  {id: 'm003', title: 'Archipiélago rojo', genres: ['Sci-Fi'], directorId: 'p003', director: 'Mara Soto'},
  {id: 'm004', title: 'Ruido de fondo', genres: ['Sci-Fi', 'Suspenso'], directorId: 'p004', director: 'Luis Cano'},
  {id: 'm005', title: 'El patio azul', genres: ['Comedia'], directorId: 'p005', director: 'Inés Luna'},
  {id: 'm006', title: 'La estación vacía', genres: ['Suspenso'], directorId: 'p006', director: 'Ana León'}
] AS row
MERGE (movie:Movie {id: row.id})
SET movie.title = row.title
MERGE (director:Person {id: row.directorId})
SET director.name = row.director
MERGE (director)-[:DIRECTED]->(movie)
WITH movie, row.genres AS genres
UNWIND genres AS name
MERGE (genre:Genre {name: name})
MERGE (movie)-[:IN_GENRE]->(genre);

UNWIND [
  ['u001', 'u002'], ['u001', 'u003'], ['u002', 'u004'],
  ['u003', 'u005'], ['u004', 'u006'], ['u005', 'u006']
] AS pair
MATCH (follower:User {id: pair[0]}), (followed:User {id: pair[1]})
MERGE (follower)-[:FOLLOWS]->(followed);

UNWIND [
  {userId: 'u002', movieId: 'm001', score: 5},
  {userId: 'u002', movieId: 'm003', score: 4},
  {userId: 'u003', movieId: 'm003', score: 5},
  {userId: 'u003', movieId: 'm004', score: 4},
  {userId: 'u003', movieId: 'm005', score: 3},
  {userId: 'u004', movieId: 'm002', score: 5},
  {userId: 'u005', movieId: 'm005', score: 4},
  {userId: 'u006', movieId: 'm006', score: 5}
] AS row
MATCH (viewer:User {id: row.userId}), (movie:Movie {id: row.movieId})
MERGE (viewer)-[:WATCHED]->(movie)
MERGE (viewer)-[rating:RATED]->(movie)
SET rating.score = row.score;

MATCH (viewer:User {id: 'u001'}), (movie:Movie {id: 'm001'})
MERGE (viewer)-[:WATCHED]->(movie);
