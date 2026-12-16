"""Перевірка обмежень бази даних coursedb (таблиця 6.1 курсової).

Кожна перевірка виконується в транзакції, яка відкочується, тож база не змінюється.
Запуск з папки backend:
    python tests/test_db_constraints.py
Параметри підключення: DB_HOST (localhost), DB_PORT (5432), DB_NAME (coursedb),
DB_USER і DB_PASSWORD (обов'язкові).
"""
import os
import sys
import psycopg
from psycopg import errors

CONN = dict(
    host=os.environ.get("DB_HOST", "localhost"),
    port=int(os.environ.get("DB_PORT", "5432")),
    dbname=os.environ.get("DB_NAME", "coursedb"),
    user=os.environ["DB_USER"],
    password=os.environ["DB_PASSWORD"],
)

rows = []


def record(name, expected, actual, ok):
    rows.append((name, expected, actual, "пройдено" if ok else "НЕ пройдено"))


def expect_error(cur, sql, params, error_cls, constraint=None):
    """Очікуємо помилку заданого класу; повертаємо текст помилки."""
    try:
        cur.execute(sql, params)
    except error_cls as exc:
        text = str(exc)
        if constraint is None or constraint in text:
            return True, text.splitlines()[0]
        return False, text.splitlines()[0]
    return False, "вставку прийнято"


def main():
    with psycopg.connect(**CONN) as conn:
        cur = conn.cursor()

        cur.execute("SELECT count(*) FROM movies")
        movies = cur.fetchone()[0]
        record("Підключення і підрахунок фільмів", "Успішно", f"Успішно; {movies} фільмів", movies == 4799)

        cur.execute("SELECT folder_id FROM favorite_folders WHERE user_id = 11 ORDER BY folder_id LIMIT 1")
        folder_id = cur.fetchone()[0]

        # 1. CHECK: від'ємний рейтинг
        conn.rollback()
        ok, actual = expect_error(cur,
            "INSERT INTO ratings (user_id, movie_id, rating) VALUES (11, 1882, -1.0)",
            None, errors.CheckViolation, "ratings_value_check")
        record("Від’ємний рейтинг (-1.0)", "Відхилення CHECK", "Відхилено: ratings_value_check" if ok else actual, ok)
        conn.rollback()

        # 2. FK: обране з неіснуючим фільмом
        ok, actual = expect_error(cur,
            "INSERT INTO favorites (user_id, movie_id, folder_id) VALUES (11, 999999, %s)",
            (folder_id,), errors.ForeignKeyViolation, "favorites_movie_id_fkey")
        record("Вставка обране з неіснуючим фільмом", "Відхилення FK",
               "Відхилено: favorites_movie_id_fkey" if ok else actual, ok)
        conn.rollback()

        # 3. Каскадне видалення: папка з фільмом, після видалення записів немає
        cur.execute("INSERT INTO favorite_folders (user_id, name) VALUES (11, 'tmp_cascade_check') RETURNING folder_id")
        tmp = cur.fetchone()[0]
        cur.execute("INSERT INTO favorites (user_id, movie_id, folder_id) VALUES (11, 1882, %s)", (tmp,))
        cur.execute("DELETE FROM favorite_folders WHERE folder_id = %s", (tmp,))
        cur.execute("SELECT count(*) FROM favorites WHERE folder_id = %s", (tmp,))
        left = cur.fetchone()[0]
        record("Видалення папки", "Каскадне видалення записів favorites", f"Записів папки після видалення: {left}", left == 0)
        conn.rollback()

        # 4. Переповнення numeric(2,1): рейтинг 11,0
        ok, actual = expect_error(cur,
            "INSERT INTO ratings (user_id, movie_id, rating) VALUES (11, 1882, 11.0)",
            None, errors.NumericValueOutOfRange)
        record("Рейтинг 11,0", "Відхилення типом numeric(2,1)",
               "Відхилено: надлишок поля numeric" if ok else actual, ok)
        conn.rollback()

        # 5. SQL: топ фільмів (запит зі слайда 10)
        cur.execute("""SELECT title, vote_average, vote_count FROM movies
                       WHERE vote_count >= 1000 ORDER BY vote_average DESC, vote_count DESC LIMIT 10""")
        top = cur.fetchall()
        record("SQL: топ фільмів за оцінкою", "Список фільмів із полями оцінки",
               f"Коректно; повернуто {len(top)} рядків", len(top) == 10 and top[0][0] == "The Shawshank Redemption")

        # 6. SQL: фільми в папках користувача 11 (запит зі слайда 10)
        cur.execute("""SELECT m.title, f.name FROM favorites fav
                       JOIN movies m ON m.movie_id = fav.movie_id
                       JOIN favorite_folders f ON f.folder_id = fav.folder_id
                       WHERE fav.user_id = 11""")
        mine = cur.fetchall()
        record("SQL: фільми в папках користувача", "Фільми з назвами папок",
               f"Коректно; повернуто {len(mine)} рядків", len(mine) == 7)

        # 7. Транзакція: вставка і відкат
        cur.execute("SELECT count(*) FROM favorite_folders WHERE user_id = 11")
        before = cur.fetchone()[0]
        cur.execute("INSERT INTO favorite_folders (user_id, name) VALUES (11, 'tmp_rollback_check')")
        conn.rollback()
        cur.execute("SELECT count(*) FROM favorite_folders WHERE user_id = 11")
        after = cur.fetchone()[0]
        record("SQL: вставка у транзакції", "Вставка і відкат",
               "Коректно; відкат виконано" if before == after else "Відкат не спрацював", before == after)

    width = [max(len(str(r[i])) for r in rows + [("Перевірка", "Очікуваний результат", "Фактичний результат", "Результат")]) for i in range(4)]
    header = ("Перевірка", "Очікуваний результат", "Фактичний результат", "Результат")
    print(" | ".join(h.ljust(width[i]) for i, h in enumerate(header)))
    for r in rows:
        print(" | ".join(str(v).ljust(width[i]) for i, v in enumerate(r)))
    passed = sum(1 for r in rows if r[3] == "пройдено")
    print(f"\nПІДСУМОК: {passed} з {len(rows)} пройдено")
    return 0 if passed == len(rows) else 1


if __name__ == "__main__":
    sys.exit(main())
