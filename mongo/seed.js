const database = db.getSiblingDB('cineverse_db');

const movies = [
  ['m001', 'Órbita de cristal', 'Horizonte', 2025, ['Sci-Fi', 'Drama'], 'Elena Vega', 8.6],
  ['m002', 'La última marea', 'Faro', 2023, ['Drama'], 'Diego Ríos', 8.1],
  ['m003', 'Archipiélago rojo', 'Horizonte', 2024, ['Sci-Fi'], 'Mara Soto', 7.5],
  ['m004', 'Ruido de fondo', 'Meridiano', 2022, ['Sci-Fi', 'Suspenso'], 'Luis Cano', 7.8],
  ['m005', 'El patio azul', 'Faro', 2021, ['Comedia'], 'Inés Luna', 7.2],
  ['m006', 'La estación vacía', 'Meridiano', 2020, ['Suspenso'], 'Ana León', 7.9],
  ['m007', 'Kilómetro cero', 'Faro', 2019, ['Drama'], 'Elena Vega', 7.4],
  ['m008', 'Ecos del norte', 'Horizonte', 2026, ['Sci-Fi'], 'Mara Soto', 8.3],
  ['m009', 'Domingo de lluvia', 'Faro', 2022, ['Comedia'], 'Inés Luna', 6.9],
  ['m010', 'El faro sumergido', 'Meridiano', 2024, ['Suspenso', 'Drama'], 'Diego Ríos', 8.0],
];

const catalog = movies.map(([_id, title, distributor, release_year, genres, director, critic_rating], index) => ({
  _id, title, distributor, release_year, genres, director, critic_rating,
  cast: [{ name: index % 2 === 0 ? 'Lucía Mora' : 'Mateo Silva', role: 'Protagonista' }],
  technical_specs: {
    resolution: index < 3 ? '4K-HDR' : '1080p',
    audio_languages: [['es-MX', 'en-US'], ['es-MX'], ['es-ES']][index] ?? ['es-MX'],
  },
}));

const users = catalog.map((movie, index) => ({
  _id: `u${movie._id.slice(1)}`,
  name: `Perfil ${index + 1}`,
  country: ['MX', 'CO', 'AR'][index % 3],
  recent_searches: [],
}));

const sessions = Array.from({ length: 16 }, (_, index) => {
  const user = users[index % users.length];
  const movie = catalog[index % catalog.length];
  return {
    _id: `s${String(index + 1).padStart(3, '0')}`,
    user_id: user._id,
    media_id: movie._id,
    country: user.country,
    started_at: new Date(Date.UTC(2026, 10, index + 1, 20)),
    minutes_watched: 15 + index * 4,
  };
});

for (const [collection, documents] of [
  [database.users, users],
  [database.media_catalog, catalog],
  [database.playback_sessions, sessions],
]) {
  const operations = documents.map(({ _id, ...fields }) => ({
    updateOne: { filter: { _id }, update: { $setOnInsert: fields }, upsert: true },
  }));
  const result = collection.bulkWrite(operations);
  print(`${collection.getName()}: ${result.upsertedCount} nuevos, ${result.matchedCount} existentes`);
}
