
async function loadMovies() {
    const track = document.querySelector(".movie-track");

    try {
        const response = await fetch("http://127.0.0.1:5000/api/discover-movies");

        if (!response.ok) {
            throw new Error("Не вдалося завантажити фільми");
        }

        const movies = await response.json();

        track.innerHTML = "";

        movies.forEach(function (movie) {
            const card = document.createElement("article");
            card.classList.add("movie-card");

            const posterContainer = document.createElement("div");
            posterContainer.classList.add("poster-container");

            const poster = document.createElement("img");
            poster.src = movie.poster_url || "images/happy.jpg";
            poster.alt = "Постер фільму " + movie.title;

            const genre = movie.genres?.[0] || "";

            if (genre) {
                const genreBadge = document.createElement("span");
                genreBadge.classList.add("genre-badge");
                genreBadge.textContent = genre;

                posterContainer.appendChild(genreBadge);
            }

            posterContainer.appendChild(poster);

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const rating = document.createElement("p");
            rating.classList.add("movie-rating");
            rating.textContent = "★ " + Number(movie.vote_average).toFixed(1);

            card.append(posterContainer, title, rating);
            track.append(card);
        });

        cards = Array.from(track.querySelectorAll(".movie-card"));

        activeIndex = Math.min(2, cards.length - 1);

        updateCarousel();

    } catch (error) {
        console.error("Помилка завантаження фільмів:", error);
    }
}


const carousel = document.querySelector(".movie-carousel");
const track = document.querySelector(".movie-track");
const prevButton = document.querySelector(".prev-button");
const nextButton = document.querySelector(".next-button");

let cards = [];
let activeIndex = 0;


function updateCarousel() {
    if (cards.length === 0) {
        return;
    }

    const activeCard = cards[activeIndex];

    cards.forEach(function (card, index) {
        card.classList.toggle("featured", index === activeIndex);
    });

    const sideSpace = Math.max(
        0,
        (carousel.clientWidth - activeCard.offsetWidth) / 2
    );

    track.style.paddingLeft = sideSpace + "px";
    track.style.paddingRight = sideSpace + "px";

    const cardCenter = activeCard.offsetLeft
        + activeCard.offsetWidth / 2;

    const carouselCenter = carousel.clientWidth / 2;

    const shift = carouselCenter - cardCenter;

    track.style.transform = `translateX(${shift}px)`;

    prevButton.disabled = activeIndex === 0;
    nextButton.disabled = activeIndex === cards.length - 1;
}


nextButton.addEventListener("click", function () {
    if (activeIndex < cards.length - 1) {
        activeIndex++;
        updateCarousel();
    }
});


prevButton.addEventListener("click", function () {
    if (activeIndex > 0) {
        activeIndex--;
        updateCarousel();
    }
});


window.addEventListener("resize", updateCarousel);
window.addEventListener("load", updateCarousel);
