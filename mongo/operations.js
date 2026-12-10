const database = db.getSiblingDB(process.env.MONGODB_DATABASE || 'cineverse_db');

// Ambas condiciones se aplican a la misma entrada del reparto.
const movies = database.media_catalog.find(
  { cast: { $elemMatch: { name: 'Lucía Mora', role: 'Protagonista' } } },
  { _id: 1, title: 1 },
).sort({ _id: 1 }).toArray();
printjson(movies);

// El historial conserva las cinco búsquedas más recientes al final del arreglo.
const userId = 'u001';
const searches = ['drama', '4K-HDR', 'Faro', 'suspenso', 'comedia', 'Sci-Fi'];
const result = database.users.updateOne(
  { _id: userId },
  { $push: { recent_searches: { $each: searches, $slice: -5 } } },
);
if (result.matchedCount !== 1) {
  throw new Error('No se encontró el usuario de prueba. Ejecuta mongo/seed.ps1 primero.');
}
printjson(database.users.findOne({ _id: userId }, { recent_searches: 1 }));
