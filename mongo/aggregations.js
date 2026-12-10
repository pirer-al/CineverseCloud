const database = db.getSiblingDB(process.env.MONGODB_DATABASE || 'cineverse_db');

const topContents = database.playback_sessions.aggregate([
  { $group: { _id: '$media_id', total_minutes: { $sum: '$minutes_watched' } } },
  {
    $lookup: {
      from: 'media_catalog',
      localField: '_id',
      foreignField: '_id',
      as: 'movie',
    },
  },
  { $unwind: '$movie' },
  { $sort: { total_minutes: -1, _id: 1 } },
  { $limit: 5 },
  { $project: { _id: 0, media_id: '$_id', title: '$movie.title', total_minutes: 1 } },
]).toArray();

print('Top 5 por minutos reproducidos');
printjson(topContents);

const ratingsByGenre = database.media_catalog.aggregate([
  { $unwind: '$genres' },
  {
    $group: {
      _id: '$genres',
      movie_count: { $sum: 1 },
      average_critic_rating: { $avg: '$critic_rating' },
    },
  },
  { $sort: { _id: 1 } },
  { $project: { _id: 0, genre: '$_id', movie_count: 1, average_critic_rating: 1 } },
]).toArray();

print('Conteo y calificación crítica promedio por género');
printjson(ratingsByGenre);
