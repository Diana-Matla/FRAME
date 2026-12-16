
"""Перевірка маршрутів API застосунку FRAME (таблиця 6.2).

Скрипт створює тестового користувача, виконує 28 перевірок API
та видаляє тестового користувача наприкінці.

Запуск із папки backend:
    python tests/test_api.py

Змінні середовища:
    BASE_URL, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD.
"""

import json
import os
import random
import string
import sys
import urllib.error
import urllib.request
from http.cookiejar import CookieJar

import psycopg


BASE = os.environ.get("BASE_URL", "http://127.0.0.1:5000")

jar = CookieJar()
opener = urllib.request.build_opener(
    urllib.request.HTTPCookieProcessor(jar)
)

rows = []


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None

    request = urllib.request.Request(
        BASE + path,
        data=data,
        method=method,
        headers={"Content-Type": "application/json"}
    )

    try:
        with opener.open(request, timeout=30) as response:
            return response.status, response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode("utf-8", "replace")


def as_json(response):
    try:
        return json.loads(response)
    except (ValueError, TypeError):
        return None


def check(name, method, path, expected, body=None, extra=None):
    status, response = call(method, path, body)

    ok = status == expected
    if ok and extra is not None:
        ok = extra(response)

    rows.append((
        name,
        f"{method} {path}",
        str(expected),
        str(status),
        "пройдено" if ok else "НЕ пройдено"
    ))

    return status, response


def get_collections(response):
    data = as_json(response)

    if isinstance(data, dict):
        return data.get("collections", [])

    if isinstance(data, list):
        return data

    return []


def cleanup(username):
    """Видаляє лише створеного тестового користувача."""
    with psycopg.connect(
        host=os.environ.get("DB_HOST", "localhost"),
        port=os.environ.get("DB_PORT", "5432"),
        dbname=os.environ.get("DB_NAME", "coursedb"),
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"]
    ) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT user_id
                FROM users
                WHERE username = %s
                  AND email = %s
                """,
                (username, username + "@example.test")
            )

            found = cur.fetchone()

            if found is None:
                return

            user_id = found[0]

            cur.execute(
                """
                DELETE FROM favorites
                WHERE folder_id IN (
                    SELECT folder_id
                    FROM favorite_folders
                    WHERE user_id = %s
                )
                """,
                (user_id,)
            )

            cur.execute(
                "DELETE FROM favorite_folders WHERE user_id = %s",
                (user_id,)
            )

            cur.execute(
                "DELETE FROM watch_history WHERE user_id = %s",
                (user_id,)
            )

            cur.execute(
                "DELETE FROM collection_view_history WHERE user_id = %s",
                (user_id,)
            )

            cur.execute(
                "DELETE FROM users WHERE user_id = %s",
                (user_id,)
            )


def main():
    rows.clear()

    user = "test" + "".join(
        random.choices(string.ascii_lowercase, k=8)
    )
    email = user + "@example.test"
    password = "testpass123"

    try:
        # T01. Повторна реєстрація.
        status, _ = call(
            "POST",
            "/api/register",
            {
                "username": user,
                "full_name": "Тест Тестовий",
                "email": email,
                "password": password
            }
        )

        if status != 201:
            raise RuntimeError(
                f"Не вдалося створити тестового користувача: HTTP {status}"
            )

        # Реєстрація може автоматично створити сесію.
        # Очищаємо її перед перевірками неавторизованого доступу.
        jar.clear()

        check(
            "T01 Повторна реєстрація",
            "POST",
            "/api/register",
            409,
            {
                "username": user,
                "full_name": "Тест Тестовий",
                "email": email,
                "password": password
            }
        )

        # T02. Коротке ім'я користувача.
        check(
            "T02 Коротке ім'я користувача",
            "POST",
            "/api/register",
            400,
            {
                "username": "ab",
                "full_name": "Тест",
                "email": "short" + email,
                "password": password
            }
        )

        # T03. Неправильний пароль.
        check(
            "T03 Неправильний пароль",
            "POST",
            "/api/login",
            401,
            {"email": email, "password": "wrongpass1"}
        )

        # T04. Профіль без входу.
        jar.clear()
        check(
            "T04 Профіль без входу",
            "GET",
            "/api/me",
            401
        )

        # T05. Успішний вхід.
        check(
            "T05 Вхід",
            "POST",
            "/api/login",
            200,
            {"email": email, "password": password}
        )

        # T05a. Профіль після входу.
        check(
            "T05a Профіль після входу",
            "GET",
            "/api/me",
            200,
            extra=lambda t: (
                isinstance(as_json(t), dict)
                and as_json(t).get("authenticated") is True
            )
        )

        # T06–T13. Перевірки фільмів і переглядів.
        check("T06 Популярні фільми", "GET",
              "/api/popular-movies", 200)

        check("T07 Картка фільму", "GET",
              "/api/movies/1882", 200)

        check("T08 Неіснуючий фільм", "GET",
              "/api/movies/999999", 404)

        check("T09 Схожі фільми", "GET",
              "/api/movies/1882/similar", 200)

        check("T10 Фільм тижня", "GET",
              "/api/weekly-movie", 200)

        check("T11 Пошук фільмів", "GET",
              "/api/movies/search?q=god", 200)

        check("T12 Запис перегляду", "POST",
              "/api/movies/1882/view", 200)

        check("T13 Історія переглядів", "GET",
              "/api/recent-movies", 200)

        # T14. Створення папки.
        check(
            "T14 Створення папки",
            "POST",
            "/api/collections",
            201,
            {"name": "Тестова папка"}
        )

        # T15. Отримання папок.
        status, response = check(
            "T15 Список папок",
            "GET",
            "/api/collections",
            200
        )

        folders = get_collections(response)

        folder = next(
            (
                item for item in folders
                if item.get("name") == "Тестова папка"
            ),
            None
        )

        if status != 200 or folder is None:
            raise RuntimeError(
                "Не вдалося знайти створену тестову папку"
            )

        folder_id = folder["folder_id"]

        # T16–T20. Операції з папкою.
        check(
            "T16 Додавання фільму",
            "POST",
            f"/api/collections/{folder_id}/movies",
            200,
            {"movie_id": 1882}
        )

        check(
            "T17 Фільми папки",
            "GET",
            f"/api/collections/{folder_id}/movies",
            200
        )

        check(
            "T18 Перейменування папки",
            "PATCH",
            f"/api/collections/{folder_id}",
            200,
            {"name": "Тестова папка 2"}
        )

        check(
            "T19 Видалення фільму з папки",
            "DELETE",
            f"/api/collections/{folder_id}/movies/1882",
            200
        )

        check(
            "T20 Видалення папки",
            "DELETE",
            f"/api/collections/{folder_id}",
            200
        )

        # T21. Картки настроїв.
        check(
            "T21 Картки настроїв",
            "GET",
            "/api/moods",
            200
        )

        # T21a. Теми настрою.
        check(
            "T21a Теми настрою",
            "GET",
            "/api/moods/1/themes",
            200
        )

        # T21b. Підбірка за темою.
        check(
            "T21b Підбірка за темою",
            "POST",
            "/api/mood-search",
            200,
            {"theme_ids": [1]}
        )

        # T21c. Порожній список тем.
        check(
            "T21c Підбірка без тем",
            "POST",
            "/api/mood-search",
            400,
            {"theme_ids": []}
        )

        # T22. Вихід.
        check(
            "T22 Вихід",
            "POST",
            "/api/logout",
            200
        )

        # T23. Профіль після виходу.
        check(
            "T23 Профіль після виходу",
            "GET",
            "/api/me",
            401
        )

        # T24. Створення папки без входу.
        check(
            "T24 Створення папки без входу",
            "POST",
            "/api/collections",
            401,
            {"name": "Недозволена папка"}
        )

    except Exception as exc:
        rows.append((
            "Помилка виконання тестів",
            "—",
            "Успішне виконання",
            str(exc),
            "НЕ пройдено"
        ))

    finally:
        try:
            cleanup(user)
            rows.append((
                "Прибирання тестового користувача",
                "SQL",
                "видалено",
                "видалено",
                "пройдено"
            ))
        except Exception as exc:
            rows.append((
                "Прибирання тестового користувача",
                "SQL",
                "видалено",
                f"помилка: {exc}",
                "НЕ пройдено"
            ))

    headers = (
        "Перевірка",
        "Запит",
        "Очікуваний код",
        "Фактичний код",
        "Результат"
    )

    widths = [
        max(len(str(row[i])) for row in rows + [headers])
        for i in range(len(headers))
    ]

    print(" | ".join(
        header.ljust(widths[i])
        for i, header in enumerate(headers)
    ))

    for row in rows:
        print(" | ".join(
            str(value).ljust(widths[i])
            for i, value in enumerate(row)
        ))

    passed = sum(
        1 for row in rows
        if row[4] == "пройдено"
    )

    print(f"\nПІДСУМОК: {passed} з {len(rows)} пройдено")

    return 0 if passed == len(rows) else 1


if __name__ == "__main__":
    sys.exit(main())
