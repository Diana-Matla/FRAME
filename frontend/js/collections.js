
const API_URL = "http://127.0.0.1:5000";


// Завантаження сторінки
document.addEventListener("DOMContentLoaded", function () {

    loadCollections();

    initCreateCollectionModal();

});


// Завантаження особистих колекцій
async function loadCollections() {

    try {

        const response = await fetch(`${API_URL}/api/collections`, {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Не вдалося завантажити колекції");
        }

        renderCollections(data.collections);

    } catch (error) {

        console.error("Помилка завантаження колекцій:", error);

        const collectionsGrid = document.getElementById("collectionsGrid");

        collectionsGrid.innerHTML = `
            <p class="collections-empty">
                Не вдалося завантажити колекції.
            </p>
        `;

    }
}



function renderCollections(collections) {

    const collectionsGrid = document.getElementById("collectionsGrid");
    const collectionCount = document.getElementById("collectionCount");

    collectionCount.textContent = collections.length;

    const totalMoviesCount = collections.reduce(function (total, collection) {
        return total + (Number(collection.movie_count) || 0);
    }, 0);

    document.getElementById("totalMoviesCount").textContent = totalMoviesCount;

    if (collections.length === 0) {
        collectionsGrid.innerHTML = `
            <p class="collections-empty">
                У тебе поки немає колекцій.
                Створи першу добірку!
            </p>
        `;
        return;
    }

    collectionsGrid.innerHTML = "";

    collections.forEach(function (collection) {

        const collectionCard = document.createElement("div");
        collectionCard.className = "collection-card";

        const cover = document.createElement("div");
        cover.className = "collection-card-cover";

        const posters = collection.posters || [];

        if (posters.length > 0) {

            cover.classList.add("has-posters");

            const postersGrid = document.createElement("div");
            postersGrid.className = "collection-posters";

            postersGrid.classList.add(`count-${posters.length}`);
            posters.forEach(function (posterUrl) {

                const poster = document.createElement("img");

                poster.src = posterUrl;
                poster.alt = "Постер фільму";
                poster.loading = "lazy";

                poster.addEventListener("error", function () {
                    poster.classList.add("poster-error");
                });

                postersGrid.appendChild(poster);

            });

            cover.appendChild(postersGrid);

        } else {

            cover.classList.add("empty-collection-cover");

            cover.innerHTML = `
                <div class="empty-cover-circles"></div>
                <div class="empty-cover-icon"><svg width="40" height="40" viewBox="364 172 104 104" fill="none" stroke="currentColor"
     stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="374" y="212" width="84" height="56" rx="8"/>
  <g transform="rotate(-13 374 205)">
    <rect x="374" y="186" width="84" height="19" rx="4"/>
    <path d="M393 205l12-19M418 205l12-19M443 205l12-19"/>
  </g>
  <path d="M391 232h50M391 249h31"/>
</svg></div>
            `;

        }

        const info = document.createElement("div");
        info.className = "collection-card-info";

        const details = document.createElement("div");
        details.className = "collection-card-details";

        const title = document.createElement("h3");

        if (collection.is_default) {
            title.innerHTML = `<span class="collection-heart">♡</span> ${collection.name}`;
        } else {
            title.textContent = collection.name;
        }

        const movieCount = document.createElement("p");

        const count = Number(collection.movie_count) || 0;

        movieCount.textContent = `${count} ${getMovieCountText(count)}`;

        details.appendChild(title);
        details.appendChild(movieCount);

        const openButton = document.createElement("button");

        openButton.type = "button";
        openButton.className = "collection-open-btn";

        openButton.innerHTML = `
            Переглянути
            <span>→</span>
        `;

        openButton.addEventListener("click", function () {

            window.location.href =
                `collection.html?folder_id=${collection.folder_id}`;

        });

        info.appendChild(details);
        info.appendChild(openButton);

        collectionCard.appendChild(cover);
        collectionCard.appendChild(info);

        collectionsGrid.appendChild(collectionCard);

    });
}



// Налаштування модального вікна створення колекції
function initCreateCollectionModal() {

    const createButton = document.getElementById("createCollectionBtn");
    const modal = document.getElementById("collectionModal");
    const closeButton = document.getElementById("closeCollectionModal");
    const nameInput = document.getElementById("collectionName");

    const form = document.getElementById("createCollectionForm");
    const errorMessage = document.getElementById("collectionError");


    // Відкриття вікна
    createButton.addEventListener("click", function () {

        modal.classList.add("active");
        nameInput.focus();

    });


    // Закриття хрестиком
    closeButton.addEventListener("click", function () {

        modal.classList.remove("active");

    });


    // Закриття при натисканні на затемнену область
    modal.addEventListener("click", function (event) {

        if (event.target === modal) {
            modal.classList.remove("active");
        }

    });


    // Обробка форми створення колекції
    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        await createCollection(nameInput, errorMessage, form, modal);

    });

}


// Створення нової колекції
async function createCollection(nameInput, errorMessage, form, modal) {

    const name = nameInput.value.trim();

    if (!name) {

        errorMessage.textContent = "Введи назву колекції.";
        return;

    }

    try {

        const response = await fetch(`${API_URL}/api/collections`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name: name
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {

            errorMessage.textContent =
                data.message || "Не вдалося створити колекцію.";

            return;

        }

        // Очищення форми
        form.reset();
        errorMessage.textContent = "";

        // Закриття модального вікна
        modal.classList.remove("active");

        // Оновлення списку колекцій
        await loadCollections();

    } catch (error) {

        errorMessage.textContent = "Помилка з'єднання із сервером.";

        console.error("Помилка створення колекції:", error);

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
