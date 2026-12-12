// Bloomelle - вхід, реєстрація і кабінет (React)
// дані користувачів зберігає сервер (server.js), сторінка спілкується з ним через REST API:
//   POST /api/register, POST /api/login, GET /api/me, POST /api/logout

const { useState, useEffect } = React;

// перевірка полів (сервер перевіряє те саме ще раз)
function validate(form, mode) {
  let errors = {};
  if (mode == 'register' && form.name.trim().length < 2) {
    errors.name = "Вкажіть ім'я (мінімум 2 літери)";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Введіть email у форматі name@mail.com';
  }
  if (form.password.length < 6) {
    errors.password = 'Мінімум 6 символів';
  } else if (!/\d/.test(form.password)) {
    errors.password = 'Додайте хоча б одну цифру';
  }
  if (mode == 'register' && form.password2 != form.password) {
    errors.password2 = 'Паролі не збігаються';
  }
  return errors;
}

// надійність пароля для підказки під полем
function passwordStrength(password) {
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/\d/.test(password)) score++;
  if (/[A-ZА-ЯІЇЄ]/.test(password)) score++;
  if (/[^A-Za-zА-Яа-яІіЇїЄє0-9]/.test(password)) score++;

  if (score <= 2) return { text: 'слабкий', className: 'weak' };
  if (score <= 3) return { text: 'середній', className: 'medium' };
  return { text: 'надійний', className: 'strong' };
}

function AuthForm(props) {
  const [mode, setMode] = useState('login'); // 'login' або 'register'
  const [form, setForm] = useState({ name: '', email: '', password: '', password2: '' });
  const [touched, setTouched] = useState({}); // поля, з якими користувач уже працював
  const [serverError, setServerError] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const errors = validate(form, mode);

  function change(e) {
    setForm(Object.assign({}, form, { [e.target.name]: e.target.value }));
    setServerError('');
  }

  function blur(e) {
    setTouched(Object.assign({}, touched, { [e.target.name]: true }));
  }

  function switchMode(newMode) {
    setMode(newMode);
    setTouched({});
    setServerError('');
    setMessage('');
  }

  // помилку показуємо тільки після того, як користувач вийшов з поля або натиснув кнопку
  function fieldError(name) {
    if (touched[name] && errors[name]) {
      return <span className="error">{errors[name]}</span>;
    }
    return <span className="error"></span>;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, password2: true });
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSending(true);
    setServerError('');
    try {
      const response = await fetch('/api/' + mode, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (!response.ok) {
        // помилка від сервера: або загальна, або по конкретних полях
        setServerError(data.error || Object.values(data.errors).join('. '));
        return;
      }

      if (mode == 'register') {
        switchMode('login');
        setMessage('Акаунт створено! Тепер увійдіть.');
        setForm(Object.assign({}, form, { password: '', password2: '' }));
      } else {
        props.onLogin(data);
      }
    } catch (err) {
      setServerError('Сервер не відповідає. Спробуйте пізніше.');
    } finally {
      setSending(false);
    }
  }

  const strength = passwordStrength(form.password);

  return (
    <div className="auth">
      <div className="tabs">
        <button type="button" className={mode == 'login' ? 'tab active' : 'tab'} onClick={function () { switchMode('login'); }}>
          Вхід
        </button>
        <button type="button" className={mode == 'register' ? 'tab active' : 'tab'} onClick={function () { switchMode('register'); }}>
          Реєстрація
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        {mode == 'register' && (
          <p>
            <label htmlFor="name">Ім'я</label><br />
            <input id="name" name="name" type="text" value={form.name} onChange={change} onBlur={blur}
              className={touched.name && errors.name ? 'invalid' : ''} />
            {fieldError('name')}
          </p>
        )}

        <p>
          <label htmlFor="email">Email</label><br />
          <input id="email" name="email" type="email" value={form.email} onChange={change} onBlur={blur}
            className={touched.email && errors.email ? 'invalid' : ''} />
          {fieldError('email')}
        </p>

        <p>
          <label htmlFor="password">Пароль</label><br />
          <input id="password" name="password" type="password" value={form.password} onChange={change} onBlur={blur}
            className={touched.password && errors.password ? 'invalid' : ''} />
          {mode == 'register' && form.password != '' && (
            <span className={'strength ' + strength.className}>Пароль {strength.text}</span>
          )}
          {fieldError('password')}
        </p>

        {mode == 'register' && (
          <p>
            <label htmlFor="password2">Повторіть пароль</label><br />
            <input id="password2" name="password2" type="password" value={form.password2} onChange={change} onBlur={blur}
              className={touched.password2 && errors.password2 ? 'invalid' : ''} />
            {fieldError('password2')}
          </p>
        )}

        {serverError != '' && <p className="error">{serverError}</p>}
        {message != '' && <p className="success">{message}</p>}

        <button className="btn" type="submit" disabled={sending}>
          {sending ? 'Зачекайте...' : (mode == 'login' ? 'Увійти' : 'Зареєструватися')}
        </button>
      </form>
    </div>
  );
}

function Cabinet(props) {
  const user = props.user;
  const date = new Date(user.created).toLocaleDateString('uk-UA');

  return (
    <div className="cabinet">
      <h2>Привіт, {user.name}!</h2>
      <p className="gray">{user.email}</p>
      <p>З нами з {date}</p>
      <p><a href="catalog.html">Перейти до каталогу</a></p>
      <button className="btn btn-outline" type="button" onClick={props.onLogout}>Вийти</button>
    </div>
  );
}

function Account() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  // при відкритті сторінки питаємо сервер, чи користувач уже увійшов (cookie з сесією)
  useEffect(function () {
    fetch('/api/me')
      .then(function (response) {
        return response.json();
      })
      .then(function (data) {
        setUser(data.user);
      })
      .catch(function () {
        setUser(null);
      })
      .finally(function () {
        setChecking(false);
      });
  }, []);

  async function logout() {
    await fetch('/api/logout', { method: 'POST' });
    setUser(null);
  }

  if (checking) {
    return <p className="gray">Завантаження...</p>;
  }
  if (user) {
    return <Cabinet user={user} onLogout={logout} />;
  }
  return <AuthForm onLogin={setUser} />;
}

ReactDOM.createRoot(document.getElementById('root')).render(<Account />);
