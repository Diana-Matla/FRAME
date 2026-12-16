
async function loadWeeklyMovie() {
    try {
        const response = await fetch("http://127.0.0.1:5000/api/weekly-movie");

        if (!response.ok) {
            throw new Error("Не вдалося завантажити фільм тижня");
        }

        const movie = await response.json();

        // Постер
        document.getElementById("weekly-poster").src =
            movie.poster_url || "images/film-week.jpg";

        document.getElementById("weekly-poster").alt =
            "Постер фільму " + movie.title;

        // Назва
        document.getElementById("weekly-title").textContent =
            movie.title;

        // Рейтинг
        document.getElementById("weekly-rating").textContent =
            "★ " + Number(movie.vote_average).toFixed(1);

        // Жанри
        const genresContainer = document.getElementById("weekly-genres");
        genresContainer.innerHTML = "";

        movie.genres.forEach(function (genre) {
            const genreElement = document.createElement("span");
            genreElement.textContent = genre;

            genresContainer.appendChild(genreElement);
        });

        // Рік і тривалість
        const year = movie.release_date
            ? movie.release_date.slice(0, 4)
            : "";

        const runtime = movie.runtime
            ? Math.floor(movie.runtime / 60) + " год " +
              movie.runtime % 60 + " хв"
            : "";

        document.getElementById("weekly-details").textContent =
            [year, runtime].filter(Boolean).join(" · ");

        // Опис
        document.getElementById("weekly-overview").textContent =
            movie.overview || "Опис фільму поки відсутній.";

    } catch (error) {
        console.error("Помилка завантаження фільму тижня:", error);
    }
}
