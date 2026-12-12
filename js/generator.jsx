// Bloomelle - генератор букетів (React)
// варіанти букетів генерує наш сервер (server.js), сторінка отримує їх через /api/generate
// роутинг зроблений через адресу після # :
//   #/                               - форма
//   #/result/birthday/ніжна/1500     - результат для цих параметрів
//   все інше                         - "сторінку не знайдено"

const { useState, useEffect } = React;

const OCCASIONS = [
  { value: 'birthday', label: 'День народження' },
  { value: 'date', label: 'Побачення' },
  { value: 'newyear', label: 'Новий рік' },
  { value: 'justbecause', label: 'Просто так' },
];

const PALETTES = ['ніжна', 'яскрава', 'біла', 'зимова'];

// поточний маршрут = частина адреси після #
function useRoute() {
  const [route, setRoute] = useState(window.location.hash.slice(1) || '/');

  useEffect(function () {
    function onHashChange() {
      setRoute(window.location.hash.slice(1) || '/');
    }
    window.addEventListener('hashchange', onHashChange);
    return function () {
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  return decodeURIComponent(route);
}

function GeneratorForm() {
  const [occasion, setOccasion] = useState('birthday');
  const [color, setColor] = useState('ніжна');
  const [budget, setBudget] = useState(1500);

  function handleSubmit(e) {
    e.preventDefault();
    // просто змінюємо адресу - далі спрацює роутинг і відкриється сторінка результату
    window.location.hash = '/result/' + occasion + '/' + color + '/' + budget;
  }

  return (
    <form className="generator-form" onSubmit={handleSubmit}>
      <p>
        <label htmlFor="occasion">Привід</label><br />
        <select id="occasion" value={occasion} onChange={function (e) { setOccasion(e.target.value); }}>
          {OCCASIONS.map(function (o) {
            return <option key={o.value} value={o.value}>{o.label}</option>;
          })}
        </select>
      </p>

      <p>Палітра</p>
      <div className="palettes">
        {PALETTES.map(function (p) {
          return (
            <label key={p} className={color == p ? 'palette active' : 'palette'}>
              <input type="radio" name="color" value={p} checked={color == p}
                onChange={function () { setColor(p); }} />
              {p}
            </label>
          );
        })}
      </div>

      <p>
        <label htmlFor="budget">Бюджет: {formatPrice(budget)}</label><br />
        <input id="budget" type="range" min="500" max="5000" step="100" value={budget}
          onChange={function (e) { setBudget(Number(e.target.value)); }} />
      </p>

      <button className="btn" type="submit">Згенерувати букети</button>
    </form>
  );
}

function VariantCard(props) {
  const v = props.variant;
  const [added, setAdded] = useState(false);

  function handleAdd() {
    addToCart('Букет «' + v.name + '» (' + v.id + ')', v.total, 1); // функція з cart.js
    setAdded(true);
  }

  return (
    <article className="variant">
      <h3>Букет «{v.name}»</h3>
      <ul>
        {v.flowers.map(function (f) {
          return <li key={f.name}>{f.name} - {f.count} шт.</li>;
        })}
        <li className="gray">упаковка - 150 грн</li>
      </ul>
      <p className="price">{formatPrice(v.total)}</p>
      <button className="btn" type="button" onClick={handleAdd} disabled={added}>
        {added ? 'Додано ✓' : 'В кошик'}
      </button>
    </article>
  );
}

// цей компонент отримує дані з нашого API
function Result(props) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const url = '/api/generate?occasion=' + props.occasion +
        '&color=' + encodeURIComponent(props.color) + '&budget=' + props.budget;
      const response = await fetch(url);
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error);
      }
      setData(json);
    } catch (err) {
      setData(null);
      setError(err instanceof TypeError ? 'Сервер не відповідає. Чи запущений server.js?' : err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(function () {
    load();
  }, [props.occasion, props.color, props.budget]);

  return (
    <div>
      <p><a href="#/">← Змінити параметри</a></p>

      {loading && <p className="gray">Підбираємо квіти...</p>}

      {error != '' && (
        <div className="error-box">
          <p>{error}</p>
          <a className="btn" href="#/">Назад до форми</a>
        </div>
      )}

      {data && (
        <div className={loading ? 'loading' : ''}>
          <p className="gray">{data.occasion}, палітра «{data.color}», до {formatPrice(data.budget)}</p>
          <div className="variants">
            {data.variants.map(function (v) {
              return <VariantCard key={v.id} variant={v} />;
            })}
          </div>
          <button className="btn btn-outline" type="button" onClick={load} disabled={loading}>
            Інші варіанти
          </button>
        </div>
      )}
    </div>
  );
}

function NotFound() {
  return (
    <div>
      <p>Такої сторінки немає.</p>
      <a className="btn" href="#/">До генератора</a>
    </div>
  );
}

function App() {
  const route = useRoute();
  const parts = route.split('/'); // "/result/birthday/ніжна/1500" -> ["", "result", "birthday", "ніжна", "1500"]

  let page;
  if (route == '/') {
    page = <GeneratorForm />;
  } else if (parts[1] == 'result' && parts.length == 5) {
    page = <Result occasion={parts[2]} color={parts[3]} budget={parts[4]} />;
  } else {
    page = <NotFound />;
  }

  return page;
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
