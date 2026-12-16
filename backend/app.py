
import os
import random
import psycopg

from dotenv import load_dotenv

load_dotenv()

from flask import Flask, jsonify, request, send_from_directory, session
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)

app.config["SECRET_KEY"] = os.environ["FLASK_SECRET_KEY"]

app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

CORS(
    app,
    supports_credentials=True,
    origins=["http://127.0.0.1:5500"]
)


def get_connection():
    return psycopg.connect(
        host=os.environ.get("DB_HOST", "localhost"),
        port=int(os.environ.get("DB_PORT", "5432")),
        dbname=os.environ.get("DB_NAME", "coursedb"),
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
    )



@app.route("/api/collection-categories")
def get_collection_categories():
    with get_connection() as connection:
        with connection.cursor() as cursor:

            # Отримуємо добірку тижня
            weekly_collection = get_saved_weekly_collection(cursor)

            if weekly_collection is None:
                weekly_collection = create_weekly_collection(cursor)

            weekly_collection_id = (
                weekly_collection["collection_id"]
                if weekly_collection else None
            )

            # Отримуємо щоденні добірки для кожної категорії
            rows = get_daily_category_collections(
                cursor,
                weekly_collection_id
            )

            categories = []

            for row in rows:
                category = {
                    "category_id": row["category_id"],
                    "name": row["category_name"],
                    "description": row["category_description"],
                    "collection": None
                }

                if row["collection_id"] is not None:
                    category["collection"] = {
                        "collection_id": row["collection_id"],
                        "name": row["collection_name"],
                        "description": row["collection_description"]
                    }

                categories.append(category)

    return jsonify(categories)


@app.route("/api/home-collections")
def get_home_collections():
    with get_connection() as connection:
        with connection.cursor() as cursor:

            # Отримуємо добірку тижня
            weekly_collection = get_saved_weekly_collection(cursor)

            if weekly_collection is None:
                weekly_collection = create_weekly_collection(cursor)

            weekly_collection_id = (
                weekly_collection["collection_id"]
                if weekly_collection else None
            )

            # Отримуємо ті самі шість добірок, що й для сторінки «Фільми»
            category_rows = get_daily_category_collections(
                cursor,
                weekly_collection_id
            )

            # Вибираємо ще три інші добірки
            home_rows = get_daily_home_collections(
                cursor,
                weekly_collection_id,
                category_rows
            )

            collections = []

            for row in home_rows:
                collection = get_collection_data(
                    cursor,
                    row["collection_id"],
                    limit=4
                )

                if collection is not None:
                    collection["category_name"] = row["category_name"]
                    collections.append(collection)

    return jsonify(collections)



@app.route("/api/collections/<int:collection_id>")
def get_collection(collection_id):

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    c.collection_id,
                    c.name AS collection_name,
                    c.description AS collection_description,

                    m.movie_id,
                    m.title,
                    m.release_date,
                    m.poster_url,
                    m.vote_average,
                    m.vote_count,
                    m.overview,

                    ARRAY_AGG(DISTINCT g.name)
                        FILTER (WHERE g.name IS NOT NULL) AS genres

                FROM collections c

                LEFT JOIN collection_keywords ck
                    ON ck.collection_id = c.collection_id

                LEFT JOIN movie_keywords mk
                    ON mk.keyword_id = ck.keyword_id

                LEFT JOIN movies m
                    ON m.movie_id = mk.movie_id

                LEFT JOIN movie_genres mg
                    ON mg.movie_id = m.movie_id

                LEFT JOIN genres g
                    ON g.genre_id = mg.genre_id

                WHERE c.collection_id = %s

                GROUP BY
                    c.collection_id,
                    c.name,
                    c.description,
                    m.movie_id

                ORDER BY
                    m.popularity DESC NULLS LAST,
                    m.vote_average DESC NULLS LAST
            """, (collection_id,))

            rows = cursor.fetchall()

            if not rows:
                return jsonify({"error": "Добірку не знайдено"}), 404

            columns = [column.name for column in cursor.description]

            collection = {
                "collection_id": rows[0][0],
                "name": rows[0][1],
                "description": rows[0][2],
                "movies": []
            }

            for row in rows:
                movie = dict(zip(columns, row))

                if movie["movie_id"] is not None:
                    collection["movies"].append({
                        "movie_id": movie["movie_id"],
                        "title": movie["title"],
                        "release_date": movie["release_date"].isoformat()
                            if movie["release_date"] else None,
                        "poster_url": movie["poster_url"],
                        "vote_average": movie["vote_average"],
                        "vote_count": movie["vote_count"],
                        "overview": movie["overview"],
                        "genres": movie["genres"] or []
                    })

    return jsonify(collection)

@app.route("/api/people/search")
def search_people():
    search_query = request.args.get("q", "").strip()

    if not search_query:
        return jsonify([])

    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                   SELECT
                    p.people_id,
                    p.full_name,
                    p.birth_date,
                    p.photo_url,
                    STRING_AGG(DISTINCT mp.role, ', ' ORDER BY mp.role) AS roles,
                    COUNT(DISTINCT mp.movie_id) AS movies_count
                FROM people p
                LEFT JOIN movie_people mp
                    ON mp.people_id = p.people_id
                WHERE
                    LOWER(TRIM(p.full_name)) = LOWER(TRIM(%s))
                    OR (
                        LOWER(p.full_name) LIKE LOWER(%s)
                        AND NOT EXISTS (
                            SELECT 1
                            FROM people p_exact
                            WHERE LOWER(TRIM(p_exact.full_name)) =
                                LOWER(TRIM(%s))
                        )
                    )
                GROUP BY p.people_id
                ORDER BY
                    CASE
                        WHEN LOWER(TRIM(p.full_name)) =
                            LOWER(TRIM(%s)) THEN 0
                        ELSE 1
                    END,
                    p.birth_date DESC NULLS LAST
                LIMIT 10
            """, (
                search_query,
                f"{search_query}%",
                search_query,
                search_query
            ))

            columns = [column.name for column in cursor.description]
            people = [
                dict(zip(columns, row))
                for row in cursor.fetchall()
            ]

    for person in people:
        person["birth_date"] = (
            person["birth_date"].isoformat()
            if person["birth_date"] else None
        )

    return jsonify(people)

@app.route("/api/movies/search")
def search_movies():
    search_query = request.args.get("q", "").strip()
    genre = request.args.get("genre", "")
    year = request.args.get("year", "")
    rating = request.args.get("rating", "")
    sort = request.args.get("sort", "popularity")

    print("ЖАНР:", genre)
    print("РІК:", year)
    print("РЕЙТИНГ:", rating)
    print("СОРТУВАННЯ:", sort)

    conditions = []
    params = []

    if search_query:
        search_pattern = f"%{search_query}%"

        conditions.append("""
            (
                m.title ILIKE %s

                OR EXISTS (
                    SELECT 1
                    FROM movie_people mp
                    JOIN people p ON p.people_id = mp.people_id
                    WHERE mp.movie_id = m.movie_id
                    AND (
                        LOWER(TRIM(p.full_name)) = LOWER(TRIM(%s))
                        OR (
                            LOWER(p.full_name) LIKE LOWER(%s)
                            AND NOT EXISTS (
                                SELECT 1
                                FROM people p_exact
                                WHERE LOWER(TRIM(p_exact.full_name)) =
                                        LOWER(TRIM(%s))
                            )
                        )
                    )
                )

                OR EXISTS (
                    SELECT 1
                    FROM movie_genres mg2
                    JOIN genres g2 ON g2.genre_id = mg2.genre_id
                    WHERE mg2.movie_id = m.movie_id
                    AND g2.name ILIKE %s
                )
            )
        """)

        params.extend([
            search_pattern,
            search_query,
            f"{search_query}%",
            search_query,
            search_pattern
        ])
    if genre:
        conditions.append("""
            EXISTS (
                SELECT 1
                FROM movie_genres mg
                JOIN genres g ON g.genre_id = mg.genre_id
                WHERE mg.movie_id = m.movie_id
                AND g.name = %s
            )
        """)
        params.append(genre)

    if year:
        if year == "before-2000":
            conditions.append("EXTRACT(YEAR FROM m.release_date) < 2000")

        else:
            start_year, end_year = year.split("-")

            conditions.append(
                "EXTRACT(YEAR FROM m.release_date) BETWEEN %s AND %s"
            )

            params.extend([int(start_year), int(end_year)])

    if rating:
        conditions.append("m.vote_average >= %s")
        params.append(float(rating))

    sort_options = {
        "popularity": "m.popularity DESC NULLS LAST",
        "rating": "m.vote_average DESC NULLS LAST",
        "revenue": "m.revenue DESC NULLS LAST",
        "date": "m.release_date DESC NULLS LAST"
    }

    order_by = sort_options.get(sort, sort_options["popularity"])

    with get_connection() as connection:
        with connection.cursor() as cursor:
            query = """
                SELECT
                    m.movie_id,
                    m.title,
                    m.release_date,
                    m.poster_url,
                    m.vote_average,
                    m.vote_count,
                    m.overview,
                    ARRAY_AGG(g.name ORDER BY g.name)
                        FILTER (WHERE g.name IS NOT NULL) AS genres

                FROM movies m

                LEFT JOIN movie_genres mg
                    ON mg.movie_id = m.movie_id

                LEFT JOIN genres g
                    ON g.genre_id = mg.genre_id
            """

            if conditions:
                query += " WHERE " + " AND ".join(conditions)

            query += f"""
                GROUP BY m.movie_id
                ORDER BY {order_by}
                LIMIT 20
            """
            print("SQL:", query)
            print("PARAMS:", params)
            print("КІЛЬКІСТЬ %s:", query.count("%s"))
            print("КІЛЬКІСТЬ ПАРАМЕТРІВ:", len(params))
            cursor.execute(query, params)


            columns = [column.name for column in cursor.description]

            movies = [
                dict(zip(columns, row))
                for row in cursor.fetchall()
            ]

    for movie in movies:
        movie["release_date"] = (
            movie["release_date"].isoformat()
            if movie["release_date"] else None
        )

    return jsonify(movies)

@app.route("/api/people/<int:people_id>/movies")
def get_person_movies(people_id):

    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    m.movie_id,
                    m.title,
                    m.release_date,
                    m.poster_url,
                    m.vote_average,
                    m.vote_count,
                    m.overview,
                    mp.role
                FROM movie_people mp
                JOIN movies m
                    ON m.movie_id = mp.movie_id
                WHERE mp.people_id = %s
                ORDER BY m.release_date DESC NULLS LAST
            """, (people_id,))

            columns = [column.name for column in cursor.description]

            movies = [
                dict(zip(columns, row))
                for row in cursor.fetchall()
            ]

    for movie in movies:
        movie["release_date"] = (
            movie["release_date"].isoformat()
            if movie["release_date"] else None
        )

    return jsonify(movies)


@app.route("/api/weekly-movie")
def get_weekly_movie():
    with get_connection() as connection:
        with connection.cursor() as cursor:

            weekly_movie = get_saved_weekly_movie(cursor)

            if weekly_movie is None:
                weekly_movie = create_weekly_movie(cursor)

    if weekly_movie is None:
        return jsonify({"error": "Не вдалося знайти фільм тижня"}), 404

    weekly_movie["release_date"] = (
        weekly_movie["release_date"].isoformat()
        if weekly_movie["release_date"] else None
    )

    return jsonify(weekly_movie)

def get_saved_weekly_movie(cursor):
    cursor.execute("""
        SELECT
            m.movie_id,
            m.title,
            m.release_date,
            m.poster_url,
            m.vote_average,
            m.vote_count,
            m.overview,
            m.runtime,
            ARRAY_AGG(g.name ORDER BY g.name)
                FILTER (WHERE g.name IS NOT NULL) AS genres
        FROM weekly_movies wm
        JOIN movies m ON m.movie_id = wm.movie_id
        LEFT JOIN movie_genres mg ON mg.movie_id = m.movie_id
        LEFT JOIN genres g ON g.genre_id = mg.genre_id
        WHERE wm.week_start = date_trunc('week', CURRENT_DATE)::date
        GROUP BY m.movie_id
    """)

    columns = [column.name for column in cursor.description]
    row = cursor.fetchone()

    if row is None:
        return None

    return dict(zip(columns, row))

def get_weekly_candidates(cursor):
    cursor.execute("""
        WITH average_rating AS (
            SELECT AVG(vote_average) AS c
            FROM movies
            WHERE vote_average IS NOT NULL
        ),

        candidates AS (
            SELECT
                m.movie_id,
                m.title,
                m.release_date,
                m.poster_url,
                m.vote_average,
                m.vote_count,

                (
                    m.vote_count::numeric / (m.vote_count + 300)
                ) * m.vote_average
                +
                (
                    300.0 / (m.vote_count + 300)
                ) * ar.c AS weighted_rating

            FROM movies m
            CROSS JOIN average_rating ar

            WHERE m.vote_average >= 7.0
              AND m.vote_count >= 300
              AND m.poster_url IS NOT NULL
              AND m.title IS NOT NULL

              AND m.movie_id NOT IN (
                  547, 96, 789, 95, 128,
                  29, 200, 83, 201, 89,
                  4599, 3622, 2286, 2454, 1882,
                  810, 698, 1975, 635, 691,
                  2295, 263, 2153, 1988, 1197,
                  119, 926, 3865, 1533, 843
              )

              AND NOT EXISTS (
                  SELECT 1
                  FROM weekly_movies wm
                  WHERE wm.movie_id = m.movie_id
                    AND wm.week_start >= CURRENT_DATE - INTERVAL '12 weeks'
              )
        )

        SELECT *
        FROM candidates
        ORDER BY weighted_rating DESC
        LIMIT 20
    """)

    columns = [column.name for column in cursor.description]

    return [
        dict(zip(columns, row))
        for row in cursor.fetchall()
    ]

def create_weekly_movie(cursor):
    candidates = get_weekly_candidates(cursor)

    if not candidates:
        return None

    selected_movie = random.choice(candidates)

    cursor.execute("""
        INSERT INTO weekly_movies (movie_id, week_start)
        VALUES (
            %s,
            date_trunc('week', CURRENT_DATE)::date
        )
        ON CONFLICT (week_start) DO NOTHING
    """, (selected_movie["movie_id"],))

    return get_saved_weekly_movie(cursor)


@app.route("/")
def home():
    return "FRAME API працює!"

@app.route("/movie")
def movie_page():
    return send_from_directory(
        "../frontend",
        "movie.html"
    )


@app.route("/api/discover-movies")
def get_discover_movies():
    movie_ids = [
        4599, 3622, 2286, 2454, 1882,
        810, 698, 1975, 635, 691,
        2295, 263, 2153, 1988, 1197,
        119, 926, 3865, 1533, 843
    ]

    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    m.movie_id,
                    m.title,
                    m.release_date,
                    m.poster_url,
                    m.vote_average,
                    m.vote_count,
                    ARRAY_AGG(g.name ORDER BY g.name)
                        FILTER (WHERE g.name IS NOT NULL) AS genres
                FROM unnest(%s::int[]) WITH ORDINALITY
                    AS selected(movie_id, position)
                JOIN movies m ON m.movie_id = selected.movie_id
                LEFT JOIN movie_genres mg ON mg.movie_id = m.movie_id
                LEFT JOIN genres g ON g.genre_id = mg.genre_id
                GROUP BY m.movie_id, selected.position
                ORDER BY selected.position
            """, (movie_ids,))

            columns = [column.name for column in cursor.description]

            movies = [
                dict(zip(columns, row))
                for row in cursor.fetchall()
            ]

    for movie in movies:
        movie["release_date"] = (
            movie["release_date"].isoformat()
            if movie["release_date"] else None
        )

    return jsonify(movies)

@app.route("/api/popular-movies")
def get_popular_movies():
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT movie_id, title, release_date,
                    poster_url, vote_average, vote_count, popularity
                FROM movies
                WHERE popularity IS NOT NULL
                ORDER BY popularity DESC
                LIMIT 10
            """)

            columns = [column.name for column in cursor.description]
            movies = [
                dict(zip(columns, row))
                for row in cursor.fetchall()
            ]

    for movie in movies:
        movie["release_date"] = (
            movie["release_date"].isoformat()
            if movie["release_date"] else None
        )

    return jsonify(movies)

@app.route("/api/movies/<int:movie_id>")
def get_movie(movie_id):

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    movie_id,
                    title,
                    release_date,
                    runtime,
                    overview,
                    budget,
                    revenue,
                    poster_url,
                    tmdb_id,
                    vote_average,
                    vote_count,
                    popularity,

                    -- Місце фільму серед усіх фільмів
                    (
                        SELECT COUNT(*) + 1
                        FROM movies AS other
                        WHERE other.vote_average > movies.vote_average
                        AND other.vote_average IS NOT NULL
                    ) AS ranking_position,

                    -- Кількість фільмів, які мають рейтинг
                    (
                        SELECT COUNT(*)
                        FROM movies
                        WHERE vote_average IS NOT NULL
                    ) AS total_ranked_movies,

                    -- Режисери
                    (
                        SELECT STRING_AGG(p.full_name, ', ')
                        FROM movie_people mp
                        JOIN people p
                            ON p.people_id = mp.people_id
                        WHERE mp.movie_id = movies.movie_id
                        AND mp.role = 'director'
                    ) AS director,

                    -- Жанри
                    (
                        SELECT ARRAY_AGG(g.name ORDER BY g.name)
                        FROM movie_genres mg
                        JOIN genres g
                            ON g.genre_id = mg.genre_id
                        WHERE mg.movie_id = movies.movie_id
                    ) AS genres,

                    -- Акторський склад
                    (
                        SELECT COALESCE(
                            JSON_AGG(
                                JSON_BUILD_OBJECT(
                                    'people_id', actors.people_id,
                                    'full_name', actors.full_name,
                                    'photo_url', actors.photo_url
                                )
                            ),
                            '[]'::json
                        )
                        FROM (
                            SELECT
                                p.people_id,
                                p.full_name,
                                p.photo_url
                            FROM movie_people mp
                            JOIN people p
                                ON p.people_id = mp.people_id
                            WHERE mp.movie_id = movies.movie_id
                            AND mp.role = 'actor'
                            ORDER BY p.people_id
                            LIMIT 6
                        ) AS actors
                    ) AS cast

                FROM movies
                WHERE movie_id = %s;
            """, (movie_id,))

            movie = cursor.fetchone()

            if movie is None:
                return jsonify({"error": "Фільм не знайдено"}), 404

            columns = [column.name for column in cursor.description]
            movie_data = dict(zip(columns, movie))

            if movie_data["release_date"] is not None:
                movie_data["release_date"] = movie_data["release_date"].isoformat()

            return jsonify(movie_data)

@app.route("/api/movies/<int:movie_id>/similar")
def get_similar_movies(movie_id):

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                WITH keyword_weights AS (
                    SELECT
                        keyword_id,
                        LN(
                            (SELECT COUNT(*) FROM movies)::NUMERIC
                            /
                            COUNT(DISTINCT movie_id)::NUMERIC
                        ) AS weight
                    FROM movie_keywords
                    GROUP BY keyword_id
                ),

                keyword_matches AS (
                    SELECT
                        other.movie_id,
                        SUM(kw.weight) AS keyword_score,
                        COUNT(*) AS common_keywords
                    FROM movie_keywords current
                    JOIN movie_keywords other
                        ON current.keyword_id = other.keyword_id
                    JOIN keywords k
                        ON k.keyword_id = current.keyword_id
                    JOIN keyword_weights kw
                        ON kw.keyword_id = current.keyword_id
                    WHERE current.movie_id = %s
                      AND other.movie_id <> %s
                      AND k.name NOT IN (
                          '3d',
                          'cgi',
                          'woman director',
                          'duringcreditsstinger',
                          'aftercreditsstinger'
                      )
                    GROUP BY other.movie_id
                ),

                genre_matches AS (
                    SELECT
                        other.movie_id,
                        COUNT(*) AS common_genres
                    FROM movie_genres current
                    JOIN movie_genres other
                        ON current.genre_id = other.genre_id
                    WHERE current.movie_id = %s
                      AND other.movie_id <> %s
                    GROUP BY other.movie_id
                ),

                candidates AS (
                    SELECT
                        m.movie_id,
                        m.title,
                        m.release_date,
                        m.poster_url,
                        m.vote_average,

                        COALESCE(k.common_keywords, 0) AS common_keywords,
                        COALESCE(g.common_genres, 0) AS common_genres,
                        COALESCE(k.keyword_score, 0) AS keyword_score,

                        COALESCE(k.keyword_score, 0)
                            + COALESCE(g.common_genres, 0) * 2
                            AS similarity_score

                    FROM movies m
                    LEFT JOIN keyword_matches k
                        ON m.movie_id = k.movie_id
                    LEFT JOIN genre_matches g
                        ON m.movie_id = g.movie_id

                    WHERE COALESCE(k.common_keywords, 0) >= 1
                       OR COALESCE(g.common_genres, 0) >= 1
                ),

                ranked AS (
                    SELECT
                        *,
                        CASE
                            WHEN common_keywords >= 3 THEN 1
                            WHEN common_keywords = 2 THEN 2
                            WHEN common_keywords = 1 THEN 3
                            ELSE 4
                        END AS recommendation_level
                    FROM candidates
                )

                SELECT
                    movie_id,
                    title,
                    release_date,
                    poster_url,
                    vote_average,
                    common_keywords,
                    common_genres,
                    ROUND(keyword_score::NUMERIC, 2) AS keyword_score,
                    ROUND(similarity_score::NUMERIC, 2) AS similarity_score,
                    recommendation_level

                FROM ranked

                ORDER BY
                    recommendation_level,
                    similarity_score DESC,
                    vote_average DESC NULLS LAST

                LIMIT 10;
            """, (movie_id, movie_id, movie_id, movie_id))

            similar_movies = cursor.fetchall()

            columns = [column.name for column in cursor.description]

            movies_list = []

            for movie in similar_movies:
                movie_data = dict(zip(columns, movie))

                if movie_data["release_date"] is not None:
                    movie_data["release_date"] = movie_data["release_date"].isoformat()

                movies_list.append(movie_data)

            return jsonify(movies_list)

def get_saved_weekly_collection(cursor):
    cursor.execute("""
        SELECT
            c.collection_id,
            c.name,
            c.description
        FROM weekly_collections wc
        JOIN collections c
            ON wc.collection_id = c.collection_id
        WHERE wc.week_start = date_trunc('week', CURRENT_DATE)::date
    """)

    row = cursor.fetchone()

    if row is None:
        return None

    columns = [column.name for column in cursor.description]

    return dict(zip(columns, row))


def get_daily_category_collections(cursor, weekly_collection_id):
    cursor.execute("""
        SELECT
            cc.category_id,
            cc.name AS category_name,
            cc.description AS category_description,

            c.collection_id,
            c.name AS collection_name,
            c.description AS collection_description

        FROM collection_categories cc

        LEFT JOIN LATERAL (
            SELECT
                collection_id,
                name,
                description

            FROM collections

            WHERE category_id = cc.category_id
              AND (
                  %s IS NULL
                  OR collection_id <> %s
              )

            ORDER BY md5(
                collection_id::text || CURRENT_DATE::text
            )

            LIMIT 1

        ) c ON TRUE

        ORDER BY cc.sort_order, cc.category_id
    """, (weekly_collection_id, weekly_collection_id))

    columns = [column.name for column in cursor.description]

    return [
        dict(zip(columns, row))
        for row in cursor.fetchall()
    ]


def get_daily_home_collections(cursor, weekly_collection_id, category_rows):
    # Отримуємо ID добірок, які вже показуються на сторінці «Фільми»
    selected_ids = [
        row["collection_id"]
        for row in category_rows
        if row["collection_id"] is not None
    ]

    cursor.execute("""
        SELECT
            c.collection_id,
            c.name AS collection_name,
            c.description AS collection_description,
            cc.category_id,
            cc.name AS category_name

        FROM collections c

        JOIN collection_categories cc
            ON c.category_id = cc.category_id

        WHERE (
            %s IS NULL
            OR c.collection_id <> %s
        )

        AND NOT (c.collection_id = ANY(%s::int[]))

        ORDER BY md5(
            c.collection_id::text || CURRENT_DATE::text
        )

        LIMIT 3
    """, (
        weekly_collection_id,
        weekly_collection_id,
        selected_ids
    ))

    columns = [column.name for column in cursor.description]

    return [
        dict(zip(columns, row))
        for row in cursor.fetchall()
    ]



def get_weekly_collection_candidates(cursor):
    cursor.execute("""
        SELECT
            c.collection_id,
            c.name,
            c.description,
            COUNT(DISTINCT m.movie_id) AS movie_count

        FROM collections c

        JOIN collection_keywords ck
            ON c.collection_id = ck.collection_id

        JOIN movie_keywords mk
            ON ck.keyword_id = mk.keyword_id

        JOIN movies m
            ON mk.movie_id = m.movie_id

        WHERE m.poster_url IS NOT NULL

          AND NOT EXISTS (
              SELECT 1
              FROM weekly_collections wc
              WHERE wc.collection_id = c.collection_id
                AND wc.week_start >= CURRENT_DATE - INTERVAL '12 weeks'
          )

        GROUP BY
            c.collection_id,
            c.name,
            c.description

        HAVING COUNT(DISTINCT m.movie_id) >= 4

        ORDER BY RANDOM()
    """)

    columns = [column.name for column in cursor.description]

    return [
        dict(zip(columns, row))
        for row in cursor.fetchall()
    ]

def create_weekly_collection(cursor):
    candidates = get_weekly_collection_candidates(cursor)

    if not candidates:
        return None

    selected_collection = random.choice(candidates)

    cursor.execute("""
        INSERT INTO weekly_collections (collection_id, week_start)
        VALUES (
            %s,
            date_trunc('week', CURRENT_DATE)::date
        )
        ON CONFLICT (week_start) DO NOTHING
    """, (selected_collection["collection_id"],))

    return get_saved_weekly_collection(cursor)


def get_collection_data(cursor, collection_id, limit=None):
    cursor.execute("""
        SELECT
            c.collection_id,
            c.name AS collection_name,
            c.description AS collection_description,

            m.movie_id,
            m.title,
            m.release_date,
            m.poster_url,
            m.vote_average,
            m.vote_count,
            m.overview,

            ARRAY_AGG(DISTINCT g.name)
                FILTER (WHERE g.name IS NOT NULL) AS genres

        FROM collections c

        LEFT JOIN collection_keywords ck
            ON ck.collection_id = c.collection_id

        LEFT JOIN movie_keywords mk
            ON mk.keyword_id = ck.keyword_id

        LEFT JOIN movies m
            ON m.movie_id = mk.movie_id

        LEFT JOIN movie_genres mg
            ON mg.movie_id = m.movie_id

        LEFT JOIN genres g
            ON g.genre_id = mg.genre_id

        WHERE c.collection_id = %s

        GROUP BY
            c.collection_id,
            c.name,
            c.description,
            m.movie_id

        ORDER BY
            m.popularity DESC NULLS LAST,
            m.vote_average DESC NULLS LAST
    """, (collection_id,))

    rows = cursor.fetchall()

    columns = [column.name for column in cursor.description]

    cursor.execute("""
        SELECT COUNT(DISTINCT mk.movie_id)
        FROM collection_keywords ck

        JOIN movie_keywords mk
            ON mk.keyword_id = ck.keyword_id

        WHERE ck.collection_id = %s
    """, (collection_id,))

    movie_count = cursor.fetchone()[0]

    if not rows:
        return None

    
    collection = {
        "collection_id": rows[0][0],
        "name": rows[0][1],
        "description": rows[0][2],
        "movie_count": movie_count,
        "movies": []
    }

    for row in rows:
        movie = dict(zip(columns, row))

        if movie["movie_id"] is not None:
            collection["movies"].append({
                "movie_id": movie["movie_id"],
                "title": movie["title"],
                "release_date": movie["release_date"].isoformat()
                    if movie["release_date"] else None,
                "poster_url": movie["poster_url"],
                "vote_average": movie["vote_average"],
                "vote_count": movie["vote_count"],
                "overview": movie["overview"],
                "genres": movie["genres"] or []
            })

    if limit is not None:
        collection["movies"] = collection["movies"][:limit]

    return collection

@app.route("/api/weekly-collection")
def get_weekly_collection():
    with get_connection() as connection:
        with connection.cursor() as cursor:
            collection_data = None
            weekly_collection = get_saved_weekly_collection(cursor)

            if weekly_collection is None:
                weekly_collection = create_weekly_collection(cursor)

            if weekly_collection is not None:
                collection_data = get_collection_data(
                    cursor,
                    weekly_collection["collection_id"],
                )

    if weekly_collection is None or collection_data is None:
        return jsonify({
            "error": "Не вдалося знайти добірку тижня"
        }), 404

    return jsonify(collection_data)

@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Некоректні дані запиту"
        }), 400

    username = data.get("username", "").strip()
    full_name = data.get("full_name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not all([username, full_name, email, password]):
        return jsonify({
            "success": False,
            "message": "Заповніть усі поля"
        }), 400

    if len(username) < 3 or len(username) > 50:
        return jsonify({
            "success": False,
            "message": "Ім'я користувача повинно містити від 3 до 50 символів"
        }), 400

    if len(full_name) > 200:
        return jsonify({
            "success": False,
            "message": "Повне ім'я не може перевищувати 200 символів"
        }), 400

    if len(password) < 8:
        return jsonify({
            "success": False,
            "message": "Пароль повинен містити щонайменше 8 символів"
        }), 400
    
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT username, email
                FROM users
                WHERE username = %s OR email = %s
            """, (username, email))

            existing_user = cursor.fetchone()

            if existing_user:
                if existing_user[0] == username:
                    return jsonify({
                        "success": False,
                        "message": "Це ім'я користувача вже зайняте"
                    }), 409

                if existing_user[1] == email:
                    return jsonify({
                        "success": False,
                        "message": "Ця електронна пошта вже зареєстрована"
                    }), 409
                
            password_hash = generate_password_hash(password)

            cursor.execute("""
                    INSERT INTO users (
                        username,
                        email,
                        password_hash,
                        full_name
                    )
                    VALUES (%s, %s, %s, %s)
                    RETURNING user_id, username, full_name, email
                """, (username, email, password_hash, full_name))

            new_user = cursor.fetchone()
            session['user_id'] = new_user[0]

            cursor.execute("""
                INSERT INTO favorite_folders (user_id, name, is_default)
                VALUES (%s, %s, TRUE)
            """, (new_user[0], "Обране"))

            return jsonify({
                "success": True,
                "message": "Реєстрація успішна",
                "user": {
                    "user_id": new_user[0],
                    "username": new_user[1],
                    "full_name": new_user[2],
                    "email": new_user[3]
                }
            }), 201


@app.route("/api/me", methods=["GET"])
def get_current_user():

    user_id = session.get('user_id')

    if not user_id:
        return jsonify({
            "success": False,
            "authenticated": False,
            "message": "Користувач не авторизований"
        }), 401

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    user_id,
                    username,
                    full_name,
                    email
                FROM users
                WHERE user_id = %s
            """, (user_id,))

            user = cursor.fetchone()

    if not user:
        session.clear()

        return jsonify({
            "success": False,
            "authenticated": False,
            "message": "Користувача не знайдено"
        }), 404

    return jsonify({
        "success": True,
        "authenticated": True,
        "user": {
            "user_id": user[0],
            "username": user[1],
            "full_name": user[2],
            "email": user[3]
        }
    }), 200


@app.route("/api/login", methods=["POST"])
def login():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Некоректні дані запиту"
        }), 400

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({
            "success": False,
            "message": "Введіть email і пароль"
        }), 400

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT user_id, username, full_name, email, password_hash
                FROM users
                WHERE email = %s
            """, (email,))

            user = cursor.fetchone()

    if not user or not check_password_hash(user[4], password):
        return jsonify({
            "success": False,
            "message": "Неправильний email або пароль"
        }), 401

    session.clear()
    session['user_id'] = user[0]

    return jsonify({
        "success": True,
        "message": "Вхід успішний",
        "user": {
            "user_id": user[0],
            "username": user[1],
            "full_name": user[2],
            "email": user[3]
        }
    }), 200



@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()

    return jsonify({
        'success': True,
        'message': 'Ви успішно вийшли з акаунту'
    })

@app.route("/api/collections", methods=["POST"])
def create_collection():

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Некоректні дані запиту"
        }), 400

    name = data.get("name", "").strip()

    if not name:
        return jsonify({
            "success": False,
            "message": "Введіть назву колекції"
        }), 400

    if len(name) > 100:
        return jsonify({
            "success": False,
            "message": "Назва колекції не може перевищувати 100 символів"
        }), 400

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                INSERT INTO favorite_folders (user_id, name)
                VALUES (%s, %s)
                ON CONFLICT (user_id, name) DO NOTHING
                RETURNING folder_id, name
            """, (user_id, name))

            collection = cursor.fetchone()

            if not collection:
                return jsonify({
                    "success": False,
                    "message": "Колекція з такою назвою вже існує"
                }), 409

    return jsonify({
        "success": True,
        "message": "Колекцію успішно створено",
        "collection": {
            "folder_id": collection[0],
            "name": collection[1]
        }
    }), 201

@app.route("/api/collections", methods=["GET"])
def get_collections():

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    ff.folder_id,
                    ff.name,
                    ff.is_default,
                    COALESCE(movie_counts.movie_count, 0) AS movie_count,
                    COALESCE(posters.posters, ARRAY[]::TEXT[]) AS posters

                FROM favorite_folders ff

                LEFT JOIN (
                    SELECT
                        folder_id,
                        COUNT(*) AS movie_count
                    FROM favorites
                    WHERE user_id = %s
                    GROUP BY folder_id
                ) movie_counts
                    ON movie_counts.folder_id = ff.folder_id

                LEFT JOIN (
                    SELECT
                        folder_id,
                        ARRAY_AGG(poster_url ORDER BY movie_id) AS posters
                    FROM (
                        SELECT
                            f.folder_id,
                            m.movie_id,
                            m.poster_url,
                            ROW_NUMBER() OVER (
                                PARTITION BY f.folder_id
                                ORDER BY m.movie_id
                            ) AS row_number
                        FROM favorites f
                        JOIN movies m
                            ON m.movie_id = f.movie_id
                        WHERE f.user_id = %s
                            AND m.poster_url IS NOT NULL
                    ) ranked_movies
                    WHERE row_number <= 4
                    GROUP BY folder_id
                ) posters
                    ON posters.folder_id = ff.folder_id

                WHERE ff.user_id = %s

                ORDER BY ff.is_default DESC, ff.folder_id DESC
            """, (user_id, user_id, user_id))

            collections = cursor.fetchall()

    return jsonify({
        "success": True,
        "collections": [
            {
                "folder_id": collection[0],
                "name": collection[1],
                "is_default": collection[2],
                "movie_count": collection[3],
                "posters": collection[4]
            }
            for collection in collections
        ]
    })

@app.route("/api/collections/<int:folder_id>/view", methods=["POST"])
def record_collection_view(folder_id):

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    with get_connection() as connection:
        with connection.cursor() as cursor:

            # Перевіряємо, чи належить колекція користувачу
            cursor.execute("""
                SELECT 1
                FROM favorite_folders
                WHERE folder_id = %s AND user_id = %s
            """, (folder_id, user_id))

            if not cursor.fetchone():
                return jsonify({
                    "success": False,
                    "message": "Колекцію не знайдено"
                }), 404

            # Записуємо перегляд або оновлюємо його час
            cursor.execute("""
                INSERT INTO collection_view_history (
                    user_id,
                    folder_id,
                    viewed_at
                )
                VALUES (%s, %s, CURRENT_TIMESTAMP)
                ON CONFLICT (user_id, folder_id)
                DO UPDATE SET viewed_at = CURRENT_TIMESTAMP
            """, (user_id, folder_id))

    return jsonify({
        "success": True,
        "message": "Перегляд колекції збережено"
    })


@app.route("/api/collections/<int:folder_id>", methods=["DELETE"])
def delete_collection(folder_id):

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                DELETE FROM favorite_folders
                WHERE folder_id = %s AND user_id = %s
                RETURNING folder_id
            """, (folder_id, user_id))

            collection = cursor.fetchone()

            if not collection:
                return jsonify({
                    "success": False,
                    "message": "Колекцію не знайдено"
                }), 404

    return jsonify({
        "success": True,
        "message": "Колекцію успішно видалено"
    })


@app.route("/api/collections/<int:folder_id>", methods=["PATCH"])
def rename_collection(folder_id):

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Некоректні дані запиту"
        }), 400

    name = data.get("name", "")

    if not isinstance(name, str):
        return jsonify({
            "success": False,
            "message": "Некоректна назва колекції"
        }), 400

    name = name.strip()

    if not name:
        return jsonify({
            "success": False,
            "message": "Введіть назву колекції"
        }), 400

    if len(name) > 100:
        return jsonify({
            "success": False,
            "message": "Назва колекції не може перевищувати 100 символів"
        }), 400

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT is_default
                FROM favorite_folders
                WHERE folder_id = %s AND user_id = %s
            """, (folder_id, user_id))

            collection = cursor.fetchone()

            if not collection:
                return jsonify({
                    "success": False,
                    "message": "Колекцію не знайдено"
                }), 404

            if collection[0]:
                return jsonify({
                    "success": False,
                    "message": "Системну колекцію «Обране» не можна перейменувати"
                }), 403

            cursor.execute("""
                UPDATE favorite_folders
                SET name = %s
                WHERE folder_id = %s AND user_id = %s
                RETURNING folder_id, name
            """, (name, folder_id, user_id))

            collection = cursor.fetchone()

            if not collection:
                return jsonify({
                    "success": False,
                    "message": "Колекцію не знайдено"
                }), 404

    return jsonify({
        "success": True,
        "message": "Назву колекції змінено",
        "collection": {
            "folder_id": collection[0],
            "name": collection[1]
        }
    })


@app.route("/api/collections/<int:folder_id>/movies", methods=["POST"])
def add_movie_to_collection(folder_id):

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Некоректні дані запиту"
        }), 400

    movie_id = data.get("movie_id")

    try:
        movie_id = int(movie_id)

        if movie_id <= 0:
            raise ValueError

    except (TypeError, ValueError):
        return jsonify({
            "success": False,
            "message": "Некоректний ID фільму"
        }), 400

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT 1
                FROM favorite_folders
                WHERE folder_id = %s AND user_id = %s
            """, (folder_id, user_id))

            if not cursor.fetchone():
                return jsonify({
                    "success": False,
                    "message": "Колекцію не знайдено"
                }), 404

            cursor.execute("""
                SELECT 1
                FROM movies
                WHERE movie_id = %s
            """, (movie_id,))

            if not cursor.fetchone():
                return jsonify({
                    "success": False,
                    "message": "Фільм не знайдено"
                }), 404

            cursor.execute("""
                INSERT INTO favorites (user_id, movie_id, folder_id)
                VALUES (%s, %s, %s)
                ON CONFLICT (user_id, movie_id, folder_id) DO NOTHING
            """, (user_id, movie_id, folder_id))

            added = cursor.rowcount > 0

    return jsonify({
        "success": True,
        "added": added,
        "message": (
            "Фільм додано до колекції"
            if added else
            "Фільм уже є в цій колекції"
        )
    })

@app.route("/api/recent-collections", methods=["GET"])
def get_recent_collections():

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    ff.folder_id,
                    ff.name,
                    ff.is_default,
                    cvh.viewed_at,
                    COUNT(f.movie_id) AS movie_count,
                    ARRAY(
                        SELECT m.poster_url
                        FROM favorites f2
                        JOIN movies m ON m.movie_id = f2.movie_id
                        WHERE f2.folder_id = ff.folder_id
                        ORDER BY f2.movie_id DESC
                        LIMIT 4
                    ) AS posters
                FROM collection_view_history cvh
                JOIN favorite_folders ff
                    ON ff.folder_id = cvh.folder_id
                LEFT JOIN favorites f
                    ON f.folder_id = ff.folder_id
                WHERE cvh.user_id = %s
                GROUP BY ff.folder_id, ff.name, ff.is_default, cvh.viewed_at
                ORDER BY cvh.viewed_at DESC
                LIMIT 3
            """, (user_id,))

            collections = cursor.fetchall()

            result = []

            for collection in collections:
                result.append({
                    "folder_id": collection[0],
                    "name": collection[1],
                    "is_default": collection[2],
                    "viewed_at": collection[3].isoformat(),
                    "movie_count": collection[4],
                    "posters": collection[5]
                })

    return jsonify({
        "success": True,
        "collections": result
    })

@app.route("/api/collections/<int:folder_id>/movies/<int:movie_id>", methods=["DELETE"])
def remove_movie_from_collection(folder_id, movie_id):

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT is_default
                FROM favorite_folders
                WHERE folder_id = %s AND user_id = %s
            """, (folder_id, user_id))

            collection = cursor.fetchone()

            if not collection:
                return jsonify({
                    "success": False,
                    "message": "Колекцію не знайдено"
                }), 404

            cursor.execute("""
                DELETE FROM favorites
                WHERE user_id = %s
                  AND folder_id = %s
                  AND movie_id = %s
            """, (user_id, folder_id, movie_id))

            removed = cursor.rowcount > 0

    if not removed:
        return jsonify({
            "success": False,
            "message": "Фільм не знайдено в цій колекції"
        }), 404

    return jsonify({
        "success": True,
        "message": "Фільм видалено з колекції"
    })

@app.route("/api/movies/<int:movie_id>/view", methods=["POST"])
def record_movie_view(movie_id):

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                INSERT INTO watch_history (
                    user_id,
                    movie_id,
                    watched_at
                )
                SELECT %s, movie_id, CURRENT_TIMESTAMP
                FROM movies
                WHERE movie_id = %s
            """, (user_id, movie_id))

            if cursor.rowcount == 0:
                return jsonify({
                    "success": False,
                    "message": "Фільм не знайдено"
                }), 404

    return jsonify({
        "success": True,
        "message": "Перегляд фільму збережено"
    })

@app.route("/api/recent-movies", methods=["GET"])
def get_recent_movies():

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    movie_id,
                    title,
                    poster_url,
                    watched_at
                FROM (
                    SELECT DISTINCT ON (m.movie_id)
                        m.movie_id,
                        m.title,
                        m.poster_url,
                        wh.watched_at
                    FROM watch_history wh
                    JOIN movies m
                        ON m.movie_id = wh.movie_id
                    WHERE wh.user_id = %s
                    ORDER BY
                        m.movie_id,
                        wh.watched_at DESC,
                        wh.history_id DESC
                ) AS recent_movies
                ORDER BY watched_at DESC
                LIMIT 6
            """, (user_id,))

            rows = cursor.fetchall()

            movies = []

            for row in rows:
                movies.append({
                    "movie_id": row[0],
                    "title": row[1],
                    "poster_url": row[2],
                    "watched_at": row[3].isoformat()
                })

    return jsonify({
        "success": True,
        "movies": movies
    })


@app.route("/api/collections/<int:folder_id>/movies", methods=["GET"])
def get_collection_movies(folder_id):

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Спочатку увійдіть в акаунт"
        }), 401

    with get_connection() as connection:
        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT name
                FROM favorite_folders
                WHERE folder_id = %s AND user_id = %s
            """, (folder_id, user_id))

            collection = cursor.fetchone()

            if not collection:
                return jsonify({
                    "success": False,
                    "message": "Колекцію не знайдено"
                }), 404

            cursor.execute("""
                SELECT m.movie_id, m.title, m.poster_url, m.vote_average, m.release_date
                FROM favorites f
                JOIN movies m ON m.movie_id = f.movie_id
                WHERE f.user_id = %s AND f.folder_id = %s
                ORDER BY f.added_at DESC, f.movie_id DESC
            """, (user_id, folder_id))

            movies = cursor.fetchall()

    return jsonify({
        "success": True,
        "collection_name": collection[0],
        "movies": [
            {
                "movie_id": movie[0],
                "title": movie[1],
                "poster_url": movie[2],
                "vote_average": movie[3],
                "release_date": movie[4].isoformat() if movie[4] else None
            }
            for movie in movies
        ]
    })


@app.route("/api/moods")
def get_moods():
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT mood_id, name
                FROM moods
                ORDER BY display_order
            """)

            moods = [
                {
                    "mood_id": row[0],
                    "name": row[1]
                }
                for row in cursor.fetchall()
            ]

    return jsonify(moods)


@app.route("/api/moods/<int:mood_id>/themes")
def get_mood_themes(mood_id):
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT theme_id, name
                FROM mood_themes
                WHERE mood_id = %s
                ORDER BY display_order
            """, (mood_id,))

            themes = [
                {
                    "theme_id": row[0],
                    "name": row[1]
                }
                for row in cursor.fetchall()
            ]

    return jsonify(themes)


@app.route("/api/mood-search", methods=["POST"])
def search_movies_by_mood():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Некоректні дані запиту"
        }), 400

    theme_ids = data.get("theme_ids")

    if (
        not isinstance(theme_ids, list)
        or not theme_ids
        or any(
            not isinstance(theme_id, int)
            or isinstance(theme_id, bool)
            or theme_id <= 0
            for theme_id in theme_ids
        )
    ):
        return jsonify({
            "success": False,
            "message": "Виберіть хоча б одну тему"
        }), 400

    theme_ids = list(set(theme_ids))

    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                WITH selected_themes AS (
                    SELECT
                        theme_id,
                        name AS theme_name
                    FROM mood_themes
                    WHERE theme_id = ANY(%s::int[])
                ),

                selected_keywords AS (
                    SELECT DISTINCT
                        mtk.keyword_id,
                        st.theme_name
                    FROM selected_themes st
                    JOIN mood_theme_keywords mtk
                        ON mtk.theme_id = st.theme_id
                )

                SELECT
                    m.movie_id,
                    m.title,
                    m.release_date,
                    m.poster_url,
                    m.vote_average,
                    m.vote_count,
                    m.overview,

                    COUNT(DISTINCT mk.keyword_id)
                        AS matched_keywords,

                    STRING_AGG(
                        DISTINCT k.name,
                        ', ' ORDER BY k.name
                    ) AS keywords,

                    ARRAY_AGG(
                        DISTINCT sk.theme_name
                        ORDER BY sk.theme_name
                    ) AS matched_themes,

                    ARRAY_AGG(
                        DISTINCT g.name
                        ORDER BY g.name
                    ) FILTER (
                        WHERE g.name IS NOT NULL
                    ) AS genres

                FROM movies m

                JOIN movie_keywords mk
                    ON mk.movie_id = m.movie_id

                JOIN selected_keywords sk
                    ON sk.keyword_id = mk.keyword_id

                JOIN keywords k
                    ON k.keyword_id = mk.keyword_id

                LEFT JOIN movie_genres mg
                    ON mg.movie_id = m.movie_id

                LEFT JOIN genres g
                    ON g.genre_id = mg.genre_id

                GROUP BY m.movie_id

                ORDER BY
                    matched_keywords DESC,
                    m.vote_average DESC NULLS LAST,
                    m.popularity DESC NULLS LAST

                LIMIT 20
            """, (theme_ids,))

            columns = [
                column.name
                for column in cursor.description
            ]

            movies = [
                dict(zip(columns, row))
                for row in cursor.fetchall()
            ]

    for movie in movies:
        movie["release_date"] = (
            movie["release_date"].isoformat()
            if movie["release_date"] else None
        )

    return jsonify({
        "success": True,
        "movies": movies
    })


if __name__ == "__main__":
    app.run(debug=False)
