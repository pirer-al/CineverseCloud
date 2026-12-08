MATCH (viewer:User {id: $viewerId})-[:FOLLOWS]->(friend:User)
      -[rating:RATED]->(movie:Movie)
WHERE rating.score >= 4
  AND NOT EXISTS {
    MATCH (viewer)-[:WATCHED]->(movie)
  }
RETURN movie.id AS movie_id,
       movie.title AS title,
       count(friend) AS recommending_friends,
       avg(rating.score) AS average_score
ORDER BY recommending_friends DESC, average_score DESC, movie_id;
