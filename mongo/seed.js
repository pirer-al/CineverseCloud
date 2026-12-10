const { readFileSync } = require('fs');
const catalogPath = process.env.CINEVERSE_CATALOG_JSON;
if (!catalogPath) {
  throw new Error('Ejecuta mongo/seed.ps1 para generar y cargar el catálogo desde el XML.');
}

const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
if (!Array.isArray(catalog) || catalog.length === 0 ||
    catalog.some((movie) => typeof movie?._id !== 'string' || movie._id === '')) {
  throw new Error('El catálogo de BaseX debe contener películas con identificadores.');
}
const mediaIds = catalog.map((movie) => movie._id).sort();
if (new Set(mediaIds).size !== mediaIds.length) {
  throw new Error('El catálogo de BaseX contiene identificadores duplicados.');
}

const database = db.getSiblingDB(process.env.MONGODB_DATABASE || 'cineverse_db');
const users = Array.from({ length: 10 }, (_, index) => ({
  _id: `u${String(index + 1).padStart(3, '0')}`,
  name: `Perfil ${index + 1}`,
  country: ['MX', 'CO', 'AR'][index % 3],
  recent_searches: [],
}));

const sessions = Array.from({ length: 16 }, (_, index) => {
  const user = users[index % users.length];
  return {
    _id: `s${String(index + 1).padStart(3, '0')}`,
    user_id: user._id,
    media_id: mediaIds[index % mediaIds.length],
    country: user.country,
    started_at: new Date(Date.UTC(2026, 10, index + 1, 20)),
    minutes_watched: 15 + index * 4,
  };
});

for (const [collection, documents, updateOperator] of [
  [database.media_catalog, catalog, '$set'],
  [database.users, users, '$setOnInsert'],
  [database.playback_sessions, sessions, '$setOnInsert'],
]) {
  const operations = documents.map(({ _id, ...fields }) => ({
    updateOne: { filter: { _id }, update: { [updateOperator]: fields }, upsert: true },
  }));
  const result = collection.bulkWrite(operations);
  print(`${collection.getName()}: ${result.upsertedCount} nuevos, ${result.matchedCount} existentes, ${result.modifiedCount} actualizados`);
}
