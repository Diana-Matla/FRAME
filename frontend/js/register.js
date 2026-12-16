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

const registerForm = document.getElementById('registerForm');

const usernameInput = document.getElementById('username');
const fullNameInput = document.getElementById('full_name');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');

const registerMessage = document.getElementById('registerMessage');
const registerButton = registerForm.querySelector('button[type="submit"]');

// Обробка реєстрації

registerForm.addEventListener('submit', async (event) => {

    event.preventDefault();
    registerMessage.textContent = '';

    const username = usernameInput.value.trim();
    const fullName = fullNameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    console.log('username:', usernameInput);
    console.log('full_name:', fullNameInput);
    console.log('email:', emailInput);
    console.log('password:', passwordInput);

    const userData = {
        username: username,
        full_name: fullName,
        email: email,
        password: password
    };

    try {
        const response = await fetch('http://127.0.0.1:5000/api/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(userData)
        });

        const result = await response.json();


        if (response.ok && result.success) {
            console.log('Виконалася гілка SUCCESS');

            registerMessage.textContent = 'Реєстрація успішна! Перенаправляємо на головну сторінку.';
            registerMessage.className = 'register-message register-message--success';

            registerForm.reset();

            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);

        } else {

            registerMessage.textContent = result.message || 'Не вдалося зареєструватися.';
            registerMessage.className = 'register-message register-message--error';

        }


    } catch (error) {
        console.error('Помилка під час реєстрації:', error);

        registerMessage.textContent =
            'Не вдалося зв’язатися із сервером. Спробуйте пізніше.';

        registerMessage.className = 'register-message register-message--error';
    }

});