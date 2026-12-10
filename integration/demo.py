import argparse
import getpass
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

from dotenv import load_dotenv
from neo4j import GraphDatabase, RoutingControl
from neo4j.exceptions import DriverError, Neo4jError
from pymongo import MongoClient
from pymongo.errors import PyMongoError


ROOT = Path(__file__).resolve().parents[1]
UPSERT_MOVIE = """
MERGE (movie:Movie {id: $movieId})
SET movie.title = $title
WITH movie
UNWIND $genres AS name
MERGE (genre:Genre {name: name})
MERGE (movie)-[:IN_GENRE]->(genre)
"""


def read_movie(movie_id):
    basex = shutil.which("basex")
    if not basex:
        raise ValueError("BaseX debe estar disponible en PATH.")

    with TemporaryDirectory() as temporary_directory:
        catalog_file = Path(temporary_directory) / "catalog.json"
        subprocess.run(
            [basex, "-i", str(ROOT / "xml/syndication_feed.xml"),
             "-o", str(catalog_file), str(ROOT / "xml/catalogo-para-mongo.xq")],
            check=True,
        )
        catalog = json.loads(catalog_file.read_text(encoding="utf-8"))

    for movie in catalog:
        if movie["_id"] == movie_id:
            return movie
    raise ValueError(f"{movie_id} no aparece en la salida filtrada del catálogo XML.")


def run_demo(movie, viewer_id, password):
    mongo_uri = os.environ.get("MONGODB_URI", "mongodb://localhost:27017")
    mongo_database = os.environ.get("MONGODB_DATABASE", "cineverse_db")
    graph_uri = os.environ.get("NEO4J_URI", "bolt://localhost:7687")
    graph_database = os.environ.get("NEO4J_DATABASE", "cineverse-graph")
    graph_username = os.environ.get("NEO4J_USERNAME", "neo4j")
    recommendations = (ROOT / "neo4j/recommendations.cypher").read_text(encoding="utf-8")

    movie_fields = {key: value for key, value in movie.items() if key != "_id"}
    with (
        MongoClient(mongo_uri, serverSelectionTimeoutMS=5000) as mongo,
        GraphDatabase.driver(
            graph_uri, auth=(graph_username, password),
            connection_timeout=5, max_transaction_retry_time=5,
        ) as graph,
    ):
        mongo.admin.command("ping")
        viewers, _, _ = graph.execute_query(
            "MATCH (viewer:User {id: $viewerId}) RETURN viewer.id AS id",
            viewerId=viewer_id, database_=graph_database, routing_=RoutingControl.READ,
        )
        if not viewers:
            raise ValueError(f"No existe {viewer_id} en el grafo. Carga neo4j/seed.cypher primero.")

        result = mongo[mongo_database].media_catalog.update_one(
            {"_id": movie["_id"]}, {"$set": movie_fields}, upsert=True,
        )
        mongo_status = "insertada" if result.upserted_id is not None else "verificada"
        if result.modified_count:
            mongo_status = "actualizada"
        print(f"MongoDB {mongo_database}: película {movie['_id']} {mongo_status}.")

        _, summary, _ = graph.execute_query(
            UPSERT_MOVIE, movieId=movie["_id"], title=movie["title"],
            genres=movie["genres"], database_=graph_database,
        )
        counters = summary.counters
        print(
            f"Neo4j {graph_database}: {movie['title']} ({movie['_id']}) | "
            f"nodos creados: {counters.nodes_created} | "
            f"relaciones creadas: {counters.relationships_created}"
        )

        records, _, _ = graph.execute_query(
            recommendations, viewerId=viewer_id,
            database_=graph_database, routing_=RoutingControl.READ,
        )
        print(f"Recomendaciones para {viewer_id} ({len(records)}):")
        for record in records:
            print(
                f"- {record['title']} ({record['movie_id']}) | "
                f"amistades: {record['recommending_friends']} | "
                f"promedio: {record['average_score']:.2f}"
            )


def main():
    parser = argparse.ArgumentParser(description="Integra el catálogo XML con MongoDB y Neo4j.")
    parser.add_argument("--movie-id", default="m008", help="ID de película del feed (m008 por defecto)")
    parser.add_argument("--viewer-id", default="u001", help="Usuario de recomendaciones (u001 por defecto)")
    args = parser.parse_args()

    try:
        load_dotenv(ROOT / ".env", override=False, encoding="utf-8-sig")
        movie = read_movie(args.movie_id)
        password = os.environ.get("NEO4J_PASSWORD") or getpass.getpass("Contraseña de Neo4j: ")
        run_demo(movie, args.viewer_id, password)
    except (ValueError, OSError, subprocess.CalledProcessError, PyMongoError, Neo4jError, DriverError) as error:
        print(f"No se completó la integración: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
