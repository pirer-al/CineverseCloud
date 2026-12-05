xquery version "3.1";
declare option output:method "json";
declare option output:indent "yes";

array {
  for $movie in /catalog/movie
  let $rating := xs:decimal($movie/criticRating)
  let $year := xs:integer($movie/year)
  where $rating > 7.5
  order by $year descending
  return map {
    "_id": string($movie/@id),
    "title": string($movie/title),
    "distributor": string($movie/@distributor),
    "release_year": $year,
    "genres": array { $movie/genres/genre ! string(.) },
    "director": string($movie/director),
    "technical_specs": map {
      "resolution": string($movie/technical/resolution),
      "audio_languages": array { $movie/technical/audio/@lang ! string(.) }
    },
    "critic_rating": $rating
  }
}
