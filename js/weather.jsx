// Bloomelle - погода для доставки (React)
// дані беремо з відкритого API Open-Meteo, ключ для нього не потрібен

const { useState, useEffect } = React;

const CITIES = [
  { name: 'Київ', lat: 50.45, lon: 30.52 },
  { name: 'Ірпінь', lat: 50.52, lon: 30.25 },
  { name: 'Бровари', lat: 50.51, lon: 30.79 },
  { name: 'Бориспіль', lat: 50.35, lon: 30.95 },
  { name: 'Вишневе', lat: 50.39, lon: 30.37 },
];

const DAY_NAMES = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

// код погоди з Open-Meteo -> іконка і текст
function weatherInfo(code) {
  if (code == 0) return { icon: '☀️', text: 'Ясно' };
  if (code <= 3) return { icon: '⛅', text: 'Хмарно' };
  if (code <= 48) return { icon: '🌫️', text: 'Туман' };
  if (code <= 67) return { icon: '🌧️', text: 'Дощ' };
  if (code <= 77) return { icon: '❄️', text: 'Сніг' };
  if (code <= 82) return { icon: '🌦️', text: 'Злива' };
  if (code <= 86) return { icon: '🌨️', text: 'Снігопад' };
  return { icon: '⛈️', text: 'Гроза' };
}

// порада: квіти бояться морозу, тому дивимось насамперед на мінімальну температуру
function deliveryAdvice(day) {
  if (day.min <= -10) return 'Сильний мороз - краще перенести доставку';
  if (day.min < 0) return 'Мороз - упакуємо букет у кілька шарів';
  if (day.rain >= 70) return 'Ймовірні опади - краще замовити на ранок';
  return 'Гарний день для доставки';
}

// найкращий день: найтепліша ніч і найменше опадів
function findBestDay(days) {
  let best = 0;
  for (let i = 1; i < days.length; i++) {
    let score = days[i].min - days[i].rain / 10;
    let bestScore = days[best].min - days[best].rain / 10;
    if (score > bestScore) {
      best = i;
    }
  }
  return best;
}

function DayCard(props) {
  const day = props.day;
  const info = weatherInfo(day.code);
  const date = new Date(day.date);

  return (
    <article className={props.isBest ? 'day best' : 'day'}>
      <p className="gray">{DAY_NAMES[date.getDay()]}, {date.getDate()}.{date.getMonth() + 1}</p>
      <p className="day-icon">{info.icon}</p>
      <p>{info.text}</p>
      <p className="day-temp">{day.max}° / {day.min}°</p>
      <p className="gray">Опади: {day.rain}%</p>
      <p className="day-advice">{deliveryAdvice(day)}</p>
      {props.isBest && <p className="best-label">Найкращий день</p>}
    </article>
  );
}

function Weather() {
  const [cityIndex, setCityIndex] = useState(0);
  const [days, setDays] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function loadWeather() {
    const city = CITIES[cityIndex];
    setLoading(true);
    setError('');

    const url = 'https://api.open-meteo.com/v1/forecast' +
      '?latitude=' + city.lat +
      '&longitude=' + city.lon +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
      '&timezone=Europe%2FKyiv&forecast_days=5';

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Сервер погоди відповів з помилкою ' + response.status);
      }
      const data = await response.json();

      // API повертає окремі масиви, збираємо з них масив днів
      const list = data.daily.time.map(function (date, i) {
        return {
          date: date,
          code: data.daily.weather_code[i],
          max: Math.round(data.daily.temperature_2m_max[i]),
          min: Math.round(data.daily.temperature_2m_min[i]),
          rain: data.daily.precipitation_probability_max[i],
        };
      });
      setDays(list);
    } catch (err) {
      setDays([]);
      // TypeError - це коли запит взагалі не дійшов (немає інтернету)
      if (err instanceof TypeError) {
        setError("Немає з'єднання з сервером погоди. Перевірте інтернет.");
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }

  // завантажуємо погоду при відкритті сторінки і щоразу, коли змінюється місто
  useEffect(function () {
    loadWeather();
  }, [cityIndex]);

  const best = days.length > 0 ? findBestDay(days) : -1;

  return (
    <div>
      <div className="weather-controls">
        <select
          value={cityIndex}
          disabled={loading}
          onChange={function (e) { setCityIndex(Number(e.target.value)); }}
        >
          {CITIES.map(function (city, i) {
            return <option key={city.name} value={i}>{city.name}</option>;
          })}
        </select>
        <button className="btn btn-outline" type="button" disabled={loading} onClick={loadWeather}>
          {loading ? 'Завантаження...' : 'Оновити'}
        </button>
      </div>

      {error != '' && (
        <div className="error-box">
          <p>{error}</p>
          <button className="btn" type="button" onClick={loadWeather}>Спробувати ще раз</button>
        </div>
      )}

      <div className={loading ? 'days loading' : 'days'}>
        {days.map(function (day, i) {
          return <DayCard key={day.date} day={day} isBest={i == best} />;
        })}
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<Weather />);
