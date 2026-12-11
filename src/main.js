/**
 * Page adapter: reads settings, draws the dashboard into #stage, redraws each minute,
 * and runs the settings panel. The only module that touches the DOM, storage or clock.
 */
import { readConfig, resolveInstant, isKnownTimeZone, DEFAULTS, SAVED_SETTINGS_KEY } from './config.js';
import { orientPage } from './shared/svg.js';
import { formatClock } from './shared/time-zone.js';
import { renderSunPath, sunPathGround } from './sun-path/sun-path-view.js';
import { renderSolarSystem, solarSystemGround } from './solar-system/solar-system-view.js';
import { chooseView } from './dashboard-schedule.js';

const DASHBOARDS = {
  'sun-path': { title: 'Sun Path', render: renderSunPath, ground: sunPathGround },
  'solar-system': { title: 'Solar System', render: renderSolarSystem, ground: solarSystemGround },
};

const stage = document.getElementById('stage');
const form = document.getElementById('cfg');
const field = id => document.getElementById(id);

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_SETTINGS_KEY) || '{}') || {};
  } catch {
    return {}; // unreadable or blocked storage: behave as if nothing was saved
  }
}

let saved = loadSaved();
const currentConfig = () => readConfig(new URLSearchParams(location.search), saved);

function render() {
  const config = currentConfig();
  const now = resolveInstant(config, Date.now());
  const dashboard = DASHBOARDS[chooseView(config, now)];
  const page = orientPage(dashboard.render(config, now), config.rotate);
  stage.setAttribute('font-family', 'Inter, Helvetica, Arial, sans-serif');
  stage.setAttribute('viewBox', page.viewBox);
  stage.innerHTML = page.markup;
  // Bars around the drawing (window not 3:4) match its ground instead of staying white.
  document.body.style.background = dashboard.ground(config);
  document.title = `${dashboard.title} · ${formatClock(now, config.tz)}`;
  // Lets a screenshot service wait for the first complete drawing.
  document.documentElement.dataset.ready = 'true';
}

/* ---------- settings panel ---------- */
function fillForm() {
  const c = currentConfig();
  field('f-lat').value = c.lat;
  field('f-lon').value = c.lon;
  field('f-face').value = c.facing;
  field('f-tz').value = c.tz;
  field('f-t').value = c.t;
  field('f-view').value = c.view;
  field('f-moons').checked = c.moons;
}
function togglePanel() {
  form.classList.toggle('on');
  if (form.classList.contains('on')) fillForm();
}
function store(settings) {
  try {
    if (settings) localStorage.setItem(SAVED_SETTINGS_KEY, JSON.stringify(settings));
    else localStorage.removeItem(SAVED_SETTINGS_KEY);
  } catch {
    // Storage blocked (private mode, kiosk): settings still apply until the page reloads.
  }
}

document.addEventListener('keydown', e => {
  const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
  if ((e.key === 's' || e.key === 'S') && !typing) togglePanel();
  if (e.key === 'Escape') form.classList.remove('on');
});
stage.addEventListener('dblclick', togglePanel);
form.addEventListener('submit', e => {
  e.preventDefault();
  const tz = field('f-tz').value.trim() || DEFAULTS.tz;
  if (!isKnownTimeZone(tz)) {
    field('f-tz').value = 'Unknown zone';
    return;
  }
  saved = { lat: field('f-lat').value.trim(), lon: field('f-lon').value.trim(), facing: field('f-face').value.trim(), tz, t: field('f-t').value.trim(), view: field('f-view').value, moons: field('f-moons').checked };
  store(saved);
  render();
  form.classList.remove('on');
});
field('f-reset').addEventListener('click', () => { saved = {}; store(null); fillForm(); render(); });
field('f-close').addEventListener('click', () => form.classList.remove('on'));

/* ---------- run ---------- */
render();
(document.fonts ? document.fonts.ready : Promise.resolve()).then(render);
const msToNextMinute = () => 60000 - (Date.now() % 60000) + 200;
const tick = () => { render(); setTimeout(tick, msToNextMinute()); };
setTimeout(tick, msToNextMinute());
