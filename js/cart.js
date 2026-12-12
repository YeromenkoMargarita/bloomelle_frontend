// Bloomelle - кошик (підключений на всіх сторінках)
// товари зберігаються в localStorage, тому кошик не очищається при переході між сторінками

// дістаємо кошик з localStorage (масив об'єктів {name, price, qty})
function getCart() {
  let data = localStorage.getItem('bloomelle-cart');
  if (data == null) {
    return [];
  }
  return JSON.parse(data);
}

function saveCart(cart) {
  localStorage.setItem('bloomelle-cart', JSON.stringify(cart));
}

// "2 450 грн" -> 2450
function parsePrice(text) {
  return Number(text.replace(/\D/g, ''));
}

// 2450 -> "2 450 грн"
function formatPrice(number) {
  return number.toLocaleString('uk-UA') + ' грн';
}

// додати букет у кошик; якщо він там уже є - збільшуємо кількість
function addToCart(name, price, qty) {
  let cart = getCart();
  let item = cart.find(function (el) {
    return el.name == name;
  });

  if (item) {
    item.qty += qty;
  } else {
    cart.push({ name: name, price: price, qty: qty });
  }

  saveCart(cart);
  updateCartCount();
  renderCart();
}

function removeFromCart(name) {
  let cart = getCart().filter(function (el) {
    return el.name != name;
  });
  saveCart(cart);
  updateCartCount();
  renderCart();
}

// число біля слова "Кошик" у шапці
function updateCartCount() {
  let count = 0;
  getCart().forEach(function (el) {
    count += el.qty;
  });
  document.querySelector('.cart').textContent = 'Кошик (' + count + ')';
}

// ---------- бокова панель кошика ----------
// панель однакова на всіх сторінках, тому створюємо її зі скрипта, а не копіюємо в кожен html
let overlay = document.createElement('div');
overlay.className = 'overlay';

let panel = document.createElement('aside');
panel.className = 'cart-panel';
panel.innerHTML =
  '<div class="cart-panel-top">' +
  '  <h2>Кошик</h2>' +
  '  <button class="close-btn" type="button" aria-label="Закрити">×</button>' +
  '</div>' +
  '<ul class="cart-list"></ul>' +
  '<p class="cart-total"></p>' +
  '<form class="order-form" novalidate>' +
  '  <p><label for="order-name">Ваше ім\'я</label><input id="order-name" type="text" autocomplete="name"><span class="error"></span></p>' +
  '  <p><label for="order-phone">Телефон</label><input id="order-phone" type="tel" autocomplete="tel" placeholder="067 123 45 67"><span class="error"></span></p>' +
  '  <button class="btn order-btn" type="submit">Оформити замовлення</button>' +
  '</form>' +
  '<p class="cart-message"></p>';

document.body.appendChild(overlay);
document.body.appendChild(panel);

let cartList = panel.querySelector('.cart-list');
let cartTotal = panel.querySelector('.cart-total');
let orderForm = panel.querySelector('.order-form');
let orderName = panel.querySelector('#order-name');
let orderPhone = panel.querySelector('#order-phone');
let orderBtn = panel.querySelector('.order-btn');
let cartMessage = panel.querySelector('.cart-message');

// перемальовуємо список товарів у панелі
function renderCart() {
  let cart = getCart();
  cartList.innerHTML = '';

  if (cart.length == 0) {
    cartList.innerHTML = '<li class="gray">Кошик порожній</li>';
    cartTotal.textContent = '';
    orderForm.style.display = 'none';
    return;
  }

  let total = 0;
  cart.forEach(function (el) {
    total += el.price * el.qty;

    let li = document.createElement('li');
    li.innerHTML =
      '<span>' + el.name + ' × ' + el.qty + '</span>' +
      '<span>' + formatPrice(el.price * el.qty) + '</span>';

    let delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'del-btn';
    delBtn.textContent = '×';
    delBtn.title = 'Видалити';
    delBtn.addEventListener('click', function () {
      removeFromCart(el.name);
    });

    li.appendChild(delBtn);
    cartList.appendChild(li);
  });

  cartTotal.textContent = 'Разом: ' + formatPrice(total);
  orderForm.style.display = 'block';
}

function openCart() {
  renderCart();
  cartMessage.textContent = '';
  panel.classList.add('open');
  overlay.classList.add('open');
}

function closeCart() {
  panel.classList.remove('open');
  overlay.classList.remove('open');
}

document.querySelector('.cart').addEventListener('click', function (event) {
  event.preventDefault(); // це посилання, але сторінку не перезавантажуємо
  openCart();
});

panel.querySelector('.close-btn').addEventListener('click', closeCart);
overlay.addEventListener('click', closeCart);

// закриття по клавіші Escape
document.addEventListener('keydown', function (event) {
  if (event.key == 'Escape') {
    closeCart();
  }
});

// ---------- оформлення замовлення ----------
// показати або сховати помилку під полем
function setOrderError(input, text) {
  input.parentElement.querySelector('.error').textContent = text;
  if (text == '') {
    input.classList.remove('invalid');
  } else {
    input.classList.add('invalid');
  }
}

function checkOrderName() {
  if (orderName.value.trim().length < 2) {
    setOrderError(orderName, "Вкажіть ім'я (мінімум 2 літери)");
    return false;
  }
  setOrderError(orderName, '');
  return true;
}

// ті самі правила, що й на сервері: 0671234567, +380671234567, 067 123 45 67
function checkOrderPhone() {
  let digits = orderPhone.value.replace(/[\s()-]/g, '');
  if (!/^(\+?38)?0\d{9}$/.test(digits)) {
    setOrderError(orderPhone, 'Введіть телефон у форматі 067 123 45 67');
    return false;
  }
  setOrderError(orderPhone, '');
  return true;
}

function showCartMessage(text, isError) {
  cartMessage.textContent = text;
  cartMessage.className = isError ? 'cart-message error' : 'cart-message';
}

orderName.addEventListener('blur', checkOrderName);
orderPhone.addEventListener('blur', checkOrderPhone);

// відправляємо кошик на сервер; очищаємо його тільки тоді, коли сервер підтвердив замовлення
orderForm.addEventListener('submit', async function (event) {
  event.preventDefault();

  let ok1 = checkOrderName();
  let ok2 = checkOrderPhone();
  if (!ok1 || !ok2) {
    return;
  }

  orderBtn.disabled = true;
  orderBtn.textContent = 'Надсилаємо...';
  showCartMessage('', false);

  try {
    let response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: orderName.value.trim(),
        phone: orderPhone.value.trim(),
        items: getCart(),
      }),
    });
    let data = await response.json();

    if (!response.ok) {
      // помилка від сервера: або загальна, або по конкретних полях
      throw new Error(data.error || Object.values(data.errors).join('. '));
    }

    saveCart([]);
    updateCartCount();
    renderCart();
    orderForm.reset();
    showCartMessage('Дякуємо! Замовлення №' + data.id + ' прийнято. Ми зателефонуємо вам протягом 10 хвилин.', false);
  } catch (err) {
    // TypeError - запит узагалі не дійшов до сервера
    showCartMessage(err instanceof TypeError ? 'Сервер не відповідає. Спробуйте пізніше.' : err.message, true);
  } finally {
    orderBtn.disabled = false;
    orderBtn.textContent = 'Оформити замовлення';
  }
});

updateCartCount();
