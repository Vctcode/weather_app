'use strict';

// ── Day names for forecast rows ──
const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

// ── WMO code → label, emoji, animation class ──
const WMO_CODES = {
  0:  { label: 'Clear Sky',    emoji: '☀',  animClass: 'anim-sunny'  },
  1:  { label: 'Partly Cloudy', emoji: '⛅', animClass: 'anim-cloudy' },
  2:  { label: 'Partly Cloudy', emoji: '⛅', animClass: 'anim-cloudy' },
  3:  { label: 'Partly Cloudy', emoji: '⛅', animClass: 'anim-cloudy' },
  45: { label: 'Foggy',        emoji: '🌫', animClass: 'anim-fog'    },
  48: { label: 'Foggy',        emoji: '🌫', animClass: 'anim-fog'    },
  51: { label: 'Drizzle',      emoji: '🌦', animClass: 'anim-rain'   },
  53: { label: 'Drizzle',      emoji: '🌦', animClass: 'anim-rain'   },
  55: { label: 'Drizzle',      emoji: '🌦', animClass: 'anim-rain'   },
  61: { label: 'Rain',         emoji: '🌧', animClass: 'anim-rain'   },
  63: { label: 'Rain',         emoji: '🌧', animClass: 'anim-rain'   },
  65: { label: 'Rain',         emoji: '🌧', animClass: 'anim-rain'   },
  71: { label: 'Snow',         emoji: '❄',  animClass: 'anim-snow'   },
  73: { label: 'Snow',         emoji: '❄',  animClass: 'anim-snow'   },
  75: { label: 'Snow',         emoji: '❄',  animClass: 'anim-snow'   },
  80: { label: 'Rain Showers', emoji: '🌦', animClass: 'anim-rain'   },
  81: { label: 'Rain Showers', emoji: '🌦', animClass: 'anim-rain'   },
  82: { label: 'Rain Showers', emoji: '🌦', animClass: 'anim-rain'   },
  95: { label: 'Thunderstorm', emoji: '⛈', animClass: 'anim-storm'  },
};

// ── App state (cached after fetch, reused for unit toggle) ──
const state = {
  weatherData: null,
  cityName:    '',
  country:     '',
  unit:        'C',
};

// ── Helpers ──

function toF(c) { return Math.round(c * 9 / 5 + 32); }

function formatTemp(celsius) {
  if (state.unit === 'F') return `${toF(celsius)}°F`;
  return `${Math.round(celsius)}°C`;
}

function getUVLabel(uv) {
  if (uv <= 2)  return 'Low';
  if (uv <= 5)  return 'Moderate';
  if (uv <= 7)  return 'High';
  if (uv <= 10) return 'Very High';
  return 'Extreme';
}

function showLoading() {
  document.getElementById('content').innerHTML = `
    <div class="loading">
      <div class="spinner"></div>
      <span>Fetching weather…</span>
    </div>`;
}

// ── getCoordinates: city name → lat/lon ──
async function getCoordinates(city) {
  const url = 'https://geocoding-api.open-meteo.com/v1/search'
    + `?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Geocoding failed (HTTP ${res.status})`);

  const data = await res.json();
  if (!data.results?.length) {
    throw new Error(`City "${city}" not found. Check the spelling and try again.`);
  }

  const { latitude, longitude, name, country } = data.results[0];
  return { latitude, longitude, name, country };
}

// ── getWeather: lat/lon → current + 5-day forecast ──
async function getWeather(lat, lon) {
  const url = 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${lat}&longitude=${lon}`
    + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max'
    + '&timezone=auto&forecast_days=6';

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather fetch failed (HTTP ${res.status})`);
  return res.json();
}

// ── getWeatherDescription: WMO code → label / emoji / animClass ──
function getWeatherDescription(code) {
  return WMO_CODES[code] || { label: 'Unknown', emoji: '🌡', animClass: 'anim-cloudy' };
}

// ── displayCurrentWeather: renders hero + stats ──
function displayCurrentWeather(data, cityName, country) {
  const cur = data.current;
  const tempC    = cur.temperature_2m;
  const feelsC   = cur.apparent_temperature;
  const humidity = cur.relative_humidity_2m;
  const wind     = Math.round(cur.wind_speed_10m);
  const uv       = Math.round(data.daily.uv_index_max[0]);
  const { label, emoji, animClass } = getWeatherDescription(cur.weather_code);
  const toggleLabel = state.unit === 'C' ? '°F' : '°C';

  document.getElementById('content').innerHTML = `
    <div class="hero">
      <button class="toggle" id="toggle" aria-label="Switch temperature unit">${toggleLabel}</button>
      <div class="icon ${animClass}" role="img" aria-label="${label}">${emoji}</div>
      <div class="city">${cityName}, ${country}</div>
      <div class="temp" id="temp">${formatTemp(tempC)}</div>
      <div class="desc">${label} &nbsp;·&nbsp; Feels like ${formatTemp(feelsC)}</div>
    </div>

    <div class="stats">
      <div class="stat">
        <span class="label">Humidity</span>
        <span class="value">${humidity}%</span>
      </div>
      <div class="stat">
        <span class="label">Wind</span>
        <span class="value">${wind} km/h</span>
      </div>
      <div class="stat">
        <span class="label">UV Index</span>
        <span class="value">${getUVLabel(uv)}</span>
      </div>
    </div>

    <div class="forecast">
      <div class="fc-head">5-DAY FORECAST</div>
      <div id="fc-rows"></div>
    </div>`;

  document.getElementById('toggle').addEventListener('click', handleUnitToggle);
}

// ── displayForecast: renders 5 forecast rows ──
function displayForecast(daily) {
  const container = document.getElementById('fc-rows');
  if (!container) return;

  let html = '';
  for (let i = 0; i < 5; i++) {
    const day   = i === 0 ? 'Today' : DAY_NAMES[new Date(daily.time[i]).getDay()];
    const { emoji } = getWeatherDescription(daily.weather_code[i]);
    const hi = state.unit === 'F' ? `${toF(daily.temperature_2m_max[i])}°` : `${Math.round(daily.temperature_2m_max[i])}°`;
    const lo = state.unit === 'F' ? `${toF(daily.temperature_2m_min[i])}°` : `${Math.round(daily.temperature_2m_min[i])}°`;

    html += `
      <div class="fc-row">
        <span class="fc-day">${day}</span>
        <span class="fc-icon" role="img">${emoji}</span>
        <div class="fc-temps">
          <span class="fc-hi">${hi}</span>
          <span class="fc-lo">${lo}</span>
        </div>
      </div>`;
  }

  container.innerHTML = html;
}

// ── showError: red error banner ──
function showError(message) {
  document.getElementById('content').innerHTML = `
    <div class="error">
      <span class="err-icon">⚠️</span>
      <span>${message}</span>
    </div>`;
}

// ── handleSearch: main search pipeline ──
async function handleSearch() {
  const input = document.getElementById('city-input');
  const city  = input.value.trim();

  if (!city) {
    showError('Please enter a city name to search.');
    return;
  }

  showLoading();

  try {
    const { latitude, longitude, name, country } = await getCoordinates(city);
    const weatherData = await getWeather(latitude, longitude);

    state.weatherData = weatherData;
    state.cityName    = name;
    state.country     = country;

    displayCurrentWeather(weatherData, name, country);
    displayForecast(weatherData.daily);
    saveToHistory(name);
  } catch (err) {
    showError(err.message);
  }
}

// ── Geolocation: detect user's city on load ──
function tryGeolocation() {
  if (!navigator.geolocation) { loadDefaultCity(); return; }

  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      try {
        const rev = await fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coords.latitude}&longitude=${coords.longitude}&localityLanguage=en`
        );
        const place = await rev.json();
        const city  = place.city || place.locality || place.principalSubdivision || 'Lagos';
        document.getElementById('city-input').value = city;
        await handleSearch();
      } catch {
        loadDefaultCity();
      }
    },
    () => loadDefaultCity(),
    { timeout: 8000 }
  );
}

function loadDefaultCity() {
  document.getElementById('city-input').value = 'Lagos';
  handleSearch();
}

// ── Unit toggle: flip °C ↔ °F without refetching ──
function handleUnitToggle() {
  state.unit = state.unit === 'C' ? 'F' : 'C';
  if (state.weatherData) {
    displayCurrentWeather(state.weatherData, state.cityName, state.country);
    displayForecast(state.weatherData.daily);
  }
}

// ── Search history (localStorage) ──
const HISTORY_KEY = 'weatherApp_history';
const HISTORY_MAX = 5;

function saveToHistory(cityName) {
  let history = loadHistory().filter(c => c.toLowerCase() !== cityName.toLowerCase());
  history.unshift(cityName);
  if (history.length > HISTORY_MAX) history = history.slice(0, HISTORY_MAX);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistoryChips(history);
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function renderHistoryChips(history) {
  const bar = document.getElementById('hist');
  if (!bar) return;

  if (!history.length) { bar.innerHTML = ''; return; }

  bar.innerHTML = history
    .map(city => `<button class="chip" data-city="${city}">${city}</button>`)
    .join('');

  bar.querySelectorAll('.chip').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('city-input').value = btn.dataset.city;
      handleSearch();
    });
  });
}

// ── Init ──
document.getElementById('search-form').addEventListener('submit', e => {
  e.preventDefault();
  handleSearch();
});

renderHistoryChips(loadHistory());
tryGeolocation();