(() => {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const press = (group, button) => group.querySelectorAll('[aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));

  // Start-up lines: a key or a tap skips them
  if (root.classList.contains('booting')) {
    const events = ['keydown', 'pointerdown', 'wheel'];
    const close = () => { $('boot').remove(); events.forEach((e) => removeEventListener(e, skip)); };
    const timer = setTimeout(close, 1650);
    const skip = () => { clearTimeout(timer); root.classList.remove('booting'); close(); };
    events.forEach((e) => addEventListener(e, skip));
  }

  // Color themes
  const themes = ['green', 'amber', 'blue', 'red', 'white'];
  const setTheme = (name) => {
    if (!themes.includes(name)) return false;
    root.dataset.theme = name;
    try { localStorage.setItem('theme', name); } catch (e) { /* private window */ }
    press($('colors'), $('colors').querySelector(`[data-theme="${name}"]`));
    window.stage.recolor();
    return true;
  };
  $('colors').hidden = false;
  $('colors').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setTheme(b.dataset.theme); });
  if (root.dataset.theme) setTheme(root.dataset.theme);

  // 3D logos
  $('stage-ui').hidden = false;
  window.stage.onChange((name, text) => { $('stage-text').textContent = text; press($('picks'), $('picks').querySelector(`[data-logo="${name}"]`)); });
  $('picks').addEventListener('click', (e) => { const b = e.target.closest('[data-logo]'); if (b) window.stage.pick(b.dataset.logo, true); });
  $('pause').hidden = calm;
  $('pause').addEventListener('click', () => { $('pause').textContent = window.stage.togglePause() ? 'Play' : 'Pause'; });

  // Bottom bar: current section and the time in Cairo
  const links = [...document.querySelectorAll('.bar a')].filter((a) => a.hash !== '#home');
  const here = new IntersectionObserver((entries) => entries.forEach((entry) => {
    const link = links.find((a) => a.hash === '#' + entry.target.id);
    if (entry.isIntersecting) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
  }), { rootMargin: '-45% 0px -54% 0px' });
  links.forEach((a) => here.observe(document.querySelector(a.hash)));
  const time = () => { $('clock').textContent = 'Cairo ' + new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' }).format(new Date()); };
  time();
  setInterval(time, 20000);

  // Headings type themselves, the log line draws, the pane on screen lights up
  const once = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); once.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('.cmd, .log > li').forEach((el) => once.observe(el));
  const active = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('on', e.isIntersecting)), { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('.pane').forEach((el) => active.observe(el));

  // Pictures arrive as colored text, then turn into the real picture
  const asText = async (box) => {
    const img = box.querySelector('img');
    await img.decode();
    const w = box.clientWidth;
    const h = box.clientHeight;
    const cw = w < 500 ? 6 : 8;
    const ch = Math.round(cw * 1.7);
    const cols = Math.ceil(w / cw);
    const rows = Math.ceil(h / ch);
    const small = document.createElement('canvas');
    small.width = cols; small.height = rows;
    const s = small.getContext('2d', { willReadFrequently: true });
    const scale = img.naturalWidth / img.clientWidth;
    s.imageSmoothingQuality = 'high';
    s.drawImage(img, 0, 0, w * scale, h * scale, 0, 0, cols, rows);
    const px = s.getImageData(0, 0, cols, rows).data;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#050607';
    g.fillRect(0, 0, w, h);
    g.font = `700 ${cw / 0.56}px "Ubuntu Sans Mono", monospace`;
    g.textBaseline = 'middle';
    const chars = '.,:;=+oxX#%&@';
    const cells = [];
    for (let r = 0; r < rows; r += 1) {
      for (let k = 0; k < cols; k += 1) {
        const i = (r * cols + k) * 4;
        const top = Math.max(px[i], px[i + 1], px[i + 2]);
        const up = top < 40 ? 2.6 : 1.25;
        g.fillStyle = `rgb(${Math.min(255, px[i] * up) | 0},${Math.min(255, px[i + 1] * up) | 0},${Math.min(255, px[i + 2] * up) | 0})`;
        g.fillText(chars[Math.min(chars.length - 1, ((top / 256) * chars.length + ((k * 7 + r * 13) % 3)) | 0)], k * cw, (r + 0.5) * ch);
        cells.push([(k / cols) * 0.45 + (r / rows) * 0.25 + Math.random() * 0.3, k * cw, r * ch]);
      }
    }
    cells.sort((a, b) => a[0] - b[0]);
    c.setAttribute('aria-hidden', 'true');
    box.append(c);
    return () => {
      let i = 0;
      const t0 = performance.now() + 450;
      const tick = (now) => {
        const p = (now - t0) / 1300;
        while (i < cells.length && cells[i][0] < p) { g.clearRect(cells[i][1], cells[i][2], cw, ch); i += 1; }
        if (i < cells.length) requestAnimationFrame(tick); else c.remove();
      };
      requestAnimationFrame(tick);
    };
  };
  if (!calm) {
    document.querySelectorAll('.ascii').forEach((box) => {
      let ready;
      const early = new IntersectionObserver(([e]) => { if (e.isIntersecting) { early.disconnect(); ready = asText(box).catch(() => () => {}); } }, { rootMargin: '700px 0px' });
      const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting && ready) { seen.disconnect(); ready.then((go) => go()); } }, { threshold: 0.3 });
      early.observe(box);
      seen.observe(box);
    });
  }

  // Phone picture: English or Arabic
  const seg = $('lang-seg');
  seg.hidden = false;
  seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { $('phone').dataset.lang = b.dataset.lang; press(seg, b); } });

  // One request moving down through the API layers and back
  const trace = $('trace');
  const layers = [...trace.querySelectorAll('li')];
  const packet = trace.querySelector('.packet');
  const code = $('code');
  let busy = false;
  const send = async () => {
    if (busy) return;
    busy = true;
    code.textContent = '';
    const go = (i) => { packet.style.translate = '0 ' + (layers[i].offsetTop + layers[i].offsetHeight / 2 - 8) + 'px'; layers.forEach((li, n) => li.classList.toggle('on', n === i)); };
    for (const [i, ms] of [[0, 1100], [1, 1100], [2, 1100], [3, 1300], [2, 260], [1, 260], [0, 700]]) {
      go(i);
      packet.style.opacity = 1;
      await wait(ms);
    }
    layers.forEach((li) => li.classList.remove('on'));
    packet.style.opacity = 0;
    code.textContent = '200 OK, one page of products';
    busy = false;
  };
  $('req-btn').hidden = false;
  $('req-btn').addEventListener('click', send);
  if (!calm) {
    const auto = new IntersectionObserver(([e]) => { if (e.isIntersecting) { auto.disconnect(); send(); } }, { threshold: 0.9 });
    auto.observe(trace);
  }

  // Stack: light up what one project uses
  const filter = $('filter');
  const tools = [...document.querySelectorAll('#tree ul li')];
  const showStack = (project) => {
    const b = filter.querySelector(`[data-p="${project}"]`);
    if (!b) return null;
    press(filter, b);
    $('tree').classList.toggle('some', project !== '');
    tools.forEach((li) => li.classList.toggle('hit', project !== '' && li.dataset.in.split(' ').includes(project)));
    const hits = tools.filter((li) => project === '' || li.classList.contains('hit')).map((li) => li.textContent);
    $('filter-status').textContent = project ? b.textContent + ' uses ' + hits.join(', ') : 'Showing everything';
    return hits;
  };
  filter.hidden = false;
  filter.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) showStack(b.dataset.p); });

  // Copy email
  const email = 'eslammohamed34564@gmail.com';
  $('copy-btn').addEventListener('click', async () => {
    const b = $('copy-btn');
    try { await navigator.clipboard.writeText(email); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Press and hold the address to copy'; }
    setTimeout(() => { b.textContent = 'Copy email'; }, 2500);
  });

  // Contact form: opens WhatsApp or the email app with the message filled in
  const form = $('contact-form');
  const status = $('status');
  const fields = [[$('f-name'), $('e-name')], [$('f-msg'), $('e-msg')]];
  const check = ([input, error]) => {
    const ok = input.value.trim() !== '';
    input.setAttribute('aria-invalid', String(!ok));
    error.hidden = ok;
    return ok;
  };
  fields.forEach((f) => f[0].addEventListener('input', () => { if (f[0].getAttribute('aria-invalid') === 'true') check(f); }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    status.textContent = '';
    const bad = fields.filter((f) => !check(f));
    if (bad.length) { bad[0][0].focus(); return; }
    const name = $('f-name').value.trim();
    const text = $('f-msg').value.trim();
    if (e.submitter && e.submitter.value === 'email') {
      location.href = 'mailto:' + email + '?subject=' + encodeURIComponent('Message from ' + name) + '&body=' + encodeURIComponent(text + '\n\n' + name);
      status.textContent = 'Your email app should open with the message ready. Press send there to finish.';
    } else {
      window.open('https://wa.me/201129727995?text=' + encodeURIComponent('Hi Eslam, this is ' + name + '.\n\n' + text), '_blank', 'noopener');
      status.textContent = 'WhatsApp should open in a new tab. Press send there to finish.';
    }
  });

  // ---- The working terminal ----
  const shell = $('shell');
  const out = $('out');
  const input = $('cmd');
  const past = [];
  let at = 0;
  const print = (text, cls) => { const p = document.createElement('p'); if (cls) p.className = cls; p.textContent = text; out.append(p); return p; };
  const printLink = (text, href) => {
    const a = document.createElement('a');
    a.textContent = text; a.href = href;
    if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
    print('').append(a);
  };
  const leave = (id) => { shell.close(); document.getElementById(id).scrollIntoView(); };
  const pages = ['work', 'stack', 'experience', 'contact'];
  const projects = { miqat: 0, talabat: 1, freshcart: 2 };
  const logoOf = { 'c#': 'csharp', ts: 'typescript', csharp: 'csharp', typescript: 'typescript', js: 'javascript', javascript: 'javascript', py: 'python', python: 'python', rust: 'rust', sql: 'sql', angular: 'angular', docker: 'docker' };
  const commands = {
    help: ['this list', () => { Object.entries(commands).forEach(([name, [about]]) => { if (about) print(name.padEnd(12) + about); }); }],
    whoami: ['who I am', () => print('Eslam Mohamed, Software Engineer in Cairo.\nI build full stack web apps, from the database and the ASP.NET Core API to the Angular screen.\nI also build new features for open-source projects, and they become challenges that train AI models.')],
    ls: ['list the pages and projects', () => print('work/  stack/  experience/  contact/\nmiqat  talabat  freshcart  cv.pdf')],
    cd: ['go to a page, like: cd work', (arg) => { const id = arg.replace(/^[~./]+|\/$/g, ''); if (id === '' || id === 'home') leave('home'); else if (pages.includes(id)) leave(id); else print('cd: no page called ' + arg + '. Try: ' + pages.join(', ')); }],
    cat: ['read about a project, like: cat miqat', (arg) => {
      if (arg === 'cv.pdf') { commands.cv[1](); return; }
      const pane = document.querySelectorAll('.pane')[projects[arg]];
      if (!pane) { print('cat: choose miqat, talabat or freshcart'); return; }
      print(pane.querySelector('h3').textContent, 'echo');
      print(pane.querySelector('h3 ~ p, .about p').textContent);
      pane.querySelectorAll('.links a').forEach((a) => printLink(a.textContent, a.href));
    }],
    stack: ['my tools, like: stack miqat', (arg) => { const hits = showStack(arg); print(hits ? hits.join(', ') : 'stack: choose miqat, talabat, freshcart or shipd'); }],
    run: ['show a 3D logo, like: run rust', (arg) => { const name = logoOf[arg]; if (!name) { print('run: choose c#, typescript, javascript, python, rust, sql, angular or docker'); return; } leave('home'); window.stage.pick(name, true); }],
    theme: ['change color: ' + themes.join(', '), (arg) => print(setTheme(arg) ? 'Color set to ' + arg + '.' : 'theme: choose ' + themes.join(', '))],
    contact: ['email, phone and links', () => { printLink(email, 'mailto:' + email); printLink('+20 112 972 7995', 'tel:+201129727995'); printLink('LinkedIn', 'https://linkedin.com/in/eslammohamed-dev'); printLink('GitHub', 'https://github.com/Eslam-mohamed2'); }],
    cv: ['download my CV', () => printLink('Download CV (PDF)', 'assets/Eslam_Mohamed_CV.pdf')],
    clear: ['empty the screen', () => { out.textContent = ''; }],
    exit: ['close the terminal', () => shell.close()],
    sudo: ['', (arg) => { if (/^hire( eslam)?$/.test(arg)) { print('Permission granted. Opening the contact page.'); setTimeout(() => { if (shell.open) leave('contact'); }, calm ? 0 : 900); } else print('sudo: only one thing needs it here: sudo hire eslam'); }]
  };
  const run = (line) => {
    const text = line.trim();
    print('~$ ' + text, 'echo');
    if (text) {
      past.push(text);
      const [name, ...rest] = text.toLowerCase().split(/\s+/);
      if (Object.hasOwn(commands, name)) commands[name][1](rest.join(' ')); else print(name + ': command not found. Type help to see what works.');
    }
    at = past.length;
    out.scrollTop = out.scrollHeight;
  };
  const openShell = () => {
    if (shell.open) return;
    if (!out.childElementCount) print('This is a real terminal. Type help and press Enter, or tap a command below.');
    shell.showModal();
    input.focus();
  };
  $('shell-btn').hidden = false;
  $('shell-btn').addEventListener('click', openShell);
  $('shell-close').addEventListener('click', () => shell.close());
  shell.addEventListener('click', (e) => { if (e.target === shell) shell.close(); });
  $('shell-form').addEventListener('submit', (e) => { e.preventDefault(); run(input.value); input.value = ''; });
  $('chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.id !== 'shell-close') run(b.textContent); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      at = Math.min(past.length, Math.max(0, at + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = past[at] || '';
    } else if (e.key === 'Tab' && !e.shiftKey && input.value) {
      const words = input.value.split(' ');
      const pool = words.length === 1 ? Object.keys(commands) : { cd: pages, theme: themes, run: Object.keys(logoOf), cat: Object.keys(projects), stack: [...Object.keys(projects), 'shipd'] }[words[0]] || [];
      const match = pool.find((p) => p.startsWith(words.at(-1).toLowerCase()));
      if (match) { e.preventDefault(); words[words.length - 1] = match; input.value = words.join(' '); }
    }
  });
  addEventListener('keydown', (e) => { if (e.ctrlKey && e.code === 'Backquote') { e.preventDefault(); openShell(); } });
})();
