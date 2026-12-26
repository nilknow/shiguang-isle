// 开发用：物品联系表。preview.html?cat=flower | ?ids=a,b | ?all=1 | &plate=1（显示占地）| &cols=8
import './items/index';
import { allItems, itemThumb, geoStats, itemGeo, itemGeoLevel } from './items/catalog';
import type { ItemCat } from './items/types';
import { getThumbRenderer } from './gfx/thumb';

const q = new URLSearchParams(location.search);
const bar = document.getElementById('bar') as HTMLDivElement;
const grid = document.getElementById('grid') as HTMLDivElement;
const cat = q.get('cat') as ItemCat | null;
const ids = q.get('ids')?.split(',').filter(Boolean);
const cols = +(q.get('cols') ?? 0);
if (cols) grid.style.setProperty('--cw', Math.floor((innerWidth - 28 - (cols - 1) * 10) / cols) + 'px');
const plate = q.has('plate');
// 追加：&lv=2 / &lv=3 时渲染功能建筑的对应等级升级外观（itemGeoLevel），并显示该等级顶点数
const lv = +(q.get('lv') ?? 0);
const geoOf = (id: string) => (lv > 0 ? itemGeoLevel(id, lv) : itemGeo(id));
const statsOf = (id: string) => {
  if (lv <= 0) return geoStats(id);
  const g = itemGeoLevel(id, lv);
  return { verts: g.main.attributes.position.count, glow: g.glow ? g.glow.attributes.position.count : 0 };
};

let items = allItems();
if (cat) items = items.filter((d) => d.cat === cat);
if (ids) items = ids.map((id) => items.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d);
if (q.has('island')) items = items.filter((d) => !d.island || d.island === q.get('island'));

const tr = getThumbRenderer();
let done = 0, bad = 0, verts = 0;
const t0 = performance.now();
for (const d of items) {
  const card = document.createElement('div');
  card.className = 'card';
  const img = new Image();
  let ok = true;
  try {
    img.src = plate || lv > 0 ? tr.render(geoOf(d.id), Math.PI * 0.2, 0.55, d.size) : itemThumb(d.id);
    verts += statsOf(d.id).verts;
    card.dataset.v = String(statsOf(d.id).verts);
  } catch (e) {
    ok = false; bad++;
    console.error('构建失败', d.id, e);
  }
  if (!img.src) { ok = false; bad++; }
  card.classList.toggle('bad', !ok);
  card.appendChild(img);
  const n = document.createElement('div'); n.className = 'n'; n.textContent = d.name + (d.rarity > 1 ? ' ' + '★'.repeat(d.rarity) : '');
  const i = document.createElement('div'); i.className = 'i'; i.textContent = d.id;
  const m = document.createElement('div'); m.className = 'm'; m.textContent = d.size.join('×') + (d.island ? ' · ' + d.island : '') + ' · ' + (card.dataset.v ?? '?') + ' 顶点';
  card.append(n, i, m);
  grid.appendChild(card);
  done++;
}
bar.textContent = `拾光屿 · 物品 ${done} 件 · 失败 ${bad} · 顶点合计 ${verts.toLocaleString()} · 用时 ${Math.round(performance.now() - t0)}ms`;
(window as unknown as { __ready: boolean }).__ready = true;
