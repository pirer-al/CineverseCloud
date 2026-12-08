MATCH (source:User {id: $sourceId}), (target:User {id: $targetId})
WHERE source <> target
MATCH path = shortestPath((source)-[:FOLLOWS*]->(target))
RETURN [user IN nodes(path) | user.id] AS user_ids,
       length(path) AS hops;
