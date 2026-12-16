
const popularTrack = document.querySelector(".popular-track");

async function loadPopularMovies() {
    try {
        const response = await fetch("http://127.0.0.1:5000/api/popular-movies");

        if (!response.ok) {
            throw new Error("Не вдалося завантажити популярні фільми");
        }

        const movies = await response.json();

        popularTrack.innerHTML = movies.map((movie, index) => `
            <article class="popular-card">
                <img
                    class="popular-poster"
                    src="${movie.poster_url || 'images/no-poster.jpg'}"
                    alt="${movie.title}"
                >

                <span class="popular-number">
                    ${String(index + 1).padStart(2, "0")}
                </span>

                <div class="popular-info">
                    <h3>${movie.title}</h3>
                    <p>
                        ${movie.release_date ? movie.release_date.slice(0, 4) : "Рік невідомий"}
                        · ★ ${movie.vote_average ?? "—"}
                    </p>
                </div>
            </article>
        `).join("");

    } catch (error) {
        console.error("Помилка:", error);
    }
}


// Кнопки прокручування
const popularPrevBtn = document.querySelector(".popular-section .prev-btn");
const popularNextBtn = document.querySelector(".popular-section .next-btn");


popularPrevBtn.addEventListener("click", () => {
    popularTrack.scrollBy({
        left: -popularTrack.clientWidth * 0.8,
        behavior: "smooth"
    });
});


popularNextBtn.addEventListener("click", () => {
    popularTrack.scrollBy({
        left: popularTrack.clientWidth * 0.8,
        behavior: "smooth"
    });
});
