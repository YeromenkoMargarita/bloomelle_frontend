// Bloomelle - перевірка форми "Напишіть нам" на сторінці "Про нас"

let form = document.querySelector('#contact-form');
let nameInput = document.querySelector('#name');
let emailInput = document.querySelector('#email');
let msgInput = document.querySelector('#msg');
let formMessage = document.querySelector('#form-message');

// показати помилку під полем
function showError(input, text) {
  let error = input.parentElement.querySelector('.error');
  error.textContent = text;
  if (text == '') {
    input.classList.remove('invalid');
  } else {
    input.classList.add('invalid');
  }
}

function checkName() {
  let value = nameInput.value.trim();
  if (value.length < 2) {
    showError(nameInput, "Вкажіть ім'я (мінімум 2 літери)");
    return false;
  }
  showError(nameInput, '');
  return true;
}

function checkEmail() {
  let value = emailInput.value.trim();
  // простий шаблон: щось@щось.щось
  let pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!pattern.test(value)) {
    showError(emailInput, 'Введіть email у форматі name@mail.com');
    return false;
  }
  showError(emailInput, '');
  return true;
}

function checkMessage() {
  let value = msgInput.value.trim();
  if (value.length < 10) {
    showError(msgInput, 'Повідомлення занадто коротке (мінімум 10 символів)');
    return false;
  }
  showError(msgInput, '');
  return true;
}

// перевіряємо поле, коли користувач з нього виходить
nameInput.addEventListener('blur', checkName);
emailInput.addEventListener('blur', checkEmail);
msgInput.addEventListener('blur', checkMessage);

form.addEventListener('submit', function (event) {
  event.preventDefault(); // без сервера, тому сторінку не перезавантажуємо

  // викликаємо всі три, щоб помилки показались одразу під усіма полями
  let ok1 = checkName();
  let ok2 = checkEmail();
  let ok3 = checkMessage();

  if (ok1 && ok2 && ok3) {
    formMessage.textContent = 'Дякуємо, ' + nameInput.value.trim() + '! Ми відповімо на ' + emailInput.value.trim() + '.';
    form.reset();
  } else {
    formMessage.textContent = '';
  }
});
