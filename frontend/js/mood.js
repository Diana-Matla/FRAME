
const moodOptions = document.getElementById("moodOptions");
const moodThemesSection = document.getElementById("moodThemesSection");
const moodThemesOptions = document.getElementById("moodThemesOptions");

const moodSelectedCount = document.getElementById("moodSelectedCount");
const moodSubmit = document.getElementById("moodSubmit");

const moodResults = document.getElementById("moodResults");
const moodResultsCount = document.getElementById("moodResultsCount");
const moodMoviesGrid = document.getElementById("moodMoviesGrid");
const moodReset = document.getElementById("moodReset");
const API_URL = "http://127.0.0.1:5000";

let selectedThemeIds = [];

// Завантаження карток настроїв
async function loadMoods() {
    try {
        const response = await fetch(`${API_URL}/api/moods`);

        if (!response.ok) {
            throw new Error("Не вдалося завантажити настрої");
        }

        const moods = await response.json();

        moodOptions.innerHTML = "";

        moods.forEach(function (mood, index) {
            const button = document.createElement("button");
            button.type = "button";
            button.classList.add("mood-option");
            button.setAttribute("aria-pressed", "false");

            const icon = document.createElement("span");
            icon.classList.add("mood-icon");

            const icons = ["⚡", "♡", "☀", "◈", "✦"];
            icon.textContent = icons[index] || "✦";

            const text = document.createElement("span");
            text.classList.add("mood-text");
            text.textContent = mood.name;

            button.append(icon, text);

            button.addEventListener("click", function () {
                selectMood(mood.mood_id, button);
            });

            moodOptions.appendChild(button);
        });

    } catch (error) {
        console.error("Помилка завантаження настроїв:", error);
        moodOptions.textContent =
            "Не вдалося завантажити настрої. Спробуй оновити сторінку.";
    }
}

// Вибір настрою та завантаження його тем
async function selectMood(moodId, selectedButton) {
    // Підсвічуємо вибрану картку
    document.querySelectorAll(".mood-option").forEach(function (button) {
        button.classList.remove("selected");
        button.setAttribute("aria-pressed", "false");
    });

    selectedButton.classList.add("selected");
    selectedButton.setAttribute("aria-pressed", "true");

    // Скидаємо попередній вибір тем
    selectedThemeIds = [];
    moodThemesOptions.innerHTML = "";
    moodSelectedCount.textContent = "Обрано тем: 0";
    moodSubmit.disabled = true;

    // Приховуємо попередні результати
    moodResults.hidden = true;

    // Показуємо блок тем
    moodThemesSection.hidden = false;

    try {
        const response = await fetch(
            `${API_URL}/api/moods/${moodId}/themes`
        );

        if (!response.ok) {
            throw new Error("Не вдалося завантажити теми");
        }

        const themes = await response.json();

        themes.forEach(function (theme) {
            const button = document.createElement("button");
            button.type = "button";
            button.classList.add("mood-theme-option");
            button.setAttribute("aria-pressed", "false");

            const text = document.createElement("span");
            text.classList.add("mood-text");
            text.textContent = theme.name;

            const check = document.createElement("span");
            check.classList.add("mood-check");
            check.textContent = "✓";

            button.append(text, check);

            button.addEventListener("click", function () {
                toggleTheme(theme.theme_id, button);
            });

            moodThemesOptions.appendChild(button);
        });

        // Плавно прокручуємо до блоку тем
        moodThemesSection.scrollIntoView({
            behavior: "smooth",
            block: "nearest"
        });

    } catch (error) {
        console.error("Помилка завантаження тем:", error);
        moodThemesOptions.textContent =
            "Не вдалося завантажити теми. Спробуй ще раз.";
    }
}

// Вибір або скасування вибору теми
function toggleTheme(themeId, button) {
    const isSelected = selectedThemeIds.includes(themeId);

    if (isSelected) {
        selectedThemeIds = selectedThemeIds.filter(function (id) {
            return id !== themeId;
        });
    } else {
        selectedThemeIds.push(themeId);
    }

    button.classList.toggle("selected", !isSelected);
    button.setAttribute("aria-pressed", String(!isSelected));

    moodSelectedCount.textContent =
        `Обрано тем: ${selectedThemeIds.length}`;

    moodSubmit.disabled = selectedThemeIds.length === 0;
}

// Пошук фільмів за вибраними темами
async function searchMoviesByMood() {
    if (selectedThemeIds.length === 0) {
        return;
    }

    moodSubmit.disabled = true;
    moodSubmit.textContent = "Шукаємо...";
    moodResults.hidden = true;

    try {
        const response = await fetch(`${API_URL}/api/mood-search`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                theme_ids: selectedThemeIds
            })
        });

        if (!response.ok) {
            throw new Error("Не вдалося виконати пошук");
        }

        const data = await response.json();

        if (!data.success) {
            throw new Error("Помилка пошуку фільмів");
        }

        displayMoodMovies(data.movies);

    } catch (error) {
        console.error("Помилка пошуку фільмів:", error);

        moodResults.hidden = false;
        moodResultsCount.textContent =
            "Не вдалося завантажити фільми. Спробуй ще раз.";

        moodMoviesGrid.innerHTML = "";

    } finally {
        moodSubmit.disabled = selectedThemeIds.length === 0;
        moodSubmit.textContent = "Підібрати фільми";
    }
}

// Відображення знайдених фільмів
function displayMoodMovies(movies) {
    moodMoviesGrid.innerHTML = "";
    moodResults.hidden = false;

    if (!movies || movies.length === 0) {
        moodResultsCount.textContent =
            "За вибраними темами фільмів не знайдено.";
        return;
    }

    moodResultsCount.textContent = `Знайдено фільмів: ${movies.length}`;

    movies.forEach(function (movie) {
        const card = document.createElement("article");
        card.classList.add("mood-movie-card");
        card.dataset.movieId = movie.movie_id;

        const posterContainer = document.createElement("div");
        posterContainer.classList.add("mood-movie-poster");

        const poster = document.createElement("img");
        poster.src = movie.poster_url || "";
        poster.alt = "Постер фільму " + movie.title;
        poster.loading = "lazy";

        posterContainer.appendChild(poster);

        if (typeof createAddToCollectionButton === "function") {
            const addButton = createAddToCollectionButton(movie.movie_id);
            posterContainer.appendChild(addButton);
        }

        const info = document.createElement("div");
        info.classList.add("mood-movie-info");

        const title = document.createElement("h3");
        title.textContent = movie.title;

        const details = document.createElement("p");
        const year = movie.release_date
            ? movie.release_date.slice(0, 4)
            : "Рік невідомий";

        details.textContent =
            `${year} · ★ ${Number(movie.vote_average).toFixed(1)}`;

        const genres = document.createElement("p");
        genres.classList.add("mood-movie-genres");
        genres.textContent = (movie.genres || []).join(" · ");

        const matchedThemes = document.createElement("p");
        matchedThemes.classList.add("mood-movie-themes");
        matchedThemes.textContent =
            "Теми: " + (movie.matched_themes || []).join(", ");

        info.append(title, details, genres, matchedThemes);
        card.append(posterContainer, info);

        card.addEventListener("click", function (event) {
            if (event.target.closest("button")) {
                return;
            }

            openMovie(movie.movie_id);
        });

        moodMoviesGrid.appendChild(card);
    });

    moodResults.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

// Обробник кнопки пошуку
moodSubmit.addEventListener("click", searchMoviesByMood);

// Повне скидання пошуку
function resetMoodSearch() {
    selectedThemeIds = [];

    moodThemesSection.hidden = true;
    moodResults.hidden = true;

    moodThemesOptions.innerHTML = "";
    moodMoviesGrid.innerHTML = "";

    moodSelectedCount.textContent = "Обрано тем: 0";
    moodSubmit.disabled = true;
    moodSubmit.textContent = "Підібрати фільми";

    loadMoods();
}

moodReset.addEventListener("click", resetMoodSearch);

// Початкове завантаження
loadMoods();
