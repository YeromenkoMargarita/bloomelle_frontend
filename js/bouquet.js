// Bloomelle - сторінка букета
// який букет показати, береться з адреси: bouquet.html?id=rozheva-mriia
// дані приходять із сервера: GET /api/bouquets/rozheva-mriia

let qtyInput = document.querySelector('#qty');
let minusBtn = document.querySelector('#minus');
let plusBtn = document.querySelector('#plus');
let addBtn = document.querySelector('#add-btn');
let addedText = document.querySelector('#added');

// ---------- завантаження букета ----------

// картка букета (така сама, як у каталозі)
function makeCard(b) {
  let card = document.createElement('article');
  card.className = 'card';
  card.innerHTML =
    '<img src="' + b.image + '" alt="Букет ' + b.name + '">' +
    '<h3>Букет «' + b.name + '»</h3>' +
    '<p class="category">' + b.category + '</p>' +
    '<p class="price">' + formatPrice(b.price) + '</p>' +
    '<a class="btn" href="bouquet.html?id=' + b.id + '">Замовити</a>';
  return card;
}

function showBouquet(b) {
  document.title = b.name + ' - Bloomelle';
  document.querySelector('#crumb-name').textContent = b.name;
  document.querySelector('#b-img').src = b.image;
  document.querySelector('#b-img').alt = 'Букет ' + b.name;
  document.querySelector('#b-category').textContent = b.category;
  document.querySelector('#b-name').textContent = b.name;
  document.querySelector('#b-price').textContent = formatPrice(b.price);
  document.querySelector('#b-desc').textContent = b.description;

  let tbody = document.querySelector('#b-flowers');
  b.flowers.forEach(function (f) {
    let row = document.createElement('tr');
    row.innerHTML = '<td>' + f.name + '</td><td>' + f.color + '</td><td>' + f.count + ' шт.</td>';
    tbody.appendChild(row);
  });

  document.querySelector('#product').hidden = false;
}

// схожі букети: та сама категорія, без поточного, не більше 4
function showSimilar(current, list) {
  let similar = list.filter(function (b) {
    return b.id != current.id;
  }).slice(0, 4);

  if (similar.length == 0) {
    return;
  }
  let box = document.querySelector('#similar');
  similar.forEach(function (b) {
    box.appendChild(makeCard(b));
  });
  document.querySelector('#similar-block').hidden = false;
}

function showError(text) {
  document.querySelector('#error-text').textContent = text;
  document.querySelector('#error').hidden = false;
}

async function loadBouquet() {
  let id = new URLSearchParams(window.location.search).get('id') || 'rozheva-mriia';

  try {
    let response = await fetch('/api/bouquets/' + encodeURIComponent(id));
    let data = await response.json();
    if (!response.ok) {
      throw new Error(data.error);
    }
    showBouquet(data);

    let similarResponse = await fetch('/api/bouquets?category=' + encodeURIComponent(data.category));
    showSimilar(data, await similarResponse.json());
  } catch (err) {
    showError(err instanceof TypeError ? 'Сервер не відповідає. Спробуйте пізніше.' : err.message);
  } finally {
    document.querySelector('#loading').hidden = true;
  }
}

// ---------- кількість і кошик ----------

// кількість не може бути меншою за 1 і більшою за 20
function setQty(value) {
  if (isNaN(value) || value < 1) {
    value = 1;
  }
  if (value > 20) {
    value = 20;
  }
  qtyInput.value = value;
}

minusBtn.addEventListener('click', function () {
  setQty(Number(qtyInput.value) - 1);
});

plusBtn.addEventListener('click', function () {
  setQty(Number(qtyInput.value) + 1);
});

// якщо ввели число руками - теж перевіряємо
qtyInput.addEventListener('change', function () {
  setQty(Number(qtyInput.value));
});

let timer = null;

addBtn.addEventListener('click', function () {
  let name = document.querySelector('#b-name').textContent;
  let price = parsePrice(document.querySelector('#b-price').textContent);
  let qty = Number(qtyInput.value);

  addToCart(name, price, qty);

  // показуємо повідомлення на 2 секунди
  addedText.textContent = 'Додано в кошик: ' + qty + ' шт.';
  clearTimeout(timer);
  timer = setTimeout(function () {
    addedText.textContent = '';
  }, 2000);
});

loadBouquet();
