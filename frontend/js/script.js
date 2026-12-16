function openMovie(movieId) {
    if (!movieId) {
        console.error("Не знайдено ID фільму:", movieId);
        return;
    }

    window.location.href = `movie.html?id=${movieId}`;
}


const carousel = document.querySelector(".movie-carousel");
const track = document.querySelector(".movie-track");
const prevButton = document.querySelector(".prev-button");
const nextButton = document.querySelector(".next-button");

let cards = [];
let activeIndex = 0;


// Завантаження фільмів
async function loadMovies() {
    if (!track) {
        return;
    }

    try {
        const response = await fetch(
            "http://127.0.0.1:5000/api/discover-movies"
        );

        if (!response.ok) {
            throw new Error("Не вдалося завантажити фільми");
        }

        const movies = await response.json();

        track.innerHTML = "";

        movies.forEach(function (movie) {
            const card = document.createElement("article");
            card.classList.add("movie-card");

            // Зберігаємо ID фільму в картці
            card.dataset.movieId = movie.movie_id;

            const posterContainer = document.createElement("div");
            posterContainer.classList.add("poster-container");

            const poster = document.createElement("img");
            poster.src = movie.poster_url || "";
            poster.alt = "Постер фільму " + movie.title;

            const genre = movie.genres?.[0] || "";

            if (genre) {
                const genreBadge = document.createElement("span");
                genreBadge.classList.add("genre-badge");
                genreBadge.textContent = genre;

                posterContainer.appendChild(genreBadge);
            }

            posterContainer.appendChild(poster);

            // Кнопка додавання до колекції
            const addButton = createAddToCollectionButton(movie.movie_id);
            posterContainer.appendChild(addButton);

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const rating = document.createElement("p");
            rating.classList.add("movie-rating");
            rating.textContent =
                "★ " + Number(movie.vote_average).toFixed(1);

            card.append(posterContainer, title, rating);

            // Перехід на сторінку фільму
            card.addEventListener("click", function () {
                openMovie(card.dataset.movieId);
            });

            track.append(card);
        });

        cards = Array.from(
            track.querySelectorAll(".movie-card")
        );

        activeIndex = Math.min(2, cards.length - 1);

        updateCarousel();

    } catch (error) {
        console.error("Помилка завантаження фільмів:", error);
    }
}


// Оновлення каруселі
function updateCarousel() {
    if (!carousel || !track || cards.length === 0) {
        return;
    }

    const activeCard = cards[activeIndex];

    if (!activeCard) {
        return;
    }

    // Позначаємо активну картку
    cards.forEach(function (card, index) {
        card.classList.toggle(
            "featured",
            index === activeIndex
        );
    });

    // Визначаємо простір з обох боків
    const sideSpace = Math.max(
        0,
        (carousel.clientWidth - activeCard.offsetWidth) / 2
    );

    track.style.paddingLeft = sideSpace + "px";
    track.style.paddingRight = sideSpace + "px";

    // Визначаємо зміщення для центрування картки
    const cardCenter =
        activeCard.offsetLeft + activeCard.offsetWidth / 2;

    const carouselCenter = carousel.clientWidth / 2;

    const shift = carouselCenter - cardCenter;

    track.style.transform = `translateX(${shift}px)`;

    if (prevButton) {
        prevButton.disabled = activeIndex === 0;
    }

    if (nextButton) {
        nextButton.disabled = activeIndex === cards.length - 1;
    }
}


// Наступний фільм
if (nextButton) {
    nextButton.addEventListener("click", function () {
        if (activeIndex < cards.length - 1) {
            activeIndex++;
            updateCarousel();
        }
    });
}


// Попередній фільм
if (prevButton) {
    prevButton.addEventListener("click", function () {
        if (activeIndex > 0) {
            activeIndex--;
            updateCarousel();
        }
    });
}


async function loadHomeCollections() {
    const container = document.getElementById(
        "dynamicHomeCollections"
    );

    if (!container) {
        return;
    }

    try {
        const response = await fetch(
            "http://127.0.0.1:5000/api/home-collections"
        );

        if (!response.ok) {
            throw new Error("Не вдалося завантажити добірки");
        }

        const collections = await response.json();

        container.innerHTML = "";

        collections.forEach(function (collection) {
            const card = document.createElement("article");
            card.classList.add("collection-card");

            const posters = document.createElement("div");
            posters.classList.add("collection-posters");

            collection.movies.slice(0, 4).forEach(function (movie) {
                const poster = document.createElement("img");

                poster.classList.add("collection-poster");
                poster.src = movie.poster_url || "";
                poster.alt = "Постер фільму " + movie.title;

                posters.appendChild(poster);
            });

            const info = document.createElement("div");
            info.classList.add("collection-info");

            const category = document.createElement("p");
            category.textContent = collection.category_name;

            const title = document.createElement("h3");
            title.textContent = collection.name;

            const description = document.createElement("p");
            description.textContent = collection.description || "";

            const count = document.createElement("p");
            count.classList.add("collection-count");
            count.textContent = `${collection.movie_count} фільмів`;

            info.append(category, title, description, count);
            card.append(posters, info);

            card.addEventListener("click", function () {
                window.location.href =
                    `collection.html?id=${collection.collection_id}`;
            });

            container.appendChild(card);
        });

    } catch (error) {
        console.error("Помилка завантаження добірок:", error);
    }
}


const popularTrack = document.querySelector(".popular-track");


// Завантаження популярних фільмів
async function loadPopularMovies() {
    if (!popularTrack) {
        return;
    }

    try {
        const response = await fetch(
            "http://127.0.0.1:5000/api/popular-movies"
        );

        if (!response.ok) {
            throw new Error("Не вдалося завантажити популярні фільми");
        }

        const movies = await response.json();

        popularTrack.innerHTML = movies.map(function (movie, index) {
            return `
                <article class="popular-card"
                    data-movie-id="${movie.movie_id}">

                    <img
                        class="popular-poster"
                        src="${movie.poster_url || ''}"
                        alt="${movie.title}"
                    >

                    <span class="popular-number">
                        ${String(index + 1).padStart(2, "0")}
                    </span>

                    <div class="popular-info">
                        <h3>${movie.title}</h3>

                        <p>
                            ${movie.release_date
                                ? movie.release_date.slice(0, 4)
                                : "Рік невідомий"}
                            · ★ ${movie.vote_average ?? "—"}
                        </p>
                    </div>
                </article>
            `;
        }).join("");

        const popularCards = popularTrack.querySelectorAll(
            ".popular-card"
        );

        popularCards.forEach(function (card) {

            // Кнопка додавання до колекції
            const addButton = createAddToCollectionButton(
                card.dataset.movieId
            );

            card.appendChild(addButton);

            // Перехід на сторінку фільму
            card.addEventListener("click", function () {
                openMovie(card.dataset.movieId);
            });

        });

    } catch (error) {
        console.error("Помилка завантаження популярних фільмів:", error);
    }
}


// Кнопки прокручування популярних фільмів
const popularPrevBtn = document.querySelector(
    ".popular-section .prev-btn"
);

const popularNextBtn = document.querySelector(
    ".popular-section .next-btn"
);

if (popularPrevBtn && popularTrack) {
    popularPrevBtn.addEventListener("click", function () {
        popularTrack.scrollBy({
            left: -popularTrack.clientWidth * 0.8,
            behavior: "smooth"
        });
    });
}

if (popularNextBtn && popularTrack) {
    popularNextBtn.addEventListener("click", function () {
        popularTrack.scrollBy({
            left: popularTrack.clientWidth * 0.8,
            behavior: "smooth"
        });
    });
}


async function loadWeeklyMovie() {
    try {
        const response = await fetch(
            "http://127.0.0.1:5000/api/weekly-movie"
        );

        if (!response.ok) {
            throw new Error("Не вдалося завантажити фільм тижня");
        }

        const movie = await response.json();

        // Кнопка додавання фільму тижня до колекції
        const weeklyAddButton = document.querySelector(
            ".film-week-actions button:nth-child(2)"
        );

        if (weeklyAddButton) {
            weeklyAddButton.addEventListener("click", function () {
                window.openAddCollectionModal(movie.movie_id);
            });
        }

        const weeklySection = document.querySelector(".film-week");

        if (weeklySection) {
            weeklySection.addEventListener("click", function (event) {
                if (event.target.closest("button, a")) {
                    return;
                }

                openMovie(movie.movie_id);
            });
        }

        // Постер
        const weeklyPoster = document.getElementById("weekly-poster");

        if (weeklyPoster) {
            weeklyPoster.src = movie.poster_url || "";
            weeklyPoster.alt = "Постер фільму " + movie.title;
        }

        // Назва
        const weeklyTitle = document.getElementById("weekly-title");

        if (weeklyTitle) {
            weeklyTitle.textContent = movie.title;
        }

        // Рейтинг
        const weeklyRating = document.getElementById("weekly-rating");

        if (weeklyRating) {
            weeklyRating.textContent =
                "★ " + Number(movie.vote_average).toFixed(1);
        }

        // Жанри
        const genresContainer = document.getElementById("weekly-genres");

        if (genresContainer) {
            genresContainer.innerHTML = "";

            (movie.genres || []).forEach(function (genre) {
                const genreElement = document.createElement("span");

                genreElement.textContent = genre;

                genresContainer.appendChild(genreElement);
            });
        }

        // Рік і тривалість
        const year = movie.release_date
            ? movie.release_date.slice(0, 4)
            : "";

        const runtime = movie.runtime
            ? Math.floor(movie.runtime / 60) + " год " +
              movie.runtime % 60 + " хв"
            : "";

        const weeklyDetails = document.getElementById("weekly-details");

        if (weeklyDetails) {
            weeklyDetails.textContent =
                [year, runtime].filter(Boolean).join(" · ");
        }

        // Опис
        const weeklyOverview = document.getElementById("weekly-overview");

        if (weeklyOverview) {
            weeklyOverview.textContent =
                movie.overview || "Опис фільму поки відсутній.";
        }

    } catch (error) {
        console.error("Помилка завантаження фільму тижня:", error);
    }
}


loadMovies();
loadPopularMovies();
loadWeeklyMovie();
loadHomeCollections();


// Оновлення каруселі після зміни розміру вікна
window.addEventListener("resize", updateCarousel);
window.addEventListener("load", updateCarousel);
