// The letter to the partners, on the home page in the developer's voice (private-clients.html carries it in the buyer's,
// and advisors.html in the advisor's). The sales curve that once stood beside it on the home page now lives on in the
// launch planner (planner.js); the home shows the instrument (home.js) in its place.

// The words the letter writes, for the Spanish and Portuguese pages, chosen by the page's lang. English stays in the
// code where each word is used, and is what a page in any other language reads, or a word missing here. An entry is a
// string, or a function given the same figures the English sentence is built from.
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
// a word in the page's language, or the English given: either may be a function, called with the figures that follow
const cmSay = (k, en, ...a) => { const v = k in cmWords ? cmWords[k] : en; return typeof v === 'function' ? v(...a) : v; };

document.addEventListener('DOMContentLoaded', function () {
  // ---- The letter: composed here, opened in the writer's own email, addressed to the office, and sent by the writer.
  // It is copied too, for a browser with no email app to open. Until this script has set it up (or if it never runs),
  // the letter's button is a plain link to the same address (practice.css, .letter.ready).
  // Where the page names a form service to send it through (data-send on the form, written by tools/firm.py from
  // tools/firm.json), the letter is sent from here instead, with the writer's email under the signature to reply to;
  // if that fails, the writer is offered the letter in their own email, and a copy, as before.
  const form = document.getElementById('letter');
  if (form) {
    const note = document.getElementById('letterNote');
    const paras = [...form.querySelectorAll('.body')];
    // (a reminder about the blanks of one letter means nothing once another is chosen: it goes, with its marks)
    let mark = () => {};
    const show = () => { const v = form.querySelector('input[name="as"]:checked').value; paras.forEach((p) => { p.hidden = p.dataset.for !== v; }); form.querySelectorAll('.sign [data-for]').forEach((e) => { e.hidden = e.dataset.for !== v; }); const post = form.querySelector('p.ps'); if (post) post.hidden = v === 'msg'; if (reminding) { reminding = ''; note.textContent = ''; form.querySelectorAll('.sheet input, .sheet textarea').forEach((i) => { i.classList.remove('miss'); i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }); } mark(); };
    let reminding = '';
    // (the name, and for a developer the company, under the letter)
    const signed = () => [...form.querySelectorAll('.sign input')].filter((i) => !i.closest('[hidden]'));
    // A plan carried from the launch planner: its own link, rebuilt here from plain figures only, closes the developer's letter.
    let planUrl = '';
    // and its launch month, which the letter then names in place of a year (the planner's launch is a month: "in November 2026")
    let launchAt = '';
    // Choosing a voice, the letter rewrites itself softly (site.css): the dimension line under the chosen label travels to
    // it (280 ms), the old paragraph goes (120 ms), then the sheet takes the new one's height (240 ms) as it settles in
    // (220 ms). The focus stays on the voice chosen; with motion reduced or paused the change is instant.
    const as = form.querySelector('fieldset.as'), first = paras[0];
    let wrap = null, dim = null, placed = null, turn = 0;
    if (first && paras.every((p) => p.parentNode === first.parentNode)) { wrap = document.createElement('div'); wrap.className = 'bodies'; first.before(wrap); paras.forEach((p) => wrap.appendChild(p)); }
    const place = (still, force) => {
      const c = dim && form.querySelector('input[name="as"]:checked'), lab = c && c.closest('label');
      if (!lab || (lab === placed && !force)) return;
      placed = lab;
      // (measured from the line's own origin, its box less the shift it carries now, even mid-travel: where the legend stands
      // on a row of its own, as on a phone, the fieldset sets its positioned children below it, not at its own top)
      const o = dim.getBoundingClientRect(), t = new DOMMatrixReadOnly(getComputedStyle(dim).transform), r = lab.getBoundingClientRect(), x = o.left - t.m41, y = o.top - t.m42;
      if (still) dim.classList.add('still');
      dim.style.setProperty('--dx', r.left - x + 'px'); dim.style.setProperty('--dy', r.bottom - y - 3 + 'px'); dim.style.setProperty('--dw', r.width + 'px');
      if (still) { void dim.offsetWidth; dim.classList.remove('still'); }
    };
    // (the line is drawn as the letter comes within a screen of view, not while the page starts: until then the chosen
    // label keeps its own bronze rule)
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
    // (each step waits for the one before it to finish, on the page's own animation clock)
    const then = (el, prop, ms, fn) => {
      const t = turn, go = () => { if (t === turn) fn(); };
      const a = el.getAnimations ? el.getAnimations().filter((x) => x.transitionProperty === prop) : null;
      if (!a) setTimeout(go, ms); else if (!a.length) go(); else Promise.all(a.map((x) => x.finished)).then(go, go);
    };
    const soft = () => {
      const v = form.querySelector('input[name="as"]:checked').value, from = paras.find((p) => !p.hidden), to = paras.find((p) => p.dataset.for === v);
      if (!calm()) place(false);
      // (a turn still running finishes at once)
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
    // A link can choose who is writing: ?as=buy from another page, data-as on a link within this one. The menu's "Write to
    // us" asks for ?as=msg, the plain message (name, email and the words themselves), on the home page's letter.
    // (a page whose letter has one voice, the buyer's on private-clients.html, keeps it)
    const preset = (v) => { const r = ['dev', 'buy', 'adv', 'msg'].includes(v) && form.querySelector('input[name="as"][value="' + v + '"]'); if (!r) return; r.checked = true; show(); };
    try {
      const q = new URLSearchParams(location.search), v = q.get('as');
      // (the launch planner's link also carries the building's size and neighborhood into the developer's letter)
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
    // Enter in a blank should not send the letter
    form.querySelectorAll('.sheet input').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); }));
    // inputs grow with what is typed, so the letter reads as prose
    // where the browser can size a field to its text, let it; otherwise estimate
    const native = window.CSS && CSS.supports('field-sizing', 'content');
    // and a value too long for its line (a long name on a narrow phone) sets itself smaller, to three quarters at most,
    // rather than run out of sight
    const shrink = (i) => { i.style.fontSize = ''; for (let k = 1; k <= 5 && i.scrollWidth > i.clientWidth + 1; k++) i.style.fontSize = 1 - k * 0.05 + 'em'; };
    const fields = form.querySelectorAll('.sheet input');
    fields.forEach((i) => { const fit = () => { if (i.classList.contains('miss')) { i.classList.remove('miss'); i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); remind(); } if (!native) i.style.width = Math.min(Math.max(i.placeholder.length, i.value.length, 3) + 1, 26) + 'ch'; if (i.value) shrink(i); else i.style.fontSize = ''; }; i.addEventListener('input', fit); fit(); });
    let rz = 0; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => fields.forEach((i) => { if (i.value) shrink(i); })); });
    form.querySelectorAll('.sheet select').forEach((s) => { const fit = () => { if (native) return; s.style.width = s.options[s.selectedIndex].text.length * 0.42 + 1.5 + 'em'; }; s.addEventListener('change', fit); fit(); });
    // The postscript is the one line the writer fills in freely, for whatever the blanks above do not ask: it starts one
    // line tall and grows with what is written (field-sizing does this where the browser has it; the height here, elsewhere).
    // (the plain message, "Someone else", grows the same way from three lines, and loses its reminder mark once written in)
    const ps = form.elements.ps, msg = form.elements.msg;
    [ps, msg].forEach((f) => { if (!f) return; const grow = () => { f.style.height = 'auto'; f.style.height = f.scrollHeight + 'px'; }; f.addEventListener('input', grow); addEventListener('resize', grow); grow(); });
    if (msg) msg.addEventListener('input', () => { if (msg.classList.contains('miss')) { msg.classList.remove('miss'); msg.removeAttribute('aria-invalid'); msg.removeAttribute('aria-describedby'); remind(); } });
    const text = () => {
      const p0 = paras.find((x) => !x.hidden);
      // the plain message is the writer's own words, kept as written, line breaks and all
      if (p0.dataset.for === 'msg') { const name = form.querySelector('input[name="name"]').value.trim(); return cmSay('salute', 'Dear partners,') + '\n\n' + msg.value.trim() + '\n\n' + cmSay('sign', 'With regards,') + '\n' + name; }
      const p = p0, c = p.cloneNode(true), src = [...p.querySelectorAll('input, select')];
      // an optional clause left blank stays out of the letter
      p.querySelectorAll('[data-opt]').forEach((o, k) => { if (![...o.querySelectorAll('input')].some((i) => i.value.trim())) c.querySelectorAll('[data-opt]')[k].dataset.drop = ''; });
      c.querySelectorAll('input, select').forEach((f, k) => { f.replaceWith(document.createTextNode(src[k].value.trim() || '…')); });
      // (the letter's request, its last sentence, is set back after the paragraph's own full stop)
      const req = [...c.querySelectorAll('[data-req]')].map((o) => o.textContent.replace(/\s+/g, ' ').trim()).join(' ');
      c.querySelectorAll('[data-drop], [data-req], .plan-ref').forEach((o) => o.remove());
      const name = form.querySelector('input[name="name"]').value.trim(), co = signed().find((i) => i.name === 'company'), of = co && co.value.trim();
      // a dropped clause takes its sentence's full stop with it, so put one back
      let body = c.textContent.replace(/\s+/g, ' ').trim();
      if (!/[.!?…]$/.test(body)) body += '.';
      if (req) body += ' ' + req;
      const plan = p.querySelector('.plan-ref') ? '\n\n' + cmSay('plan', 'My plan: ') + planUrl : '';
      // the postscript, where one is written, closes the letter in the writer's own words
      const post = ps ? ps.value.trim() : '';
      return cmSay('salute', 'Dear partners,') + '\n\n' + body + plan + '\n\n' + cmSay('sign', 'With regards,') + '\n' + (name || '') + (of ? cmSay('of', ' of ') + of : '') + (post ? '\n\n' + cmSay('ps', 'P.S. ') + post : '');
    };
    const box = document.getElementById('letterCopy'), area = document.getElementById('letterText');
    // (the subject names who is writing, the writer and what the letter is about, so the office can sort one letter from
    // the next at a glance: "Developer: Jane Doe of Bay Partners · Edgewater, 64 residences", "Private client: Jane Doe ·
    // Palm Beach", "Advisor: Jane Doe · Fort Lauderdale")
    const subject = () => {
      const v = form.querySelector('input[name="as"]:checked').value, val = (k) => { const i = form.elements[k]; return i && i.value ? i.value.trim() : ''; };
      const name = val('name'), co = signed().find((i) => i.name === 'company'), of = co && co.value.trim();
      const role = (cmWords.subject || { dev: 'Developer', buy: 'Private client', adv: 'Advisor', msg: 'Message' })[v];
      const units = val('units'), about = v === 'dev' ? [val('where'), units && cmSay('residences', (n) => n + (n === '1' ? ' residence' : ' residences'), units)].filter(Boolean).join(', ') : v === 'msg' ? '' : val(v === 'buy' ? 'area' : 'mkt');
      return role + ': ' + name + (of ? cmSay('of', ' of ') + of : '') + (about ? ' · ' + about : '');
    };
    // The status note is built from text and, where it names the address, one link: nothing is ever parsed as HTML.
    // It is emptied first and filled on the next frame, so a screen reader announces a repeated message again.
    const say = (...parts) => { note.textContent = ''; requestAnimationFrame(() => { note.replaceChildren(...parts); }); };
    // what each blank asks for, so a reminder can name the ones left empty
    const asks = cmWords.asks || { where: 'the neighborhood', units: 'the number of residences', area: 'the area', mkt: 'your market', niche: 'your focus', name: 'your name', company: 'your company', email: 'your email', msg: 'your message' };
    const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ' + cmSay('and', 'and') + ' ' + a[a.length - 1]);
    const ask = (empty) => cmSay('ask', (l) => 'Fill in ' + l + ' first, so the partners know who is writing and why.', list(empty.map((i) => asks[i.name] || i.getAttribute('aria-label').toLowerCase())));
    // As each named blank is filled, the reminder names only the ones still empty, and goes once none is.
    function remind() {
      if (!reminding) return;
      const left = [...paras.find((x) => !x.hidden).querySelectorAll('input, textarea'), ...signed()].filter((i) => i.classList.contains('miss'));
      const t = left.length ? ask(left) : '';
      if (t !== reminding) { reminding = t; note.textContent = t; }
    }
    // Copy through a selected text field. It finishes inside the click, before anything else can take the focus,
    // in every browser. (16px type, so iOS does not zoom on the field.)
    const syncCopy = (t) => {
      const a = document.createElement('textarea'), was = document.activeElement;
      a.value = t; a.readOnly = true; a.style.position = 'fixed'; a.style.top = '0'; a.style.left = '0'; a.style.opacity = '0'; a.style.fontSize = '16px';
      document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length);
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) {}
      a.remove(); if (was && was.focus) was.focus();
      return ok;
    };
    // A field no reader sees or reaches: kept off the page, out of the tab order and hidden from screen readers, so only a
    // program filling every box fills it. A letter that comes with it filled is answered as sent and goes nowhere, and the
    // form service drops it too (it reads the name _gotcha the same way).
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
        // each blank left empty is marked, and names the reminder as its description
        empty.forEach((i) => { i.classList.add('miss'); i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'letterNote'); });
        empty[0].focus({ preventScroll: true });
        reminding = ask(empty); say(reminding);
        // the focus moves without scrolling, and the page then moves once, next frame when the note is filled: it brings the
        // focused blank under the header and the reminder (printed under the button) above the fold whenever both fit; when
        // they cannot both fit, the blank wins. Letting focus() scroll instead would start a smooth scroll this check can't see.
        requestAnimationFrame(() => { const lo = note.getBoundingClientRect().bottom + 16 - innerHeight, hi = empty[0].getBoundingClientRect().top - 76, d = Math.min(Math.max(0, lo), hi); if (d) scrollBy(0, d); });
        return;
      }
      // the address to reply to, where there is one, has to be one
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
      // the note, once filled, brought into view if it stands below the fold
      const seen = () => requestAnimationFrame(() => { const d = note.getBoundingClientRect().bottom + 24 - innerHeight; if (d > 0) scrollBy({ top: d, behavior: calm() ? 'auto' : 'smooth' }); });
      if (form.dataset.send && mail && window.fetch) {
        busy = true; box.hidden = true; say(cmSay('sending', 'Sending your letter…'));
        const field = (k) => { const i = signed().find((x) => x.name === k); return i ? i.value.trim() : ''; };
        fetch(form.dataset.send, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: mail.value.trim(), name: field('name'), company: field('company'), _subject: subject(), message: t, page: location.pathname, _gotcha: trap.value }), signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined })
          .then((r) => { if (!r.ok) throw new Error(r.status); })
          .then(() => { say(cmSay('sent', 'Your letter is with the partners. A partner will reply personally to arrange a first conversation.')); seen(); setTimeout(() => { busy = false; }, 4000); },
            () => {
              // not sent: the letter in the writer's own email, a link they press themselves, and a copy to send it by
              busy = false; area.value = t; box.hidden = false;
              const [a, l, b] = cmSay('notSent', ['The letter could not be sent from here. ', 'Open it in your email', ', addressed to office@centamont.com, or copy it below.']);
              const link = document.createElement('a'); link.className = 'ul'; link.href = url; link.textContent = l;
              say(a, link, b); seen();
            });
        return;
      }
      // Copy first, while the click still counts as the writer's own and this tab still has the focus. Handing the
      // letter to an email app first can take the focus before an asynchronous copy lands, so the synchronous copy
      // goes first and the clipboard API is only the second try.
      let copying;
      if (syncCopy(t)) copying = Promise.resolve();
      else if (navigator.clipboard && navigator.clipboard.writeText) {
        try { copying = navigator.clipboard.writeText(t); } catch (err) { copying = Promise.reject(err); }
      } else copying = Promise.reject(new Error('copy'));
      // then hand it to the writer's email, still inside the same click (the page itself stays where it is)
      location.href = url;
      busy = true; setTimeout(() => { busy = false; }, 1200);
      // (the address in the note opens the same letter again)
      const link = () => { const a = document.createElement('a'); a.className = 'ul'; a.href = url; a.textContent = to; return a; };
      const go = (copied) => {
        box.hidden = copied; if (!copied) { area.value = t; area.focus(); area.select(); }
        const [a, b] = copied ? cmSay('copied', ['Your letter is open in your email, addressed to ', '. If nothing opened, it is copied too: paste it into a new message to that address. A partner will reply personally to arrange a first conversation.']) : cmSay('notCopied', ['Your letter is open in your email, addressed to ', '. If nothing opened, copy the letter below and send it to that address.']);
        say(a, link(), b);
        // the note is filled on the next frame (say); then, if it stands below the fold, the page brings it into view
        if (copied) seen();
      };
      copying.then(() => go(true), () => go(false));
    });
    form.classList.add('ready');
  }
});
