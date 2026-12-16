const searchInput = document.getElementById("search-input");
const searchButton = document.getElementById("search-button");
const clearSearchButton = document.getElementById("clear-search");

const searchResults = document.getElementById("search-results");
const resultsTitle = document.getElementById("results-title");
const resultsCount = document.getElementById("results-count");

const peopleResults = document.getElementById("people-results");
const peopleResultsCount = document.getElementById("people-results-count");

const filterButtons = document.querySelectorAll(".filter-button");
const clearFiltersButton = document.getElementById("clear-filters");


const filters = {
    genre: "",
    year: "",
    rating: "",
    sort: "popularity"
};


function getSearchQuery() {
    if (!searchInput) {
        return "";
    }

    return searchInput.value.trim();
}


async function searchMovies(query) {
    if (!searchResults || !resultsTitle || !resultsCount) {
        return;
    }

    const params = new URLSearchParams({
        q: query,
        genre: filters.genre,
        year: filters.year,
        rating: filters.rating,
        sort: filters.sort
    });

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/api/movies/search?${params}`
        );

        if (!response.ok) {
            throw new Error("Помилка отримання фільмів");
        }

        const movies = await response.json();

        displayMovies(movies);

    } catch (error) {
        console.error("Помилка пошуку фільмів:", error);
    }
}


async function searchPeople(query) {
    if (!peopleResults || !peopleResultsCount) {
        return;
    }

    const params = new URLSearchParams({
        q: query
    });

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/api/people/search?${params}`
        );

        if (!response.ok) {
            throw new Error("Помилка отримання людей");
        }

        const people = await response.json();

        displayPeople(people);

    } catch (error) {
        console.error("Помилка пошуку людей:", error);
    }
}


function displayMovies(movies) {
    if (!searchResults || !resultsTitle || !resultsCount) {
        return;
    }

    searchResults.innerHTML = "";

    resultsTitle.textContent = "Результати пошуку";
    resultsCount.textContent = `Знайдено: ${movies.length}`;

    if (movies.length === 0) {
        searchResults.innerHTML = `
            <div class="search-empty-state">
                <h3>Нічого не знайдено</h3>
                <p>Спробуй змінити пошуковий запит</p>
            </div>
        `;

        return;
    }

    movies.forEach(function (movie) {
        const movieCard = document.createElement("div");

        movieCard.classList.add("movie-result");

        movieCard.dataset.movieId = movie.movie_id;

        movieCard.innerHTML = `
            <img
                class="result-poster"
                src="${movie.poster_url || ""}"
                alt="${movie.title}"
            >

            <div class="result-info">
                <h3>${movie.title}</h3>

                <p class="result-year">
                    ${movie.release_date
                        ? movie.release_date.slice(0, 4)
                        : "Рік невідомий"}
                </p>

                <div class="result-genres">
                    ${(movie.genres || []).map(function (genre) {
                        return `<span class="genre-tag">${genre}</span>`;
                    }).join("")}
                </div>

                <span class="result-rating">
                    ★ ${movie.vote_average ?? "—"}
                    <small>(${movie.vote_count ?? 0} голосів)</small>
                </span>

                <p class="result-overview">
                    ${movie.overview || "Опис поки відсутній."}
                </p>
            </div>
        `;

        // Кнопка додавання фільму до колекції
        const addButton = createAddToCollectionButton(movie.movie_id);
        movieCard.appendChild(addButton);

        // Перехід на сторінку фільму
        movieCard.addEventListener("click", function () {
            if (!movie.movie_id) {
                console.error("Не знайдено ID фільму:", movie);
                return;
            }

            window.location.href = `movie.html?id=${movie.movie_id}`;
        });

        searchResults.appendChild(movieCard);
    });
}


function displayPeople(people) {
    if (!peopleResults || !peopleResultsCount) {
        return;
    }

    peopleResults.innerHTML = "";

    peopleResultsCount.textContent = `Знайдено: ${people.length}`;

    if (people.length === 0) {
        peopleResults.innerHTML = `
            <p class="people-empty">Людей не знайдено</p>
        `;

        return;
    }

    people.forEach(function (person) {
        const personCard = document.createElement("div");

        personCard.classList.add("person-result");

        const birthYear = person.birth_date
            ? person.birth_date.slice(0, 4)
            : "Рік невідомий";

        const role = person.roles === "actor"
            ? "Актор"
            : person.roles === "director"
                ? "Режисер"
                : person.roles || "Роль невідома";

        personCard.innerHTML = `
            <img
                class="person-photo"
                src="${person.photo_url || ""}"
                alt="${person.full_name}"
            >

            <div class="person-info">
                <h3>${person.full_name}</h3>

                <p>
                    ${birthYear} · ${role}
                </p>

                <span>
                    Фільмів: ${person.movies_count}
                </span>
            </div>
        `;

        personCard.addEventListener("click", function () {
            getPersonMovies(person.people_id);
        });

        peopleResults.appendChild(personCard);
    });
}


async function getPersonMovies(peopleId) {
    try {
        const response = await fetch(
            `http://127.0.0.1:5000/api/people/${peopleId}/movies`
        );

        if (!response.ok) {
            throw new Error("Помилка отримання фільмів людини");
        }

        const movies = await response.json();

        displayMovies(movies);

    } catch (error) {
        console.error("Помилка завантаження фільмографії:", error);
    }
}


filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
        const filterType = button.dataset.filterType;
        const filterValue = button.dataset.filterValue;

        filters[filterType] = filterValue;

        const groupButtons = document.querySelectorAll(
            `[data-filter-type="${filterType}"]`
        );

        groupButtons.forEach(function (groupButton) {
            groupButton.classList.remove("active");
        });

        button.classList.add("active");

        searchMovies(getSearchQuery());
    });
});


if (clearFiltersButton) {
    clearFiltersButton.addEventListener("click", function () {
        filters.genre = "";
        filters.year = "";
        filters.rating = "";
        filters.sort = "popularity";

        filterButtons.forEach(function (button) {
            button.classList.remove("active");

            if (
                button.dataset.filterValue === "" ||
                button.dataset.filterValue === "popularity"
            ) {
                button.classList.add("active");
            }
        });

        searchMovies(getSearchQuery());
    });
}


if (searchInput) {
    searchInput.addEventListener("input", function () {
        const query = getSearchQuery();

        searchMovies(query);

        if (query.length === 0) {
            if (peopleResults) {
                peopleResults.innerHTML = "";
            }

            if (peopleResultsCount) {
                peopleResultsCount.textContent = "";
            }

            return;
        }

        searchPeople(query);
    });

    // Пошук після натискання Enter
    searchInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            const query = getSearchQuery();

            searchMovies(query);

            if (query.length > 0) {
                searchPeople(query);
            }
        }
    });
}


if (searchButton) {
    searchButton.addEventListener("click", function () {
        const query = getSearchQuery();

        searchMovies(query);

        if (query.length > 0) {
            searchPeople(query);
        }
    });
}


if (clearSearchButton) {
    clearSearchButton.addEventListener("click", function () {
        if (searchInput) {
            searchInput.value = "";
        }

        if (searchResults) {
            searchResults.innerHTML = "";
        }

        if (resultsTitle) {
            resultsTitle.textContent = "";
        }

        if (resultsCount) {
            resultsCount.textContent = "";
        }

        if (peopleResults) {
            peopleResults.innerHTML = "";
        }

        if (peopleResultsCount) {
            peopleResultsCount.textContent = "";
        }
    });
}
