
const moodOptions = document.querySelectorAll(".mood-option");
const selectedMoodsCount = document.querySelector(".selected-moods-count");
const moodSubmit = document.querySelector(".mood-submit");


moodOptions.forEach(option => {
    option.addEventListener("click", () => {
        option.classList.toggle("selected");

        const isSelected = option.classList.contains("selected");

        option.setAttribute("aria-pressed", isSelected);

        const selectedCount = document.querySelectorAll(".mood-option.selected").length;

        selectedMoodsCount.textContent = `Обрано: ${selectedCount}`;

        moodSubmit.disabled = selectedCount === 0;
    });
});
