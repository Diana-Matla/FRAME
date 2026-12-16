
// Створення кнопки додавання фільму до колекції
function createAddToCollectionButton(movieId) {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "add-to-collection";
    button.textContent = "+";
    button.title = "Додати до колекції";
    button.setAttribute("aria-label", "Додати фільм до колекції");

    button.addEventListener("click", function (event) {

        event.stopPropagation();

        window.openAddCollectionModal(movieId);

    });

    return button;
}
