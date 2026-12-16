
const API_URL = "http://127.0.0.1:5000";


// Визначення типу колекції та завантаження сторінки
async function loadCollection() {

    const urlParams = new URLSearchParams(window.location.search);

    const collectionId = urlParams.get("id");
    const folderId = urlParams.get("folder_id");

    if (folderId) {
        await loadPersonalCollection(folderId);
    } else if (collectionId) {
        await loadPublicCollection(collectionId);
    } else {
        showCollectionError("Не вказано ID колекції.");
    }
}


// Завантаження публічної добірки FRAME
async function loadPublicCollection(collectionId) {

    try {

        const response = await fetch(
            `${API_URL}/api/collections/${collectionId}`
        );

        if (!response.ok) {
            throw new Error("Не вдалося завантажити добірку.");
        }

        const collection = await response.json();

        document.getElementById("collectionName").textContent =
            collection.name;

        document.getElementById("collectionDescription").textContent =
            collection.description || "";

        document.getElementById("collectionMovieCount").textContent =
            collection.movies.length;

        document.querySelector(".back-link").href = "movies.html";

        renderMovies(collection.movies);

    } catch (error) {

        console.error("Помилка завантаження добірки:", error);
        showCollectionError(error.message);

    }
}
function getMovieCountText(count) {
    const lastTwoDigits = count % 100;
    const lastDigit = count % 10;

    if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
        return "фільмів";
    }

    if (lastDigit === 1) {
        return "фільм";
    }

    if (lastDigit >= 2 && lastDigit <= 4) {
        return "фільми";
    }

    return "фільмів";
}

// Завантаження особистої колекції користувача
async function loadPersonalCollection(folderId) {

    try {

        // Отримуємо особисті колекції користувача
        const collectionsResponse = await fetch(
            `${API_URL}/api/collections`,
            {
                credentials: "include"
            }
        );

        const collectionsData = await collectionsResponse.json();

        if (!collectionsResponse.ok || !collectionsData.success) {
            throw new Error(
                collectionsData.message || "Не вдалося завантажити колекції."
            );
        }

        // Знаходимо потрібну колекцію
        const collection = collectionsData.collections.find(function (item) {
            return String(item.folder_id) === String(folderId);
        });

        if (!collection) {
            throw new Error("Колекцію не знайдено.");
        }

        // Завантажуємо фільми цієї колекції
        const moviesResponse = await fetch(
            `${API_URL}/api/collections/${folderId}/movies`,
            {
                credentials: "include"
            }
        );

        const moviesData = await moviesResponse.json();

        if (!moviesResponse.ok || !moviesData.success) {
            throw new Error(
                moviesData.message || "Не вдалося завантажити фільми."
            );
        }

        // Зберігаємо перегляд особистої колекції
        const viewResponse = await fetch(
            `${API_URL}/api/collections/${folderId}/view`,
            {
                method: "POST",
                credentials: "include"
            }
        );

        if (!viewResponse.ok) {
            console.error("Не вдалося зберегти перегляд колекції.");
        }

        // Оновлюємо інформацію на сторінці
        document.getElementById("collectionName").textContent =
            collection.name;

        // Налаштовуємо керування особистою колекцією
        setupCollectionActions(folderId, collection.is_default);

        document.getElementById("collectionDescription").textContent =
            "Твоя особиста колекція фільмів у FRAME.";

        const movieCount = moviesData.movies.length;

        document.getElementById("collectionMovieCount").textContent =
            movieCount;

        document.querySelector(".collection-stats span").lastChild.textContent =
            " " + getMovieCountText(movieCount);

        document.querySelector(".back-link").href = "collections.html";
        document.querySelector(".back-link").textContent =
            "← Назад до моїх колекцій";

        document.querySelector(".collection-section-heading h2").textContent =
            "Фільми моєї колекції";

        // Відображаємо фільми з можливістю видалення
        renderMovies(moviesData.movies, true, folderId);

    } catch (error) {

        console.error("Помилка завантаження особистої колекції:", error);
        showCollectionError(error.message);

    }
}


// Відображення карток фільмів
function renderMovies(movies, isPersonal = false, folderId = null) {

    const moviesContainer = document.getElementById("collectionMovies");

    moviesContainer.innerHTML = "";

    if (!movies || movies.length === 0) {

        moviesContainer.textContent =
            "У цій колекції поки немає фільмів.";

        return;
    }

    for (const movie of movies) {

        const movieCard = createMovieCard(
            movie,
            isPersonal,
            folderId
        );

        moviesContainer.appendChild(movieCard);

    }
}



// Створення картки фільму
function createMovieCard(movie, isPersonal = false, folderId = null) {

    const card = document.createElement("article");
    card.className = "collection-movie-card";

    // Постер
    const poster = document.createElement("div");
    poster.className = "movie-poster";

    if (movie.poster_url) {

        const image = document.createElement("img");

        image.src = movie.poster_url;
        image.alt = movie.title;
        image.loading = "lazy";

        poster.appendChild(image);

    } else {

        poster.classList.add("no-poster");
        poster.textContent = movie.title;

    }

    // Рейтинг
    if (movie.vote_average !== null && movie.vote_average !== undefined) {

        const rating = document.createElement("span");

        rating.className = "movie-rating";
        rating.textContent = Number(movie.vote_average).toFixed(1);

        poster.appendChild(rating);

    }

    // Кнопка додавання до колекції
    const addButton = createAddToCollectionButton(movie.movie_id);

    poster.appendChild(addButton);

    // Інформація про фільм
    const info = document.createElement("div");
    info.className = "movie-info";

    const title = document.createElement("h3");
    title.textContent = movie.title;

    const year = document.createElement("p");

    year.textContent = movie.release_date
        ? movie.release_date.substring(0, 4)
        : "Рік невідомий";

    info.appendChild(title);
    info.appendChild(year);

    card.appendChild(poster);
    card.appendChild(info);

    // Видалення фільму з особистої колекції
    if (isPersonal) {

        const removeButton = document.createElement("button");

        removeButton.type = "button";
        removeButton.className = "remove-collection-movie";
        removeButton.textContent = "Видалити";

        removeButton.addEventListener("click", async function (event) {

            event.stopPropagation();

            await removeMovieFromCollection(
                folderId,
                movie.movie_id
            );

        });

        card.appendChild(removeButton);

    }

    // Перехід до сторінки фільму
    card.addEventListener("click", function () {

        window.location.href = `movie.html?id=${movie.movie_id}`;

    });

    return card;
}


// Видалення фільму з особистої колекції
async function removeMovieFromCollection(folderId, movieId) {

    const confirmed = confirm(
        "Видалити цей фільм із колекції?"
    );

    if (!confirmed) {
        return;
    }

    try {

        const response = await fetch(
            `${API_URL}/api/collections/${folderId}/movies/${movieId}`,
            {
                method: "DELETE",
                credentials: "include"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "Не вдалося видалити фільм."
            );
        }

        // Оновлюємо сторінку колекції
        await loadPersonalCollection(folderId);

    } catch (error) {

        console.error("Помилка видалення фільму:", error);
        alert(error.message);

    }
}


// Відображення помилки
function showCollectionError(message) {

    document.getElementById("collectionName").textContent =
        "Не вдалося завантажити колекцію";

    document.getElementById("collectionDescription").textContent =
        message;

    document.getElementById("collectionMovieCount").textContent = "—";

    document.getElementById("collectionMovies").innerHTML = "";

}

function setupCollectionActions(folderId, isDefault) {

    const actions = document.getElementById("collectionActions");
    const toggle = document.getElementById("collectionActionsToggle");
    const menu = document.getElementById("collectionActionsMenu");

    const renameButton = document.getElementById("renameCollectionButton");
    const deleteButton = document.getElementById("deleteCollectionButton");

    if (isDefault) {
        actions.hidden = true;
        return;
    }

    // Показуємо меню тільки для особистої колекції
    actions.hidden = false;

    // Відкриття та закриття меню
    toggle.onclick = function (event) {

        event.stopPropagation();

        menu.hidden = !menu.hidden;

        toggle.setAttribute(
            "aria-expanded",
            String(!menu.hidden)
        );

    };

    // Закриття меню при натисканні поза ним
    document.onclick = function (event) {

        if (!actions.contains(event.target)) {
            menu.hidden = true;
            toggle.setAttribute("aria-expanded", "false");
        }

    };

    // Перейменування
    renameButton.onclick = function () {

        menu.hidden = true;
        renameCollection(folderId);

    };

    // Видалення
    deleteButton.onclick = function () {

        menu.hidden = true;
        deleteCollection(folderId);

    };

}



async function renameCollection(folderId) {

    const currentName = document.getElementById("collectionName").textContent;

    const newName = prompt(
        "Введіть нову назву колекції:",
        currentName
    );

    // Користувач скасував перейменування
    if (newName === null) {
        return;
    }

    const name = newName.trim();

    if (!name) {
        alert("Назва колекції не може бути порожньою.");
        return;
    }

    if (name.length > 100) {
        alert("Назва колекції не може перевищувати 100 символів.");
        return;
    }

    if (name === currentName) {
        return;
    }

    try {

        const response = await fetch(
            `${API_URL}/api/collections/${folderId}`,
            {
                method: "PATCH",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name
                })
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "Не вдалося перейменувати колекцію."
            );
        }

        // Оновлюємо назву без перезавантаження сторінки
        document.getElementById("collectionName").textContent =
            data.collection.name;

        alert("Назву колекції успішно змінено.");

    } catch (error) {

        console.error("Помилка перейменування колекції:", error);
        alert(error.message);

    }
}


async function deleteCollection(folderId) {

    const collectionName = document.getElementById("collectionName").textContent;

    const confirmed = confirm(
        `Ви впевнені, що хочете видалити колекцію «${collectionName}»?\n\nУсі фільми будуть видалені з цієї колекції. Цю дію неможливо скасувати.`
    );

    if (!confirmed) {
        return;
    }

    try {

        const response = await fetch(
            `${API_URL}/api/collections/${folderId}`,
            {
                method: "DELETE",
                credentials: "include"
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.message || "Не вдалося видалити колекцію."
            );
        }

        // Повертаємо користувача до списку його колекцій
        window.location.href = "collections.html";

    } catch (error) {

        console.error("Помилка видалення колекції:", error);
        alert(error.message);

    }
}



// Запуск після завантаження сторінки
document.addEventListener("DOMContentLoaded", function () {

    loadCollection();

});
