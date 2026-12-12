// Bloomelle - фільтри, пошук і сортування в каталозі
// усе працює без перезавантаження сторінки: картки просто ховаються або показуються

let cards = Array.from(document.querySelectorAll('.catalog .card'));
let cardsBox = document.querySelector('.catalog .cards');

let searchInput = document.querySelector('#search');
let checkboxes = document.querySelectorAll('.filter-category');
let priceRange = document.querySelector('#price');
let priceValue = document.querySelector('#price-value');
let sortSelect = document.querySelector('#sort');
let resetBtn = document.querySelector('#reset-btn');
let foundText = document.querySelector('#found');
let emptyText = document.querySelector('#empty');

// правильне закінчення: 1 букет, 3 букети, 17 букетів
function bouquetWord(n) {
  if (n % 10 == 1 && n % 100 != 11) {
    return 'букет';
  }
  if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) {
    return 'букети';
  }
  return 'букетів';
}

function filterCards() {
  let text = searchInput.value.trim().toLowerCase();
  let maxPrice = Number(priceRange.value);

  // які категорії відмічені
  let categories = [];
  checkboxes.forEach(function (box) {
    if (box.checked) {
      categories.push(box.value);
    }
  });

  priceValue.textContent = formatPrice(maxPrice);

  let count = 0;
  cards.forEach(function (card) {
    let name = card.querySelector('h3').textContent.toLowerCase();
    let category = card.querySelector('.category').textContent;
    let price = parsePrice(card.querySelector('.price').textContent);

    let okName = name.includes(text);
    let okCategory = categories.length == 0 || categories.includes(category);
    let okPrice = price <= maxPrice;

    if (okName && okCategory && okPrice) {
      card.style.display = '';
      count++;
    } else {
      card.style.display = 'none';
    }
  });

  foundText.textContent = 'Знайдено ' + count + ' ' + bouquetWord(count);
  emptyText.style.display = count == 0 ? 'block' : 'none';
}

// сортування: переставляємо картки в потрібному порядку
function sortCards() {
  let sorted = cards.slice(); // копія, щоб не зіпсувати початковий порядок

  if (sortSelect.value == 'cheap') {
    sorted.sort(function (a, b) {
      return parsePrice(a.querySelector('.price').textContent) - parsePrice(b.querySelector('.price').textContent);
    });
  } else if (sortSelect.value == 'expensive') {
    sorted.sort(function (a, b) {
      return parsePrice(b.querySelector('.price').textContent) - parsePrice(a.querySelector('.price').textContent);
    });
  }

  // appendChild переносить вже наявний елемент у кінець, тому порядок оновлюється
  sorted.forEach(function (card) {
    cardsBox.appendChild(card);
  });
}

// події: пошук фільтрує одразу під час введення
searchInput.addEventListener('input', filterCards);
priceRange.addEventListener('input', filterCards);
checkboxes.forEach(function (box) {
  box.addEventListener('change', filterCards);
});
sortSelect.addEventListener('change', sortCards);

resetBtn.addEventListener('click', function () {
  searchInput.value = '';
  priceRange.value = priceRange.max;
  checkboxes.forEach(function (box) {
    box.checked = false;
  });
  sortSelect.value = 'default';
  sortCards();
  filterCards();
});

// Enter у полі пошуку не повинен відправляти форму
document.querySelector('.catalog form').addEventListener('submit', function (event) {
  event.preventDefault();
});

filterCards();
