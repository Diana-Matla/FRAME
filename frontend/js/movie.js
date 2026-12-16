const API_URL = "http://127.0.0.1:5000";

const urlParams = new URLSearchParams(window.location.search);
const movieId = urlParams.get("id") || 1;

async function loadMovie() {
    try {
        const response = await fetch(
            `http://127.0.0.1:5000/api/movies/${movieId}`
        );

        if (!response.ok) {
            throw new Error("Не вдалося отримати дані фільму");
        }

        const movie = await response.json();

        // Зберігаємо перегляд фільму
        const viewResponse = await fetch(
            `${API_URL}/api/movies/${movieId}/view`,
            {
                method: "POST",
                credentials: "include"
            }
        );

        if (!viewResponse.ok && viewResponse.status !== 401) {
            console.error("Не вдалося зберегти перегляд фільму.");
        }

        // Кнопка додавання основного фільму до колекції
        const addButton = document.getElementById("add-to-collection");

        if (addButton) {
            addButton.addEventListener("click", function () {
                window.openAddCollectionModal(movie.movie_id);
            });
        }

        // Основна інформація
        document.getElementById("movie-poster").src = movie.poster_url;
        document.getElementById("movie-title").textContent = movie.title;

        const year = movie.release_date.substring(0, 4);
        document.getElementById("movie-year").textContent = `ФІЛЬМ · ${year}`;

        document.getElementById("movie-rating").textContent =
            `★ ${Number(movie.vote_average).toFixed(1)} / 10`;

        const hours = Math.floor(movie.runtime / 60);
        const minutes = movie.runtime % 60;

        document.getElementById("movie-runtime").textContent =
            `${hours} год ${minutes} хв`;

        document.getElementById("movie-overview").textContent =
            movie.overview;

        document.getElementById("movie-director").textContent =
            movie.director || "Невідомо";

        // Місце в рейтингу FRAME
        document.getElementById("movie-ranking").textContent =
            `#${movie.ranking_position} із ${movie.total_ranked_movies}`;

        // Дата прем'єри
        const releaseDate = new Date(movie.release_date + "T00:00:00");

        document.getElementById("movie-release").textContent =
            releaseDate.toLocaleDateString("uk-UA", {
                day: "numeric",
                month: "long",
                year: "numeric"
            });

        const genresContainer = document.getElementById("movie-genres");

        const genreTranslations = {
            "Action": "Бойовик",
            "Adventure": "Пригоди",
            "Animation": "Анімація",
            "Comedy": "Комедія",
            "Crime": "Кримінал",
            "Documentary": "Документальний",
            "Drama": "Драма",
            "Family": "Сімейний",
            "Fantasy": "Фентезі",
            "History": "Історичний",
            "Horror": "Жахи",
            "Music": "Музика",
            "Mystery": "Детектив",
            "Romance": "Мелодрама",
            "Science Fiction": "Наукова фантастика",
            "TV Movie": "Телефільм",
            "Thriller": "Трилер",
            "War": "Військовий",
            "Western": "Вестерн"
        };

        genresContainer.innerHTML = "";

        movie.genres.forEach(genre => {
            const genreElement = document.createElement("span");

            genreElement.textContent =
                genreTranslations[genre] || genre;

            genresContainer.appendChild(genreElement);
        });

        const castContainer = document.getElementById("movie-cast");

        castContainer.innerHTML = "";

        movie.cast.forEach(actor => {
            const actorCard = document.createElement("div");
            actorCard.classList.add("cast-card");

            const actorPhoto = document.createElement("img");
            actorPhoto.classList.add("cast-avatar");
            actorPhoto.src = actor.photo_url || "";
            actorPhoto.alt = actor.full_name;

            const actorName = document.createElement("h3");
            actorName.textContent = actor.full_name;

            const actorRole = document.createElement("p");
            actorRole.textContent = "Актор";

            actorCard.appendChild(actorPhoto);
            actorCard.appendChild(actorName);
            actorCard.appendChild(actorRole);

            castContainer.appendChild(actorCard);
        });

        // Форматування грошових сум
        function formatMoney(amount) {
            if (amount >= 1000000000) {
                return `$${(amount / 1000000000).toFixed(2)} млрд`;
            }

            if (amount >= 1000000) {
                return `$${(amount / 1000000).toFixed(0)} млн`;
            }

            return `$${amount.toLocaleString("en-US")}`;
        }

        // Аналітика
        document.getElementById("analytics-rating").textContent =
            Number(movie.vote_average).toFixed(1);

        document.getElementById("analytics-budget").textContent =
            formatMoney(movie.budget);

        document.getElementById("analytics-revenue").textContent =
            formatMoney(movie.revenue);

        const profitability = movie.budget > 0
            ? movie.revenue / movie.budget
            : 0;

        document.getElementById("analytics-profit").textContent =
            `×${profitability.toFixed(1)}`;

        // Значення для графіка
        document.getElementById("chart-budget-value").textContent =
            formatMoney(movie.budget);

        document.getElementById("chart-revenue-value").textContent =
            formatMoney(movie.revenue);

        const maxValue = Math.max(movie.budget, movie.revenue, 1);

        document.getElementById("chart-budget").style.width =
            `${movie.budget / maxValue * 100}%`;

        document.getElementById("chart-revenue").style.width =
            `${movie.revenue / maxValue * 100}%`;

    } catch (error) {
        console.error("Помилка завантаження фільму:", error);
    }
}

async function loadSimilarMovies(movieId) {
    const response = await fetch(
        `http://127.0.0.1:5000/api/movies/${movieId}/similar`
    );

    const similarMovies = await response.json();

    const container = document.getElementById("similar-movies");

    container.innerHTML = "";

    similarMovies.forEach(movie => {
        const card = document.createElement("div");
        card.classList.add("similar-card");

        const year = movie.release_date
            ? new Date(movie.release_date + "T00:00:00").getFullYear()
            : "Невідомо";

        card.innerHTML = `
            <img src="${movie.poster_url || ''}" alt="Постер ${movie.title}">
            <h3>${movie.title}</h3>
            <div class="similar-meta">
                <span>${year}</span>
                <span>★ ${Number(movie.vote_average).toFixed(1)}</span>
            </div>
        `;

        // Кнопка додавання до колекції
        const addButton = createAddToCollectionButton(movie.movie_id);
        card.appendChild(addButton);

        card.addEventListener("click", () => {
            window.location.href = `movie.html?id=${movie.movie_id}`;
        });

        container.appendChild(card);
    });
}

loadMovie();
loadSimilarMovies(movieId);