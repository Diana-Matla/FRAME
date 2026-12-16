// Показати або приховати пароль

const pass = document.getElementById('password');
const togglePass = document.getElementById('togglePass');

togglePass.addEventListener('click', () => {

    if (pass.type === 'password') {
        pass.type = 'text';
        togglePass.setAttribute('aria-label', 'Приховати пароль');
    } else {
        pass.type = 'password';
        togglePass.setAttribute('aria-label', 'Показати пароль');
    }

});


// Отримання елементів форми

const loginForm = document.getElementById('loginForm');

const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');

const loginMessage = document.getElementById('loginMessage');
const loginButton = loginForm.querySelector('button[type="submit"]');

// Обробка входу

loginForm.addEventListener('submit', async (event) => {

    event.preventDefault();

    loginMessage.textContent = '';

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    const userData = {
        email: email,
        password: password
    };

    try {

        const response = await fetch('http://127.0.0.1:5000/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(userData)
        });

        const result = await response.json();

        if (response.ok && result.success) {

            loginMessage.textContent = 'Вхід успішний! Перенаправляємо на головну сторінку.';
            loginMessage.className = 'register-message register-message--success';

            loginForm.reset();

            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);

        } else {

            loginMessage.textContent = result.message || 'Не вдалося увійти';
            loginMessage.className = 'register-message register-message--error';

        }

    } catch (error) {

        console.error('Помилка під час входу:', error);

        loginMessage.textContent = 'Не вдалося зв’язатися із сервером. Спробуйте пізніше.';
        loginMessage.className = 'register-message register-message--error';

    }

});