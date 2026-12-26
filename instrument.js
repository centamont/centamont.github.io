// © Centamont. Not open source: centamont.com/terms.html. Built from _src/instrument.js by tools/version.py: edit the source, not this file.
const cmWords = ({
es: {
planner: 'https://centamont.com/es/planificador.html?',
and: 'y',
salute: 'Estimados socios:', sign: 'Saludos cordiales,', ps: 'P. D. ',
asks: { where: 'el barrio', units: 'el número de residencias', area: 'la zona', mkt: 'su mercado', niche: 'su especialidad', name: 'su nombre', company: 'el nombre de su empresa', email: 'su correo electrónico', msg: 'su mensaje' },
of: ', de ', plan: 'Mi plan: ',
ask: (l) => 'Complete primero ' + l + ', para que los socios sepan quién les escribe y por qué.',
subject: { dev: 'Desarrollador', buy: 'Cliente privado', adv: 'Asesor', msg: 'Mensaje' },
residences: (n) => n + (n === '1' ? ' residencia' : ' residencias'),
copied: ['Su carta está abierta en su correo, dirigida a ', '. Si no se abrió nada, también está copiada: péguela en un mensaje nuevo a esa dirección. Un socio le responderá personalmente para concertar una primera conversación.'],
launchIn: (m, y) => 'en ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][m - 1] + ' de ' + y,
notCopied: ['Su carta está abierta en su correo, dirigida a ', '. Si no se abrió nada, copie la carta de abajo y envíela a esa dirección.'],
badEmail: 'Revise su correo electrónico, para que un socio pueda responderle.', sending: 'Enviando su carta…',
sent: 'Su carta ya está con los socios. Un socio le responderá personalmente para concertar una primera conversación.',
notSent: ['No se pudo enviar la carta desde aquí. ', 'Ábrala en su correo', ', dirigida a office@centamont.com, o cópiela de abajo.'],
},
pt: {
planner: 'https://centamont.com/pt/planejador.html?',
and: 'e',
salute: 'Prezados sócios,', sign: 'Atenciosamente,',
asks: { where: 'o bairro', units: 'o número de residências', area: 'a região', mkt: 'o seu mercado', niche: 'o seu foco', name: 'o seu nome', company: 'o nome da sua empresa', email: 'o seu e-mail', msg: 'a sua mensagem' },
of: ', ', plan: 'Meu plano: ',
ask: (l) => 'Preencha primeiro ' + l + ', para que os sócios saibam quem está escrevendo e por quê.',
subject: { dev: 'Incorporadora', buy: 'Cliente privado', adv: 'Consultor', msg: 'Mensagem' },
residences: (n) => n + (n === '1' ? ' residência' : ' residências'),
copied: ['Sua carta está aberta no seu e-mail, endereçada a ', '. Se nada abriu, ela também foi copiada: cole-a em uma nova mensagem para esse endereço. Um sócio responderá pessoalmente para marcar uma primeira conversa.'],
launchIn: (m, y) => 'em ' + ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][m - 1] + ' de ' + y,
notCopied: ['Sua carta está aberta no seu e-mail, endereçada a ', '. Se nada abriu, copie a carta abaixo e envie-a para esse endereço.'],
badEmail: 'Confira o seu e-mail, para que um sócio possa responder.', sending: 'Enviando sua carta…',
sent: 'Sua carta já está com os sócios. Um sócio responderá pessoalmente para marcar uma primeira conversa.',
notSent: ['Não foi possível enviar a carta daqui. ', 'Abra-a no seu e-mail', ', endereçada a office@centamont.com, ou copie-a abaixo.'],
},
})[(document.documentElement.lang || 'en').slice(0, 2)] || {};
const cmSay = (k, en, ...a) => { const v = k in cmWords ? cmWords[k] : en; return typeof v === 'function' ? v(...a) : v; };
document.addEventListener('DOMContentLoaded', function () {
const form = document.getElementById('letter');
if (form) {
const note = document.getElementById('letterNote');
const paras = [...form.querySelectorAll('.body')];
let mark = () => {};
const show = () => { const v = form.querySelector('input[name="as"]:checked').value; paras.forEach((p) => { p.hidden = p.dataset.for !== v; }); form.querySelectorAll('.sign [data-for]').forEach((e) => { e.hidden = e.dataset.for !== v; }); const post = form.querySelector('p.ps'); if (post) post.hidden = v === 'msg'; if (reminding) { reminding = ''; note.textContent = ''; form.querySelectorAll('.sheet input, .sheet textarea').forEach((i) => { i.classList.remove('miss'); i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }); } mark(); };
let reminding = '';
const signed = () => [...form.querySelectorAll('.sign input')].filter((i) => !i.closest('[hidden]'));
let planUrl = '';
let launchAt = '';
const as = form.querySelector('fieldset.as'), first = paras[0];
let wrap = null, dim = null, placed = null, turn = 0;
if (first && paras.every((p) => p.parentNode === first.parentNode)) { wrap = document.createElement('div'); wrap.className = 'bodies'; first.before(wrap); paras.forEach((p) => wrap.appendChild(p)); }
const place = (still, force) => {
const c = dim && form.querySelector('input[name="as"]:checked'), lab = c && c.closest('label');
if (!lab || (lab === placed && !force)) return;
placed = lab;
const o = dim.getBoundingClientRect(), t = new DOMMatrixReadOnly(getComputedStyle(dim).transform), r = lab.getBoundingClientRect(), x = o.left - t.m41, y = o.top - t.m42;
if (still) dim.classList.add('still');
dim.style.setProperty('--dx', r.left - x + 'px'); dim.style.setProperty('--dy', r.bottom - y - 3 + 'px'); dim.style.setProperty('--dw', r.width + 'px');
if (still) { void dim.offsetWidth; dim.classList.remove('still'); }
};
if (as && !as.hidden) {
const line = () => {
dim = document.createElement('span'); dim.className = 'dim'; dim.setAttribute('aria-hidden', 'true'); as.appendChild(dim); as.classList.add('dimmed');
mark = () => place(true); place(true, true);
addEventListener('resize', () => place(true, true));
if (document.fonts) document.fonts.ready.then(() => place(true, true));
};
if ('IntersectionObserver' in window) new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); line(); } }, { rootMargin: '100% 0px' }).observe(as); else line();
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
const then = (el, prop, ms, fn) => {
const t = turn, go = () => { if (t === turn) fn(); };
const a = el.getAnimations ? el.getAnimations().filter((x) => x.transitionProperty === prop) : null;
if (!a) setTimeout(go, ms); else if (!a.length) go(); else Promise.all(a.map((x) => x.finished)).then(go, go);
};
const soft = () => {
const v = form.querySelector('input[name="as"]:checked').value, from = paras.find((p) => !p.hidden), to = paras.find((p) => p.dataset.for === v);
if (!calm()) place(false);
turn++; paras.forEach((p) => p.classList.remove('out', 'pre'));
if (wrap) { wrap.classList.remove('moving'); wrap.style.height = ''; }
if (!wrap || !from || !to || from === to || calm()) { show(); return; }
wrap.style.height = wrap.offsetHeight + 'px'; wrap.classList.add('moving');
from.classList.add('out');
then(from, 'opacity', 120, () => {
from.classList.remove('out'); show();
to.classList.add('pre'); const h = to.offsetHeight;
wrap.style.height = h + 'px'; to.classList.remove('pre');
then(wrap, 'height', 260, () => { wrap.classList.remove('moving'); wrap.style.height = ''; });
});
};
form.querySelectorAll('input[name="as"]').forEach((r) => r.addEventListener('change', soft));
show(); addEventListener('pageshow', show);
const preset = (v) => { const r = ['dev', 'buy', 'adv', 'msg'].includes(v) && form.querySelector('input[name="as"][value="' + v + '"]'); if (!r) return; r.checked = true; show(); };
try {
const q = new URLSearchParams(location.search), v = q.get('as');
if (v) {
preset(v); q.delete('as');
const word = /^(?!.*(\d{5,}|[\p{L}\p{N}-]\.\p{L}{2,}))(?!(\D*\d){7})[\p{L}\p{M}\p{N} .,'’&()/-]{1,60}$/u;
if (v === 'dev') [['units', /^\d{1,4}$/], ['where', word]].forEach(([k, ok]) => { const t = (q.get(k) || '').trim(), i = form.elements[k]; if (i && ok.test(t)) i.value = t; q.delete(k); });
if (v === 'dev' && q.get('plan')) {
const from = new URLSearchParams(q.get('plan')), keep = new URLSearchParams();
['u', 'f', 'p', 'c', 'l', 'd', 'g', 'b'].forEach((k) => { const t = from.get(k); if (t && /^-?\d{1,4}(\.\d{1,2})?$/.test(t)) keep.set(k, t); });
if (/^\d{4}-(0[1-9]|1[0-2])$/.test(from.get('s') || '')) { keep.set('s', from.get('s')); launchAt = from.get('s'); }
['n', 'w'].forEach((k) => { const t = (from.get(k) || '').trim(); if (t && word.test(t)) keep.set(k, t); });
if (keep.has('u')) planUrl = cmSay('planner', 'https://centamont.com/planner.html?') + keep;
}
q.delete('plan');
history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
}
} catch (e) {}
const devp = paras.find((x) => x.dataset.for === 'dev');
if (planUrl && devp) {
const r = document.createElement('span'), a = document.createElement('a');
r.className = 'plan-ref'; a.className = 'ul'; a.href = planUrl; a.textContent = planUrl.replace(/^https:\/\//, '');
r.append(cmSay('plan', 'My plan: '), a); devp.append(' ', r);
}
const whenSel = form.elements.when;
if (launchAt && whenSel) {
const [y, m] = launchAt.split('-').map(Number);
const o = new Option(cmSay('launchIn', (mm, yy) => 'in ' + ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][mm - 1] + ' ' + yy, m, y));
whenSel.add(o); o.selected = true;
}
document.querySelectorAll('a[data-as]').forEach((a) => a.addEventListener('click', () => preset(a.dataset.as)));
form.querySelectorAll('.sheet input').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); }));
const native = window.CSS && CSS.supports('field-sizing', 'content');
const shrink = (i) => { i.style.fontSize = ''; for (let k = 1; k <= 5 && i.scrollWidth > i.clientWidth + 1; k++) i.style.fontSize = 1 - k * 0.05 + 'em'; };
const fields = form.querySelectorAll('.sheet input');
fields.forEach((i) => { const fit = () => { if (i.classList.contains('miss')) { i.classList.remove('miss'); i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); remind(); } if (!native) i.style.width = Math.min(Math.max(i.placeholder.length, i.value.length, 3) + 1, 26) + 'ch'; if (i.value) shrink(i); else i.style.fontSize = ''; }; i.addEventListener('input', fit); fit(); });
let rz = 0; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => fields.forEach((i) => { if (i.value) shrink(i); })); });
form.querySelectorAll('.sheet select').forEach((s) => { const fit = () => { if (native) return; s.style.width = s.options[s.selectedIndex].text.length * 0.42 + 1.5 + 'em'; }; s.addEventListener('change', fit); fit(); });
const ps = form.elements.ps, msg = form.elements.msg;
[ps, msg].forEach((f) => { if (!f) return; const grow = () => { f.style.height = 'auto'; f.style.height = f.scrollHeight + 'px'; }; f.addEventListener('input', grow); addEventListener('resize', grow); grow(); });
if (msg) msg.addEventListener('input', () => { if (msg.classList.contains('miss')) { msg.classList.remove('miss'); msg.removeAttribute('aria-invalid'); msg.removeAttribute('aria-describedby'); remind(); } });
const text = () => {
const p0 = paras.find((x) => !x.hidden);
if (p0.dataset.for === 'msg') { const name = form.querySelector('input[name="name"]').value.trim(); return cmSay('salute', 'Dear partners,') + '\n\n' + msg.value.trim() + '\n\n' + cmSay('sign', 'With regards,') + '\n' + name; }
const p = p0, c = p.cloneNode(true), src = [...p.querySelectorAll('input, select')];
p.querySelectorAll('[data-opt]').forEach((o, k) => { if (![...o.querySelectorAll('input')].some((i) => i.value.trim())) c.querySelectorAll('[data-opt]')[k].dataset.drop = ''; });
c.querySelectorAll('input, select').forEach((f, k) => { f.replaceWith(document.createTextNode(src[k].value.trim() || '…')); });
const req = [...c.querySelectorAll('[data-req]')].map((o) => o.textContent.replace(/\s+/g, ' ').trim()).join(' ');
c.querySelectorAll('[data-drop], [data-req], .plan-ref').forEach((o) => o.remove());
const name = form.querySelector('input[name="name"]').value.trim(), co = signed().find((i) => i.name === 'company'), of = co && co.value.trim();
let body = c.textContent.replace(/\s+/g, ' ').trim();
if (!/[.!?…]$/.test(body)) body += '.';
if (req) body += ' ' + req;
const plan = p.querySelector('.plan-ref') ? '\n\n' + cmSay('plan', 'My plan: ') + planUrl : '';
const post = ps ? ps.value.trim() : '';
return cmSay('salute', 'Dear partners,') + '\n\n' + body + plan + '\n\n' + cmSay('sign', 'With regards,') + '\n' + (name || '') + (of ? cmSay('of', ' of ') + of : '') + (post ? '\n\n' + cmSay('ps', 'P.S. ') + post : '');
};
const box = document.getElementById('letterCopy'), area = document.getElementById('letterText');
const subject = () => {
const v = form.querySelector('input[name="as"]:checked').value, val = (k) => { const i = form.elements[k]; return i && i.value ? i.value.trim() : ''; };
const name = val('name'), co = signed().find((i) => i.name === 'company'), of = co && co.value.trim();
const role = (cmWords.subject || { dev: 'Developer', buy: 'Private client', adv: 'Advisor', msg: 'Message' })[v];
const units = val('units'), about = v === 'dev' ? [val('where'), units && cmSay('residences', (n) => n + (n === '1' ? ' residence' : ' residences'), units)].filter(Boolean).join(', ') : v === 'msg' ? '' : val(v === 'buy' ? 'area' : 'mkt');
return role + ': ' + name + (of ? cmSay('of', ' of ') + of : '') + (about ? ' · ' + about : '');
};
const say = (...parts) => { note.textContent = ''; requestAnimationFrame(() => { note.replaceChildren(...parts); }); };
const asks = cmWords.asks || { where: 'the neighborhood', units: 'the number of residences', area: 'the area', mkt: 'your market', niche: 'your focus', name: 'your name', company: 'your company', email: 'your email', msg: 'your message' };
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ' + cmSay('and', 'and') + ' ' + a[a.length - 1]);
const ask = (empty) => cmSay('ask', (l) => 'Fill in ' + l + ' first, so the partners know who is writing and why.', list(empty.map((i) => asks[i.name] || i.getAttribute('aria-label').toLowerCase())));
function remind() {
if (!reminding) return;
const left = [...paras.find((x) => !x.hidden).querySelectorAll('input, textarea'), ...signed()].filter((i) => i.classList.contains('miss'));
const t = left.length ? ask(left) : '';
if (t !== reminding) { reminding = t; note.textContent = t; }
}
const syncCopy = (t) => {
const a = document.createElement('textarea'), was = document.activeElement;
a.value = t; a.readOnly = true; a.style.position = 'fixed'; a.style.top = '0'; a.style.left = '0'; a.style.opacity = '0'; a.style.fontSize = '16px';
document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length);
let ok = false;
try { ok = document.execCommand('copy'); } catch (err) {}
a.remove(); if (was && was.focus) was.focus();
return ok;
};
const trap = document.createElement('input');
trap.type = 'text'; trap.name = '_gotcha'; trap.tabIndex = -1; trap.autocomplete = 'off';
const pit = document.createElement('div');
pit.setAttribute('aria-hidden', 'true');
pit.style.cssText = 'position:absolute;left:-10000px;top:auto;width:1px;height:1px;overflow:hidden';
pit.appendChild(trap); form.appendChild(pit);
let busy = false;
form.addEventListener('submit', (e) => {
e.preventDefault();
if (busy) return;
if (trap.value) { busy = true; box.hidden = true; say(cmSay('sent', 'Your letter is with the partners. A partner will reply personally to arrange a first conversation.')); return; }
const p = paras.find((x) => !x.hidden);
const empty = [...p.querySelectorAll('input, textarea'), ...signed()].filter((i) => !i.value.trim() && !i.closest('[data-opt]'));
if (empty.length) {
empty.forEach((i) => { i.classList.add('miss'); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'letterNote'); });
empty[0].focus({ preventScroll: true });
reminding = ask(empty); say(reminding);
requestAnimationFrame(() => { const lo = note.getBoundingClientRect().bottom + 16 - innerHeight, hi = empty[0].getBoundingClientRect().top - 76, d = Math.min(Math.max(0, lo), hi); if (d) scrollBy(0, d); });
return;
}
const mail = signed().find((i) => i.name === 'email');
if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.value.trim())) {
mail.classList.add('miss'); mail.setAttribute('aria-invalid', 'true'); mail.setAttribute('aria-describedby', 'letterNote');
mail.focus(); reminding = cmSay('badEmail', 'Check your email address, so a partner can write back.'); say(reminding);
return;
}
reminding = '';
if (window.cmCount) window.cmCount('letter' + location.pathname);
const to = 'office@centamont.com', t = text();
const url = 'mailto:' + to + '?subject=' + encodeURIComponent(subject()) + '&body=' + encodeURIComponent(t);
const seen = () => requestAnimationFrame(() => { const d = note.getBoundingClientRect().bottom + 24 - innerHeight; if (d > 0) scrollBy({ top: d, behavior: calm() ? 'auto' : 'smooth' }); });
if (form.dataset.send && mail && window.fetch) {
busy = true; box.hidden = true; say(cmSay('sending', 'Sending your letter…'));
const field = (k) => { const i = signed().find((x) => x.name === k); return i ? i.value.trim() : ''; };
fetch(form.dataset.send, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: mail.value.trim(), name: field('name'), company: field('company'), _subject: subject(), message: t, page: location.pathname, _gotcha: trap.value }), signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined })
.then((r) => { if (!r.ok) throw new Error(r.status); })
.then(() => { say(cmSay('sent', 'Your letter is with the partners. A partner will reply personally to arrange a first conversation.')); seen(); setTimeout(() => { busy = false; }, 4000); },
() => {
busy = false; area.value = t; box.hidden = false;
const [a, l, b] = cmSay('notSent', ['The letter could not be sent from here. ', 'Open it in your email', ', addressed to office@centamont.com, or copy it below.']);
const link = document.createElement('a'); link.className = 'ul'; link.href = url; link.textContent = l;
say(a, link, b); seen();
});
return;
}
let copying;
if (syncCopy(t)) copying = Promise.resolve();
else if (navigator.clipboard && navigator.clipboard.writeText) {
try { copying = navigator.clipboard.writeText(t); } catch (err) { copying = Promise.reject(err); }
} else copying = Promise.reject(new Error('copy'));
location.href = url;
busy = true; setTimeout(() => { busy = false; }, 1200);
const link = () => { const a = document.createElement('a'); a.className = 'ul'; a.href = url; a.textContent = to; return a; };
const go = (copied) => {
box.hidden = copied; if (!copied) { area.value = t; area.focus(); area.select(); }
const [a, b] = copied ? cmSay('copied', ['Your letter is open in your email, addressed to ', '. If nothing opened, it is copied too: paste it into a new message to that address. A partner will reply personally to arrange a first conversation.']) : cmSay('notCopied', ['Your letter is open in your email, addressed to ', '. If nothing opened, copy the letter below and send it to that address.']);
say(a, link(), b);
if (copied) seen();
};
copying.then(() => go(true), () => go(false));
});
form.classList.add('ready');
}
});
