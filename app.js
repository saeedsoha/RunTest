'use strict';
const $ = id => document.getElementById(id);
const format = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
let points = [], visible = [], mode = 'spread', selected = -1;
const value = point => mode === 'spread' ? (point.two - point.ten) * 100 : point[mode];
const titles = { spread: 'اختلاف بازده دوساله منهای ده‌ساله', two: 'بازده اوراق دوساله', ten: 'بازده اوراق ده‌ساله' };
const dateLabel = date => new Date(date + 'T12:00:00Z').toLocaleDateString('fa-IR', { year: 'numeric', month: 'short', day: 'numeric' });
function draw() {
  const cutoff = new Date(points.at(-1).date + 'T00:00:00Z');
  if ($('range').value !== 'all') cutoff.setUTCMonth(cutoff.getUTCMonth() - Number($('range').value));
  visible = points.filter(point => $('range').value === 'all' || point.date >= cutoff.toISOString().slice(0, 10));
  const values = visible.map(value);
  let low = Math.min(...values), high = Math.max(...values);
  const padding = Math.max((high - low) * 0.15, mode === 'spread' ? 5 : 0.1);
  low -= padding; high += padding;
  const start = Date.parse(visible[0].date), end = Date.parse(visible.at(-1).date);
  const x = point => 26 + (Date.parse(point.date) - start) / (end - start || 1) * 874;
  const y = v => 24 + (high - v) / (high - low) * 300;
  let markup = '';
  for (let i = 0; i <= 4; i++) {
    const v = low + (high - low) * i / 4, yy = y(v);
    markup += `<line x1="26" y1="${yy}" x2="900" y2="${yy}" stroke="#263347"/><text x="920" y="${yy + 5}">${format.format(v)}</text>`;
  }
  if (low < 0 && high > 0) markup += `<line x1="26" y1="${y(0)}" x2="900" y2="${y(0)}" stroke="#7a8fa3" stroke-dasharray="5 5"/>`;
  const path = visible.map((point, i) => `${i ? 'L' : 'M'}${x(point)},${y(value(point))}`).join(' ');
  markup += `<defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#64d8b0" stop-opacity=".22"/><stop offset="1" stop-color="#64d8b0" stop-opacity="0"/></linearGradient></defs><path d="${path} L${x(visible.at(-1))},324 L26,324 Z" fill="url(#fill)"/><path d="${path}" fill="none" stroke="#7de6c3" stroke-width="2.5"/>`;
  for (let i = 0; i < 4; i++) {
    const point = visible[Math.round((visible.length - 1) * i / 3)];
    markup += `<text x="${x(point)}" y="362" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}">${dateLabel(point.date)}</text>`;
  }
  markup += '<line id="cursor" y1="24" y2="324" stroke="#b5e5d5" stroke-dasharray="4 4" visibility="hidden"/>';
  $('plot').innerHTML = markup;
  $('chart-title').textContent = titles[mode];
  $('unit').textContent = mode === 'spread' ? 'واحد پایه' : 'درصد';
  $('tooltip').hidden = true;
  selected = -1;
}
function inspect(index) {
  selected = Math.max(0, Math.min(visible.length - 1, index));
  const point = visible[selected];
  $('tooltip').textContent = `${dateLabel(point.date)} · ${format.format(value(point))} ${mode === 'spread' ? 'واحد پایه' : 'درصد'}`;
  $('tooltip').hidden = false;
  const x = 26 + (Date.parse(point.date) - Date.parse(visible[0].date)) / (Date.parse(visible.at(-1).date) - Date.parse(visible[0].date) || 1) * 874;
  const cursor = $('cursor');
  cursor.setAttribute('x1', x); cursor.setAttribute('x2', x); cursor.setAttribute('visibility', 'visible');
}
async function load() {
  $('refresh').disabled = true;
  $('status').textContent = 'در حال دریافت داده‌ها…';
  try {
    const response = await fetch('./data.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    if (!Array.isArray(data.points) || !data.points.length || data.points.some(p => !/^\d{4}-\d{2}-\d{2}$/.test(p.date) || !Number.isFinite(p.two) || !Number.isFinite(p.ten))) throw new Error('Invalid observations');
    points = data.points.sort((a, b) => a.date.localeCompare(b.date));
    const latest = points.at(-1);
    $('spread').textContent = format.format((latest.two - latest.ten) * 100);
    $('two').textContent = format.format(latest.two) + '٪';
    $('ten').textContent = format.format(latest.ten) + '٪';
    $('observation').textContent = 'آخرین مشاهده، ' + dateLabel(latest.date);
    const age = (Date.now() - Date.parse(latest.date + 'T00:00:00Z')) / 86400000;
    $('status').textContent = age > 7 ? 'دادهٔ موجود بیش از هفت روز قدمت دارد. وضعیت به‌روزرسانی منبع را بررسی کنید.' : 'داده‌های روزانه · دوساله منهای ده‌ساله';
    draw();
  } catch (error) {
    $('status').textContent = points.length ? 'تازه‌سازی انجام نشد. آخرین دادهٔ دریافت‌شده نمایش داده می‌شود.' : 'دریافت داده انجام نشد. اتصال را بررسی و دوباره تلاش کنید.';
  } finally { $('refresh').disabled = false; }
}
document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => {
  mode = button.dataset.mode;
  document.querySelectorAll('[data-mode]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  if (points.length) draw();
}));
$('range').addEventListener('change', () => { if (points.length) draw(); });
$('refresh').addEventListener('click', load);
$('chart').addEventListener('pointermove', event => {
  if (!visible.length) return;
  const rect = $('plot').getBoundingClientRect();
  const fraction = Math.max(0, Math.min(1, ((event.clientX - rect.left) / rect.width * 1000 - 26) / 874));
  const target = Date.parse(visible[0].date) + fraction * (Date.parse(visible.at(-1).date) - Date.parse(visible[0].date));
  const index = visible.findIndex(point => Date.parse(point.date) >= target);
  inspect(index < 0 ? visible.length - 1 : index);
});
$('chart').addEventListener('pointerleave', () => { $('tooltip').hidden = true; if ($('cursor')) $('cursor').setAttribute('visibility', 'hidden'); });
$('chart').addEventListener('keydown', event => {
  if (!visible.length || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  inspect(selected < 0 ? visible.length - 1 : selected + (event.key === 'ArrowRight' ? 1 : -1));
});
load();
setInterval(load, 15 * 60 * 1000);
