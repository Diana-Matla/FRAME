
const profileAvatar = document.getElementById('profileAvatar');
const accountSidebar = document.getElementById('accountSidebar');
const accountOverlay = document.getElementById('accountOverlay');
const accountClose = document.getElementById('accountClose');

const accountFavorites = document.getElementById('accountFavorites');

function openAccountSidebar() {
    accountSidebar.classList.add('active');
    accountOverlay.classList.add('active');

    document.body.style.overflow = 'hidden';
}

function closeAccountSidebar() {
    accountSidebar.classList.remove('active');
    accountOverlay.classList.remove('active');

    document.body.style.overflow = '';
}

profileAvatar.addEventListener('click', openAccountSidebar);

accountClose.addEventListener('click', closeAccountSidebar);

accountOverlay.addEventListener('click', closeAccountSidebar);

document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
        closeAccountSidebar();
    }
});


const accountLogout = document.getElementById('accountLogout');

accountLogout.addEventListener('click', async () => {
    try {
        const response = await fetch('http://127.0.0.1:5000/api/logout', {
            method: 'POST',
            credentials: 'include'
        });

        const result = await response.json();

        if (result.success) {
            window.location.href = 'register.html';
        }

    } catch (error) {
        console.error('Помилка виходу з акаунту:', error);
    }
});

// Завантаження посилання на стандартну колекцію «Обране»
async function loadDefaultCollectionLink() {
    try {
        const response = await fetch('http://127.0.0.1:5000/api/collections', {
            credentials: 'include'
        });

        if (!response.ok) {
            return;
        }

        const result = await response.json();

        const defaultCollection = result.collections.find(
            collection => collection.is_default
        );

        if (defaultCollection) {
            accountFavorites.href =
                `collection.html?folder_id=${defaultCollection.folder_id}`;
        }

    } catch (error) {
        console.error('Помилка завантаження колекції «Обране»:', error);
    }
}

loadDefaultCollectionLink();
