
const API_URL = "http://127.0.0.1:5000";


// Завантаження всіх добірок
async function loadCollections() {
    const container = document.getElementById("dynamicCollections");

    try {
        // Отримуємо категорії та випадкові добірки
        const response = await fetch(`${API_URL}/api/collection-categories`);

        if (!response.ok) {
            throw new Error("Не вдалося отримати категорії");
        }

        const categories = await response.json();

        container.innerHTML = "";

        // Перебираємо всі категорії
        for (const category of categories) {

            // Якщо в категорії немає добірки — пропускаємо її
            if (!category.collection) {
                continue;
            }

            const collectionId = category.collection.collection_id;

            // Отримуємо фільми конкретної добірки
            const collectionResponse = await fetch(
                `${API_URL}/api/collections/${collectionId}`
            );

            if (!collectionResponse.ok) {
                continue;
            }

            const collection = await collectionResponse.json();

            // Створюємо секцію добірки
            const section = createCollectionSection(category, collection);

            container.appendChild(section);
        }

    } catch (error) {
        console.error("Помилка завантаження добірок:", error);

        container.innerHTML = `
            <p class="collections-error">
                Не вдалося завантажити добірки. Спробуйте оновити сторінку.
            </p>
        `;
    }
}


// Створення секції добірки
function createCollectionSection(category, collection) {

    // Основний контейнер секції
    const section = document.createElement("section");
    section.className = "section collection-section";

    // Заголовок секції
    const header = document.createElement("div");
    header.className = "section-head";

    const left = document.createElement("div");
    left.className = "left";

    const titleBlock = document.createElement("div");

    const categoryName = document.createElement("span");
    categoryName.className = "eyebrow";
    categoryName.textContent = category.name;

    // Назва добірки
    const collectionName = document.createElement("h3");
    collectionName.textContent = collection.name;
    collectionName.className = "collection-title-link";

    // Перехід на сторінку добірки
    collectionName.addEventListener("click", function () {
        window.location.href = `collection.html?id=${collection.collection_id}`;
    });

    const description = document.createElement("p");
    description.className = "collection-description";
    description.textContent = collection.description || "";

    titleBlock.appendChild(categoryName);
    titleBlock.appendChild(collectionName);
    titleBlock.appendChild(description);

    left.appendChild(titleBlock);

    // Кнопка перегляду всієї добірки
    const viewButton = document.createElement("a");
    viewButton.className = "collection-view-link";
    viewButton.textContent = "Дивитись усі фільми";
    viewButton.href = `collection.html?id=${collection.collection_id}`;

    header.appendChild(left);
    header.appendChild(viewButton);

    // Контейнер каруселі
    const rowWrap = document.createElement("div");
    rowWrap.className = "row-wrap";

    const row = document.createElement("div");
    row.className = "row";

    // Додаємо картки фільмів
    for (const movie of collection.movies) {
        const movieCard = createMovieCard(movie);
        row.appendChild(movieCard);
    }

    // Кнопки прокручування
    const prevButton = document.createElement("button");
    prevButton.className = "row-prev";
    prevButton.textContent = "‹";
    prevButton.setAttribute("aria-label", "Попередні фільми");

    const nextButton = document.createElement("button");
    nextButton.className = "row-next";
    nextButton.textContent = "›";
    nextButton.setAttribute("aria-label", "Наступні фільми");

    prevButton.addEventListener("click", function () {
        row.scrollBy({
            left: -row.clientWidth * 0.8,
            behavior: "smooth"
        });
    });

    nextButton.addEventListener("click", function () {
        row.scrollBy({
            left: row.clientWidth * 0.8,
            behavior: "smooth"
        });
    });

    rowWrap.appendChild(prevButton);
    rowWrap.appendChild(row);
    rowWrap.appendChild(nextButton);

    section.appendChild(header);
    section.appendChild(rowWrap);

    return section;
}


// Створення картки фільму
function createMovieCard(movie) {

    // Основний контейнер картки
    const card = document.createElement("article");
    card.className = "movie collection-movie";

    // Контейнер постера
    const poster = document.createElement("div");
    poster.className = "poster";

    // Зображення постера
    if (movie.poster_url) {
        const image = document.createElement("img");

        image.src = movie.poster_url;
        image.alt = `Постер фільму ${movie.title}`;
        image.loading = "lazy";

        // Якщо постер не завантажився
        image.addEventListener("error", function () {
            image.remove();

            poster.classList.add("no-poster");

            const fallbackTitle = document.createElement("h4");
            fallbackTitle.textContent = movie.title;

            poster.prepend(fallbackTitle);
        });

        poster.appendChild(image);

    } else {
        poster.classList.add("no-poster");

        const fallbackTitle = document.createElement("h4");
        fallbackTitle.textContent = movie.title;

        poster.appendChild(fallbackTitle);
    }

    // Рейтинг фільму
    if (movie.vote_average !== null && movie.vote_average !== undefined) {
        const rating = document.createElement("span");
        rating.className = "rating";
        rating.textContent = Number(movie.vote_average).toFixed(1);

        poster.appendChild(rating);
    }

    // Інформація про фільм
    const info = document.createElement("div");
    info.className = "info";

    const title = document.createElement("h5");
    title.textContent = movie.title;

    const year = document.createElement("p");

    year.textContent = movie.release_date
        ? movie.release_date.substring(0, 4)
        : "Рік невідомий";

    info.appendChild(title);
    info.appendChild(year);

    // Кнопка додавання до колекції
    const addButton = createAddToCollectionButton(movie.movie_id);

    poster.appendChild(addButton);

    // Збираємо картку
    card.appendChild(poster);
    card.appendChild(info);

    // Перехід на сторінку фільму
    card.addEventListener("click", function () {
        window.location.href = `movie.html?id=${movie.movie_id}`;
    });

    return card;
}

// Завантаження нещодавно переглянутих особистих колекцій
async function loadRecentCollections() {

    const container = document.getElementById("recentCollections");

    if (!container) {
        return;
    }

    try {

        const response = await fetch(
            `${API_URL}/api/recent-collections`,
            {
                credentials: "include"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "Не вдалося завантажити колекції."
            );
        }

        container.innerHTML = "";

        if (data.collections.length === 0) {

            container.innerHTML = `
                <div class="collections-empty">
                    Ти ще не переглядала особисті колекції.
                </div>
            `;

            return;
        }

        data.collections.forEach(function (collection) {

            const card = document.createElement("article");
            card.className = "coll recent-collection-card";

            // Обкладинка з постерами
            const cover = document.createElement("div");
            cover.className = "coll-cover";

            if (collection.posters && collection.posters.length > 0) {

                collection.posters.slice(0, 4).forEach(function (posterUrl) {

                    const image = document.createElement("img");

                    image.src = posterUrl;
                    image.alt = "";
                    image.loading = "lazy";

                    cover.appendChild(image);

                });

            } else {

                cover.classList.add("no-posters");
                cover.textContent = "FRAME";

            }

            // Інформація про колекцію
            const info = document.createElement("div");
            info.className = "coll-info";

            const title = document.createElement("h3");
            title.textContent = collection.is_default
                ? `♡ ${collection.name}`
                : collection.name;

            const count = document.createElement("p");
            const movieCount = collection.movie_count;

            let countText;

            if (movieCount % 100 >= 11 && movieCount % 100 <= 14) {
                countText = "фільмів";
            } else if (movieCount % 10 === 1) {
                countText = "фільм";
            } else if (movieCount % 10 >= 2 && movieCount % 10 <= 4) {
                countText = "фільми";
            } else {
                countText = "фільмів";
            }

            count.textContent = `${movieCount} ${countText}`;
            info.appendChild(title);
            info.appendChild(count);

            card.appendChild(cover);
            card.appendChild(info);

            // Перехід до колекції
            card.addEventListener("click", function () {

                window.location.href =
                    `collection.html?folder_id=${collection.folder_id}`;

            });

            container.appendChild(card);

        });

    } catch (error) {

        console.error("Помилка завантаження нещодавніх колекцій:", error);

        container.innerHTML = `
            <div class="collections-empty">
                Не вдалося завантажити колекції.
            </div>
        `;

    }
}

async function loadRecentMovies() {

    const container = document.getElementById("recentMovies");

    if (!container) {
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/api/recent-movies`,
            {
                credentials: "include"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            container.innerHTML = `
                <div class="quick-loading">
                    Увійдіть в акаунт, щоб переглядати історію фільмів.
                </div>
            `;
            return;
        }

        if (data.movies.length === 0) {
            container.innerHTML = `
                <div class="quick-loading">
                    Тут з'являться фільми, які ви переглядали.
                </div>
            `;
            return;
        }

        container.innerHTML = "";

        data.movies.forEach(movie => {

            const link = document.createElement("a");
            link.href = `movie.html?id=${movie.movie_id}`;
            link.className = "quick-item";

            // Фоновий постер
            const img = document.createElement("img");
            img.className = "quick-background";
            img.src = movie.poster_url || "images/no-poster.jpg";
            img.alt = "";
            img.loading = "lazy";

            // Затемнення поверх постера
            const overlay = document.createElement("div");
            overlay.className = "quick-overlay";

            // Назва фільму
            const title = document.createElement("b");
            title.textContent = movie.title;

            // Кнопка відтворення
            const play = document.createElement("span");
            play.className = "play";
            play.textContent = "▶";

            link.appendChild(img);
            link.appendChild(overlay);
            link.appendChild(title);
            link.appendChild(play);

            container.appendChild(link);
        });

    } catch (error) {
        console.error("Помилка завантаження історії:", error);

        container.innerHTML = `
            <div class="quick-loading">
                Не вдалося завантажити історію перегляду.
            </div>
        `;
    }
}


// Завантаження добірки тижня
async function loadWeeklyCollection() {

    try {
        const response = await fetch(`${API_URL}/api/weekly-collection`);

        if (!response.ok) {
            throw new Error("Не вдалося завантажити добірку тижня");
        }

        const collection = await response.json();

        // Назва добірки
        document.getElementById("weeklyCollectionName").textContent =
            collection.name;

        // Опис добірки
        document.getElementById("weeklyCollectionDescription").textContent =
            collection.description;

        // Кількість фільмів
        document.getElementById("weeklyMovieCount").textContent =
            collection.movies.length;

        // Контейнер для чотирьох постерів
        const moviesContainer = document.querySelector(".weeklyCollectionMovies");

        moviesContainer.innerHTML = "";

        // Беремо перші чотири фільми
        const movies = collection.movies.slice(0, 4);

        for (const movie of movies) {
            const poster = document.createElement("div");
            poster.className = "weekly-poster";

            if (movie.poster_url) {
                const image = document.createElement("img");

                image.src = movie.poster_url;
                image.alt = movie.title;
                image.loading = "lazy";

                poster.appendChild(image);

            } else {
                poster.classList.add("no-poster");

                const title = document.createElement("span");
                title.textContent = movie.title;

                poster.appendChild(title);
            }

            poster.addEventListener("click", function () {
                window.location.href = `movie.html?id=${movie.movie_id}`;
            });

            moviesContainer.appendChild(poster);
        }

        // Посилання на сторінку добірки
        document.getElementById("weeklyCollectionLink").href =
            `collection.html?id=${collection.collection_id}`;

    } catch (error) {
        console.error("Помилка завантаження добірки тижня:", error);
    }
}

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        loadRecentMovies();
    }
});

// Запуск після завантаження сторінки
document.addEventListener("DOMContentLoaded", function () {
    loadCollections();
    loadWeeklyCollection();
    loadRecentCollections();
    loadRecentMovies();
});
