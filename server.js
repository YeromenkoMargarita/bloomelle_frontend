// Bloomelle - сервер на Node.js без сторонніх бібліотек (тільки вбудовані модулі)
// користувачі й сесії зберігаються в хмарній базі Supabase, сервер звертається до неї через її REST API
// запуск на своєму комп'ютері: npm run dev (бере ключі з файлу .env), потім відкрити http://localhost:3000

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000; // хостинг (Render) сам передає порт
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.log('Не задані SUPABASE_URL і SUPABASE_KEY. Створіть файл .env (зразок у .env.example) і запустіть npm run dev');
  process.exit(1);
}

const BOUQUETS = require('./bouquets.json');
const SESSION_DAYS = 7; // скільки днів живе вхід

// ---------- дані для генератора букетів ----------
// ціна за одну квітку
const FLOWERS = [
  { name: 'Троянда', colors: ['ніжна', 'яскрава', 'біла'], price: 75 },
  { name: 'Півонія', colors: ['ніжна', 'біла'], price: 150 },
  { name: 'Тюльпан', colors: ['ніжна', 'яскрава', 'біла'], price: 45 },
  { name: 'Гвоздика', colors: ['ніжна', 'яскрава', 'зимова'], price: 40 },
  { name: 'Альстромерія', colors: ['ніжна', 'яскрава'], price: 55 },
  { name: 'Гербера', colors: ['яскрава'], price: 60 },
  { name: 'Калла', colors: ['біла'], price: 120 },
  { name: 'Еустома', colors: ['ніжна', 'біла'], price: 90 },
  { name: 'Амариліс', colors: ['зимова', 'яскрава'], price: 140 },
  { name: 'Ялиця (гілка)', colors: ['зимова'], price: 35 },
  { name: 'Евкаліпт', colors: ['ніжна', 'біла', 'зимова'], price: 30 },
];

const OCCASIONS = {
  birthday: 'День народження',
  date: 'Побачення',
  newyear: 'Новий рік',
  justbecause: 'Просто так',
};

const NAMES = ['Світанок', 'Хмаринка', 'Зоряний пил', 'Комета', 'Місячне сяйво', 'Туманність', "Сузір'я", 'Полярна зірка'];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// "компонент", що генерує дані: складає букет з квітів потрібної палітри в межах бюджету
function generateBouquet(color, budget) {
  let suitable = FLOWERS.filter(function (f) {
    return f.colors.includes(color);
  });
  // перемішуємо і беремо 2-3 різні квітки
  suitable.sort(function () { return Math.random() - 0.5; });
  let chosen = suitable.slice(0, randomInt(2, 3));

  let flowers = [];
  let total = 150; // упаковка і стрічка
  let share = (budget - 150) / chosen.length; // скільки грошей припадає на кожен вид квітів

  chosen.forEach(function (f) {
    // беремо 70-100% від своєї частки, щоб варіанти трохи відрізнялись
    let count = Math.floor(share * (0.7 + Math.random() * 0.3) / f.price);
    if (count < 1) count = 1;
    if (count > 25) count = 25;
    if (total + count * f.price <= budget) {
      flowers.push({ name: f.name, count: count, price: f.price });
      total += count * f.price;
    }
  });

  return {
    id: crypto.randomUUID().slice(0, 8),
    name: NAMES[randomInt(0, NAMES.length - 1)],
    flowers: flowers,
    total: total,
  };
}

// ---------- база даних (Supabase) ----------
// Supabase сам дає REST API до кожної таблиці:
//   GET    /rest/v1/users?email=eq.a@b.com  - знайти
//   POST   /rest/v1/users                   - додати
//   DELETE /rest/v1/sessions?token=eq.abc   - видалити
async function db(method, table, query, body) {
  let url = SUPABASE_URL + '/rest/v1/' + table;
  if (query) {
    url += '?' + new URLSearchParams(query);
  }

  let response = await fetch(url, {
    method: method,
    headers: {
      apikey: SUPABASE_KEY, // секретний ключ (sb_secret_...), тому працює тільки на сервері
      'Content-Type': 'application/json',
      Prefer: 'return=representation', // щоб після POST база повернула доданий рядок
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  let text = await response.text();
  let data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    let error = new Error('Помилка бази даних: ' + (data && data.message));
    error.code = data && data.code; // наприклад 23505 - такий запис уже є
    throw error;
  }
  return data;
}

// пароль не зберігаємо, тільки хеш із "сіллю"
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

// порівняння хешів за однаковий час, щоб не можна було підбирати пароль по швидкості відповіді
function sameHash(a, b) {
  return a.length == b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function getCookie(req, name) {
  let cookies = (req.headers.cookie || '').split(';');
  for (let c of cookies) {
    let parts = c.trim().split('=');
    if (parts[0] == name) {
      return parts[1];
    }
  }
  return null;
}

// хто зараз увійшов: шукаємо сесію за токеном з cookie, а потім користувача
async function currentUser(req) {
  let token = getCookie(req, 'session');
  if (!token) {
    return null;
  }

  let sessions = await db('GET', 'sessions', {
    token: 'eq.' + token,
    expires_at: 'gt.' + new Date().toISOString(), // тільки ті, що ще не закінчились
  });
  if (sessions.length == 0) {
    return null;
  }

  let users = await db('GET', 'users', { email: 'eq.' + sessions[0].email });
  return users[0] || null;
}

// те, що можна показувати на сайті (без солі й хешу)
function publicUser(user) {
  return { name: user.name, email: user.email, created: user.created_at };
}

// ті самі перевірки, що й у формі на сайті (клієнту довіряти не можна)
function validateUser(data, isRegister) {
  let errors = {};
  if (isRegister && (typeof data.name != 'string' || data.name.trim().length < 2)) {
    errors.name = "Вкажіть ім'я (мінімум 2 літери)";
  }
  if (typeof data.email != 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
    errors.email = 'Некоректний email';
  }
  if (typeof data.password != 'string' || data.password.length < 6 || !/\d/.test(data.password)) {
    errors.password = 'Пароль: мінімум 6 символів і хоча б одна цифра';
  }
  return errors;
}

// перевірка замовлення: ім'я, телефон і вміст кошика
function validateOrder(data) {
  let errors = {};
  if (typeof data.name != 'string' || data.name.trim().length < 2) {
    errors.name = "Вкажіть ім'я (мінімум 2 літери)";
  }
  // підходить 0671234567, +380671234567, 067 123 45 67 тощо
  if (typeof data.phone != 'string' || !/^(\+?38)?0\d{9}$/.test(data.phone.replace(/[\s()-]/g, ''))) {
    errors.phone = 'Введіть телефон у форматі 067 123 45 67';
  }
  if (!Array.isArray(data.items) || data.items.length == 0 || data.items.length > 50) {
    errors.items = 'Кошик порожній';
  } else {
    let bad = data.items.some(function (item) {
      return !item || typeof item.name != 'string' || item.name.length == 0 || item.name.length > 200 ||
        !Number.isInteger(item.price) || item.price <= 0 || item.price > 100000 ||
        !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99;
    });
    if (bad) {
      errors.items = 'У кошику некоректні товари';
    }
  }
  return errors;
}

// ---------- допоміжні функції ----------
function sendJson(res, status, data, headers) {
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, headers || {}));
  res.end(JSON.stringify(data));
}

// читаємо тіло POST-запиту і перетворюємо з JSON в об'єкт
function readBody(req) {
  return new Promise(function (resolve) {
    let body = '';
    req.on('data', function (chunk) {
      body += chunk;
    });
    req.on('end', function () {
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        resolve({});
      }
    });
  });
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jsx': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// папки, файли з яких можна віддавати браузеру
const PUBLIC_FOLDERS = ['css', 'js', 'img'];

function send404(res) {
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<h1>404</h1><p>Сторінку не знайдено. <a href="/">На головну</a></p>');
}

// звичайні файли сайту (html, css, картинки)
function sendFile(res, urlPath) {
  if (urlPath == '/') {
    urlPath = '/index.html';
  }

  let filePath;
  try {
    filePath = path.join(__dirname, decodeURIComponent(urlPath));
  } catch (e) {
    return send404(res); // кривий %-код в адресі
  }

  // віддаємо тільки .html з кореня і файли з css/, js/, img/
  // (server.js, .env, bouquets.json браузеру напряму не потрібні)
  let relative = path.relative(__dirname, filePath);
  let parts = relative.split(path.sep);
  let isPage = parts.length == 1 && path.extname(relative) == '.html';
  let isAsset = parts.length > 1 && PUBLIC_FOLDERS.includes(parts[0]);
  if (!isPage && !isAsset) {
    return send404(res);
  }

  fs.readFile(filePath, function (err, content) {
    if (err) {
      return send404(res);
    }
    let type = TYPES[path.extname(filePath)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(content);
  });
}

// ---------- роутинг ----------
async function handleApi(req, res, url) {
  // GET /api/bouquets -> усі букети (можна ?category=Новорічні)
  if (req.method == 'GET' && url.pathname == '/api/bouquets') {
    let category = url.searchParams.get('category');
    let list = BOUQUETS.filter(function (b) {
      return !category || b.category == category;
    });
    return sendJson(res, 200, list);
  }

  // GET /api/bouquets/rozheva-mriia -> один букет
  let match = url.pathname.match(/^\/api\/bouquets\/([a-z0-9-]+)$/);
  if (req.method == 'GET' && match) {
    let bouquet = BOUQUETS.find(function (b) { return b.id == match[1]; });
    if (!bouquet) {
      return sendJson(res, 404, { error: 'Такого букета немає' });
    }
    return sendJson(res, 200, bouquet);
  }

  // GET /api/generate?occasion=birthday&color=ніжна&budget=1500 -> три варіанти букета
  if (req.method == 'GET' && url.pathname == '/api/generate') {
    let occasion = url.searchParams.get('occasion');
    let color = url.searchParams.get('color');
    let budget = Number(url.searchParams.get('budget'));

    if (!OCCASIONS[occasion]) {
      return sendJson(res, 400, { error: 'Невідомий привід' });
    }
    if (!FLOWERS.some(function (f) { return f.colors.includes(color); })) {
      return sendJson(res, 400, { error: 'Невідома палітра' });
    }
    if (isNaN(budget) || budget < 500 || budget > 5000) {
      return sendJson(res, 400, { error: 'Бюджет має бути від 500 до 5000 грн' });
    }

    let variants = [];
    for (let i = 0; i < 3; i++) {
      variants.push(generateBouquet(color, budget));
    }
    return sendJson(res, 200, { occasion: OCCASIONS[occasion], color: color, budget: budget, variants: variants });
  }

  // POST /api/register {name, email, password}
  if (req.method == 'POST' && url.pathname == '/api/register') {
    let data = await readBody(req);
    let errors = validateUser(data, true);
    if (Object.keys(errors).length > 0) {
      return sendJson(res, 400, { errors: errors });
    }

    let salt = crypto.randomBytes(16).toString('hex');
    try {
      await db('POST', 'users', null, {
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        salt: salt,
        hash: hashPassword(data.password, salt),
      });
    } catch (err) {
      // email у таблиці унікальний, тому база сама не дасть зареєструватись двічі
      if (err.code == '23505') {
        return sendJson(res, 409, { errors: { email: 'Користувач з таким email вже існує' } });
      }
      throw err;
    }
    return sendJson(res, 201, { message: 'Реєстрація успішна' });
  }

  // POST /api/login {email, password} -> створюємо сесію і ставимо cookie з її токеном
  if (req.method == 'POST' && url.pathname == '/api/login') {
    let data = await readBody(req);
    let email = typeof data.email == 'string' ? data.email.trim().toLowerCase() : '';
    let password = typeof data.password == 'string' ? data.password : '';

    let users = email ? await db('GET', 'users', { email: 'eq.' + email }) : [];
    let user = users[0];
    if (!user || !sameHash(hashPassword(password, user.salt), user.hash)) {
      return sendJson(res, 401, { error: 'Невірний email або пароль' });
    }

    let token = crypto.randomBytes(24).toString('hex');
    let expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    await db('POST', 'sessions', null, { token: token, email: user.email, expires_at: expires.toISOString() });

    return sendJson(res, 200, publicUser(user), {
      'Set-Cookie': 'session=' + token + '; HttpOnly; Path=/; SameSite=Lax; Max-Age=' + SESSION_DAYS * 24 * 60 * 60,
    });
  }

  // GET /api/me -> хто зараз увійшов (user: null, якщо ніхто)
  if (req.method == 'GET' && url.pathname == '/api/me') {
    let user = await currentUser(req);
    return sendJson(res, 200, { user: user ? publicUser(user) : null });
  }

  // POST /api/logout -> видаляємо сесію з бази і cookie з браузера
  if (req.method == 'POST' && url.pathname == '/api/logout') {
    let token = getCookie(req, 'session');
    if (token) {
      await db('DELETE', 'sessions', { token: 'eq.' + token });
    }
    return sendJson(res, 200, { message: 'Ви вийшли' },
      { 'Set-Cookie': 'session=; HttpOnly; Path=/; Max-Age=0' });
  }

  // POST /api/orders {name, phone, items: [{name, price, qty}]} -> зберігаємо замовлення в базі
  if (req.method == 'POST' && url.pathname == '/api/orders') {
    let data = await readBody(req);
    let errors = validateOrder(data);
    if (Object.keys(errors).length > 0) {
      return sendJson(res, 400, { errors: errors });
    }

    // з товарів беремо тільки потрібні поля, а загальну суму рахуємо тут, а не беремо готову з браузера
    let items = data.items.map(function (item) {
      return { name: item.name, price: item.price, qty: item.qty };
    });
    let total = 0;
    items.forEach(function (item) {
      total += item.price * item.qty;
    });

    // якщо покупець увійшов у кабінет, прив'язуємо замовлення до його email
    let user = await currentUser(req);

    let saved = await db('POST', 'orders', null, {
      name: data.name.trim(),
      phone: data.phone.trim(),
      email: user ? user.email : null,
      items: items,
      total: total,
    });
    return sendJson(res, 201, { id: saved[0].id, total: total });
  }

  sendJson(res, 404, { error: 'Такого запиту немає' });
}

const server = http.createServer(function (req, res) {
  let url = new URL(req.url, 'http://localhost');
  console.log(req.method, url.pathname);

  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch(function (err) {
      console.log(err);
      sendJson(res, 500, { error: 'Помилка сервера' });
    });
  } else {
    sendFile(res, url.pathname);
  }
});

server.listen(PORT, function () {
  console.log('Bloomelle працює: http://localhost:' + PORT);
});
