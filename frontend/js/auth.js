document.addEventListener('DOMContentLoaded', async () => {

    const welcomeMessage = document.getElementById('welcomeMessage');
    const profileAvatar = document.getElementById('profileAvatar');

    try {
        const response = await fetch('http://127.0.0.1:5000/api/me', {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            window.location.href = 'register.html';
            return;
        }

        const result = await response.json();

        if (result.success && result.authenticated) {

            const fullName = result.user.full_name;

            if (welcomeMessage) {
                welcomeMessage.textContent = `ПРИВІТ, ${fullName.toUpperCase()}!`;
            }
            if (profileAvatar) {
                profileAvatar.textContent = fullName.charAt(0).toUpperCase();
            }            
            
            const sidebarAvatar = document.getElementById('sidebarAvatar');
            const sidebarUsername = document.getElementById('sidebarUsername');

            if (sidebarAvatar) {
                sidebarAvatar.textContent = fullName.charAt(0).toUpperCase();
            }

            if (sidebarUsername) {
                sidebarUsername.textContent = fullName;
            }
        }

    } catch (error) {
        console.error('Не вдалося перевірити авторизацію:', error);
    }

});