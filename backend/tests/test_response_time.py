
"""Вимірювання часу відповіді маршрутів API (таблиця 6.3 курсової).

Для кожного маршруту виконується один пробний запит,
який не враховується, і N вимірювань.
Виводяться медіана, мінімум і максимум у мілісекундах.

Запуск (сервер запущено):
python tests/test_response_time.py [N]
За замовчуванням N=11.
"""

import os
import statistics
import sys
import time
import urllib.error
import urllib.request

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:5000")

ROUTES = [
    "/api/popular-movies",
    "/api/movies/1882",
    "/api/movies/1882/similar",
    "/api/weekly-movie",
    "/api/movies/search?q=god",
    "/api/people/search?q=nolan",
    "/api/home-collections",
]


def make_request(path):
    try:
        with urllib.request.urlopen(BASE + path, timeout=30) as response:
            response.read()
            return response.status
    except urllib.error.HTTPError as error:
        error.read()
        return error.code


def measure(path, n):
    # Пробний запит для прогрівання, результат не враховується.
    make_request(path)

    times = []
    code = None

    for _ in range(n):
        start = time.perf_counter()
        code = make_request(path)
        times.append((time.perf_counter() - start) * 1000)

    return code, times


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 11

    if n < 1:
        raise ValueError("Кількість вимірювань повинна бути більшою за 0")

    print("Маршрут | Код | Медіана | Мінімум | Максимум")

    for path in ROUTES:
        code, times = measure(path, n)

        print(
            f"{path} | {code} | "
            f"{statistics.median(times):.0f} мс | "
            f"{min(times):.0f} мс | "
            f"{max(times):.0f} мс"
        )


if __name__ == "__main__":
    main()
