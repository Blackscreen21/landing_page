/* ---------- Empfehlungen: Rückfahrt + häufigste Anschlussverbindung aus connections.csv ---------- */
extendT({
  de:{rec_title:'Empfehlungen für dich', rec_return:'Rückfahrt', rec_popular:'Beliebt ab', rec_hint:'Basierend auf den häufigsten Verbindungen (Beispieldaten).'},
  en:{rec_title:'Recommended for you', rec_return:'Return trip', rec_popular:'Popular from', rec_hint:'Based on the most common connections (sample data).'}
});

let connections = null;                       // {origin: [{to, n}, ...]} absteigend sortiert
fetch('connections.csv').then(r => r.ok ? r.text() : Promise.reject())
  .then(txt => {
    connections = {};
    txt.trim().split(/\r?\n/).slice(1).forEach(line => {
      const [o, d, n] = line.split(',');
      (connections[o] = connections[o] || []).push({to: d, n: +n});
    });
    Object.values(connections).forEach(a => a.sort((x, y) => y.n - x.n));
  })
  .catch(() => { connections = null; });      // z. B. file:// → nur Rückfahrt empfehlen

function canonical(name){                      // "wien" → "Wien Hbf"
  const n = name.trim().toLowerCase();
  if (!connections || n.length < 3) return name.trim();
  return Object.keys(connections).find(s => s.toLowerCase() === n)
      || Object.keys(connections).find(s => s.toLowerCase().startsWith(n))
      || name.trim();
}

let lastRec = null;
function recommend(from, to){                  // 1. Rückfahrt, 2. häufigste Strecke ab dem Ziel
  const recs = [{type:'return', from:to, to:from}];
  const next = ((connections || {})[to] || []).find(c => c.to !== from && c.to !== to);
  if (next) recs.push({type:'popular', from:to, to:next.to});
  return recs;
}

function renderRecs(){
  const box = $('recs'), panel = $('recs-panel');
  if (!lastRec){ panel.hidden = true; return; }
  box.textContent = '';
  lastRec.forEach(r => {
    const chip = document.createElement('div'); chip.className = 'chip';
    const b = document.createElement('button'); b.type = 'button';
    const s = document.createElement('small');
    s.textContent = r.type === 'return' ? T[lang].rec_return : T[lang].rec_popular + ' ' + r.from;
    b.append(s, r.from + ' › ' + r.to);
    b.onclick = () => {
      track('recommendation_click', {rec_type: r.type});     // keine Stationsnamen (Datensparsamkeit)
      $('from').value = r.from; $('to').value = r.to;
      $('search-form').requestSubmit();
    };
    chip.appendChild(b); box.appendChild(chip);
  });
  panel.hidden = false;
}

$('search-form').addEventListener('submit', () => {
  const f = $('from').value.trim(), t = $('to').value.trim();
  if (!f || !t) return;
  const from = canonical(f), to = canonical(t);
  lastRec = recommend(from, to);
  renderRecs();
  track('recommendation_shown', {count: lastRec.length});
});

const prevOnLang = window.onLang;
window.onLang = () => { if (prevOnLang) prevOnLang(); renderRecs(); };
