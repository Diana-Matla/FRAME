
(function () {

    const API_URL = "http://127.0.0.1:5000";

    let selectedMovieId = null;
    let modalLoading = null;


    // Завантаження HTML модального вікна
    async function loadAddCollectionModal() {

        if (document.getElementById("addCollectionModal")) {
            return;
        }

        if (modalLoading) {
            return modalLoading;
        }

        modalLoading = (async function () {

            try {

                const response = await fetch("add-collection.html");

                if (!response.ok) {
                    throw new Error("Не вдалося завантажити HTML модального вікна");
                }

                const html = await response.text();

                document.body.insertAdjacentHTML("beforeend", html);

                initAddCollectionModal();

            } catch (error) {

                console.error("Помилка завантаження модального вікна:", error);
                modalLoading = null;

                throw error;

            }

        })();

        return modalLoading;
    }


    // Відкриття модального вікна
    async function openAddCollectionModal(movieId) {
        selectedMovieId = movieId;

        try {

            await loadAddCollectionModal();

            const modal = document.getElementById("addCollectionModal");
            const list = document.getElementById("addCollectionList");
            const message = document.getElementById("addCollectionMessage");

            modal.classList.add("active");

            list.innerHTML = "<p>Завантаження колекцій...</p>";
            message.textContent = "";

            await loadUserCollections();

        } catch (error) {

            console.error("Помилка відкриття модального вікна:", error);

        }
    }


    // Закриття модального вікна
    function closeAddCollectionModal() {

        const modal = document.getElementById("addCollectionModal");

        if (modal) {
            modal.classList.remove("active");
        }

        selectedMovieId = null;
    }


    // Завантаження особистих колекцій користувача
    async function loadUserCollections() {

        const list = document.getElementById("addCollectionList");

        try {

            const response = await fetch(
                `${API_URL}/api/collections`,
                {
                    credentials: "include"
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Не вдалося завантажити колекції");
            }

            renderAddCollectionList(data.collections);

        } catch (error) {

            console.error("Помилка завантаження колекцій:", error);

            list.innerHTML = "<p>Не вдалося завантажити колекції.</p>";

        }
    }


    // Відображення списку колекцій
    function renderAddCollectionList(collections) {

        const list = document.getElementById("addCollectionList");

        list.innerHTML = "";

        if (!collections || collections.length === 0) {

            list.innerHTML = "<p>У тебе поки немає колекцій. Створи першу!</p>";
            return;

        }

        collections.forEach(function (collection) {

            const item = document.createElement("button");

            item.type = "button";
            item.className = "add-collection-item";
            item.textContent = collection.name;

            item.addEventListener("click", function () {

                addMovieToCollection(collection.folder_id);

            });

            list.appendChild(item);

        });
    }


    // Додавання фільму до вибраної колекції
    async function addMovieToCollection(folderId) {

        const message = document.getElementById("addCollectionMessage");

        if (!selectedMovieId) {

            message.textContent = "Не вдалося визначити фільм.";
            return;

        }

        try {

            const response = await fetch(
                `${API_URL}/api/collections/${folderId}/movies`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        movie_id: selectedMovieId
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {

                message.textContent =
                    data.message || "Не вдалося додати фільм.";

                return;

            }

            // Після успішного додавання закриваємо панель
            closeAddCollectionModal();

        } catch (error) {

            console.error("Помилка додавання фільму:", error);

            message.textContent = "Помилка з'єднання із сервером.";

        }
    }


    // Створення нової колекції
    async function createNewCollection() {

        const nameInput = document.getElementById("newCollectionName");
        const message = document.getElementById("addCollectionMessage");

        const name = nameInput.value.trim();

        if (!name) {

            message.textContent = "Введи назву колекції.";
            return;

        }

        try {

            const response = await fetch(
                `${API_URL}/api/collections`,
                {
                    method: "POST",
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

                message.textContent =
                    data.message || "Не вдалося створити колекцію.";

                return;

            }

            nameInput.value = "";

            message.textContent = "Колекцію створено!";

            // Оновлюємо список після створення
            await loadUserCollections();

        } catch (error) {

            console.error("Помилка створення колекції:", error);

            message.textContent = "Помилка з'єднання із сервером.";

        }
    }


    // Налаштування обробників модального вікна
    function initAddCollectionModal() {

        const modal = document.getElementById("addCollectionModal");

        const closeButton = document.getElementById("closeAddCollectionModal");

        const createButton = document.getElementById("createCollectionQuickBtn");

        const nameInput = document.getElementById("newCollectionName");


        // Закриття хрестиком
        closeButton.addEventListener("click", closeAddCollectionModal);


        // Закриття натисканням на затемнену область
        modal.addEventListener("click", function (event) {

            if (event.target === modal) {
                closeAddCollectionModal();
            }

        });


        // Створення нової колекції
        createButton.addEventListener("click", createNewCollection);


        // Створення колекції клавішею Enter
        nameInput.addEventListener("keydown", function (event) {

            if (event.key === "Enter") {

                event.preventDefault();
                createNewCollection();

            }

        });

    }


    // Робимо функцію доступною для інших JS-файлів
    window.openAddCollectionModal = openAddCollectionModal;


})();
