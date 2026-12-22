// NEXTire / home scroll-driven. El motor (js/scrollcraft.js) mueve cues, reveals y el riel;
// este archivo hace lo propio de la página: el hero, el despiece, la medida, el cierre y la ruta.
(() => {
  // ---------- datos ----------
  // Medidas de ejemplo: existen en el mercado, pero falta confirmar cuáles fabrica NEXTire.
  const CONTACTO = ''; // el mail que recibe las consultas. Vacío, el correo se abre sin destinatario.
  const MODELOS = {
    city: { nombre: 'City', temporada: 'All-season', para: 'Small cars and EVs, lots of city stops',
      medidas: ['175/65 R14 82T', '185/60 R15 84H', '195/55 R16 87H', '205/55 R16 91V', '215/55 R17 94V'] },
    sport: { nombre: 'Sport', temporada: 'Summer', para: 'Cars driven hard in corners',
      medidas: ['225/45 R17 91W', '225/40 R18 92Y', '235/40 R18 95Y', '245/40 R18 97Y', '245/40 R19 98Y', '255/35 R19 96Y'] },
    suv: { nombre: 'SUV', temporada: 'All-season', para: 'Tall vehicles carrying family and luggage',
      medidas: ['215/65 R16 98H', '225/65 R17 102H', '225/60 R17 99H', '235/60 R18 103V', '235/55 R19 101V', '255/50 R20 109V'] },
  };
  const KILOS = { 82: 475, 84: 500, 87: 545, 91: 615, 92: 630, 94: 670, 95: 690, 96: 710, 97: 730, 98: 750, 99: 775, 101: 825, 102: 850, 103: 875, 109: 1030 };
  const KMH = { T: 190, H: 210, V: 240, W: 270, Y: 300 };

  const MEDIDAS = Object.entries(MODELOS).flatMap(([modelo, m]) => m.medidas.map((texto) => {
    const [, ancho, perfil, rodado, indice, vel] = texto.match(/(\d+)\/(\d+) R(\d+) (\d+)(\w)/);
    return { modelo, ancho: +ancho, perfil: +perfil, rodado: +rodado, indice: +indice, vel, corta: `${ancho}/${perfil} R${rodado}`, texto };
  }));

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const num = (n, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
  const poner = (s, t) => $$(s).forEach((el) => { el.textContent = t; });
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const suave = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };
  const mezcla = (a, b, t) => a + (b - a) * t;
  const salida = (v) => 1 - Math.pow(1 - clamp01(v), 3);

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esCelular = () => window.matchMedia('(max-width: 767px), (max-width: 1023px) and (orientation: portrait)').matches;

  // La medida se elige en un solo lugar: los botones de Gama. Nada viene elegido de antemano.
  let elegida = null; // una de MEDIDAS
  let modelo = 'sport'; // el modelo a la vista en Gama

  // una línea (o dos, con <br>) que ocupa justo el ancho de su caja.
  // Con muestra, el cuerpo se mide con ese texto: la medida vacía o a medias no cambia de tamaño.
  function ajustar(el, muestra) {
    if (!el || !el.clientWidth) return;
    const hijos = [...el.childNodes];
    if (muestra) el.textContent = muestra;
    el.style.fontSize = '100px';
    const r = document.createRange();
    r.selectNodeContents(el);
    const ancho = r.getBoundingClientRect().width;
    if (muestra) el.replaceChildren(...hijos);
    el.style.fontSize = `${(100 * el.clientWidth / ancho * .985).toFixed(2)}px`;
  }
  // en el celular la medida de Gama va en dos líneas: la más ancha manda
  const ajustarTodo = () => { ajustar($('[data-medida-grande]'), esCelular() ? '245/40' : '245/40 R19'); ajustar($('.medida__flanco')); };

  const mail = (asunto, cuerpo) => `mailto:${CONTACTO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;

  // sin medida completa el botón no lleva a ningún lado, y lo dice
  function destino(a, href) {
    if (href) { a.href = href; a.removeAttribute('aria-disabled'); a.removeAttribute('role'); }
    else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.setAttribute('role', 'link'); }
  }

  // ---------- la medida: se elige en Gama y la siguen el flanco y el cierre ----------
  function pintarSeleccion() {
    const medida = elegida, corta = medida ? medida.corta : '—/— R—';

    // Gama: el modelo a la vista y, si la medida está en ese modelo, sus datos
    const mod = MODELOS[modelo];
    const enGama = medida && medida.modelo === modelo ? medida : null;
    $$('[data-modelo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modelo === modelo)));
    $$('[data-foto]').forEach((i) => i.classList.toggle('es-actual', i.dataset.foto === modelo));
    poner('[data-gama-nombre]', mod.nombre);
    poner('[data-temporada]', mod.temporada);
    $('[data-temporada]').parentElement.dataset.icono = mod.temporada === 'Summer' ? 'verano' : 'estaciones';
    poner('[data-carga]', enGama ? `Up to ${num(KILOS[enGama.indice])} kg` : 'Depends on size');
    poner('[data-velocidad]', enGama ? `${KMH[enGama.vel]} km/h` : 'Depends on size');
    $('[data-medida-grande]').replaceChildren(...corta.split(' ').flatMap((t, i) => {
      const linea = document.createElement('span');
      linea.textContent = t;
      return i ? [' ', linea] : [linea];
    }));
    const caja = $('[data-medidas]');
    if (caja.dataset.de !== modelo) {
      caja.dataset.de = modelo;
      caja.replaceChildren(...MEDIDAS.filter((x) => x.modelo === modelo).map((x) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = x.corta; b.dataset.corta = x.corta;
        b.addEventListener('click', () => elegir(x));
        return b;
      }));
    }
    $$('button', caja).forEach((b) => b.setAttribute('aria-pressed', String(!!enGama && b.dataset.corta === enGama.corta)));
    const falta = medida && !enGama;
    poner('[data-falta]', falta ? `We don’t make that size in ${mod.nombre} yet.` : '');
    $('[data-otra]').href = falta
      ? mail(`Looking for size ${corta}`, `Hi, I’m looking for size ${corta}.\nMy car is: `)
      : mail('Looking for another size', 'Hi, I’m looking for size: \nMy car is: ');
    destino($('[data-consulta="gama"]'), !medida ? null : mail(`Inquiry: NEXTire ${mod.nombre} ${corta}`, enGama
      ? `Hi, I’d like to ask about NEXTire ${mod.nombre} in size ${enGama.texto}.\nMy car is: `
      : `Hi, I’m looking for NEXTire ${mod.nombre} in size ${corta}, which isn’t in the range yet.\nMy car is: `));

    // cierre: la medida elegida y su consulta; sin medida, el botón lleva a elegirla
    const de = medida && MODELOS[medida.modelo], accion = $('[data-consulta="cierre"]');
    poner('[data-cierre-resultado]', medida
      ? `NEXTire ${de.nombre} ${medida.texto}. Up to ${num(KILOS[medida.indice])} kg and ${KMH[medida.vel]} km/h.`
      : 'You haven’t chosen your size yet.');
    accion.textContent = medida ? 'Ask about this size' : 'Choose my size';
    accion.href = medida
      ? mail(`Inquiry: NEXTire ${de.nombre} ${corta}`, `Hi, I’d like to ask about NEXTire ${de.nombre} in size ${medida.texto}.\nMy car is: `)
      : '#gama';
    $('[data-cierre-cambiar]').hidden = !medida;

    // la medida del flanco (acto 7) sigue a una medida que existe; si no, queda el ejemplo
    if (medida) {
      const kg = num(KILOS[medida.indice]), kmh = KMH[medida.vel];
      poner('[data-p="ancho"]', medida.ancho);
      poner('[data-p="perfil"]', `/${medida.perfil}`);
      poner('[data-p="rodado"]', `R${medida.rodado}`);
      poner('[data-p="indice"]', medida.indice);
      poner('[data-p="vel"]', medida.vel);
      poner('[data-p="cargatxt"]', `Each tire carries up to ${kg} kg.`);
      poner('[data-p="veltxt"]', `Rated up to ${kmh} km/h.`);
      poner('[data-p="resumen"]', `${medida.ancho} mm wide, a ${medida.perfil}% sidewall, a ${medida.rodado}-inch wheel, up to ${kg} kg and up to ${kmh} km/h.`);
    }
    ajustarTodo();
  }

  // una elección de la persona: Gama queda en su modelo y el cálculo usa su ancho
  function elegir(m) {
    elegida = m;
    modelo = m.modelo;
    pintarSeleccion();
    entradas.ancho.value = m.ancho; calcular();
  }
  // las cards de modelo: para quién es y el rango de llanta, de los mismos datos que las medidas
  $$('[data-modelo]').forEach((b) => {
    const rodados = MEDIDAS.filter((x) => x.modelo === b.dataset.modelo).map((x) => x.rodado);
    $('[data-para]', b).textContent = MODELOS[b.dataset.modelo].para;
    $('[data-llanta]', b).textContent = `R${Math.min(...rodados)}–R${Math.max(...rodados)}`;
  });
  // cambiar de modelo no elige medida: la tuya queda, y si ese modelo no la tiene, se dice
  $$('[data-modelo]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.modelo === modelo) return;
    modelo = b.dataset.modelo;
    pintarSeleccion();
  }));

  // ---------- cuánto apoya el auto: superficie = peso / presión ----------
  // Las cuatro huellas, a escala, se apoyan una debajo de la otra sobre la hoja A4 (milímetros = unidades).
  // Lo que entra en la hoja va lleno; lo que no entra queda afuera, punteado, con sus surcos también punteados.
  const entradas = { peso: $('#peso'), presion: $('#presion'), ancho: $('#ancho') };
  const A4 = 21 * 29.7;
  const HOJA = { x: 115, y: 40, w: 210, h: 297 }, LIENZO = 520; // el alto del viewBox
  const huellas = $('[data-huellas]'), sobra = $('[data-sobra]'), escala = $('[data-escala]');
  const notaHoja = $('[data-hoja-nota]');
  const rotulo = $('[data-hoja-rotulo]');
  const anuncio = $('[data-anuncio]');
  const autos = $$('[data-peso]');
  const NS = 'http://www.w3.org/2000/svg';
  const trazos = (clase) => Array.from({ length: 4 }, () => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', clase);
    p.setAttribute('fill-rule', 'evenodd');
    return p;
  });
  huellas.replaceChildren(...trazos('huella-dibujo'));
  sobra.replaceChildren(...trazos('huella-sobra'));
  // un rectángulo redondeado; con surcos, cuatro canales a lo largo, calados
  function dibujoHuella(x, y, w, h, surcos) {
    const r = Math.min(w, h) * .14;
    let d = `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
    if (!surcos) return d;
    const g = w * .05, y0 = y + h * .07, y1 = y + h * .93;
    [.2, .4, .6, .8].forEach((f) => { const gx = x + w * f - g / 2; d += `M${gx} ${y0}H${gx + g}V${y1}H${gx}Z`; });
    return d;
  }
  let pausa = 0;
  function calcular() {
    const peso = +entradas.peso.value, psi = +entradas.presion.value, ancho = +entradas.ancho.value;
    const total = (peso * 9.81) / (psi * 6894.76) * 1e4; // cm²
    const hojas = total / A4;
    poner('[data-peso-valor]', `${num(peso)} kg`);
    poner('[data-presion-valor]', `${psi} psi`);
    poner('[data-ancho-valor]', `${ancho} mm`);
    entradas.peso.setAttribute('aria-valuetext', `${num(peso)} kilograms`);
    entradas.presion.setAttribute('aria-valuetext', `${psi} pounds per square inch`);
    entradas.ancho.setAttribute('aria-valuetext', `${ancho} millimeters`);
    // tramo recorrido del riel (Chrome/Safari; Firefox lo pinta solo con ::-moz-range-progress)
    Object.values(entradas).forEach((i) => i.style.setProperty('--lleno', ((i.value - i.min) / (i.max - i.min)).toFixed(4)));
    poner('[data-area]', num(total));
    poner('[data-frase]', `All four tires together cover ${num(hojas, 2)} A4 sheets.`);
    clearTimeout(pausa);
    pausa = setTimeout(() => { anuncio.textContent = `${num(total)} square centimeters of contact: ${num(hojas, 2)} A4 sheets.`; }, 600);

    // milímetros. La banda apoya cerca del 82% del ancho de sección: siempre entra a lo ancho de la hoja.
    // Las cuatro van apiladas desde el borde de arriba, sin aire entre ellas, así el largo total es el área real.
    const w = ancho * .82, h = (total / 4) * 100 / w, x = HOJA.x + (HOJA.w - w) / 2;
    [huellas, sobra].forEach((g) => [...g.children].forEach((p, i) => {
      p.setAttribute('d', dibujoHuella(x, HOJA.y + i * h, w, h, true));
    }));
    // si la columna no entra en el dibujo, todo (hoja incluida) se achica desde arriba
    const alto = Math.max(HOJA.h, 4 * h), lugar = LIENZO - HOJA.y - 12;
    const s = Math.min(1, lugar / alto);
    escala.setAttribute('transform', s < 1 ? `translate(220 ${HOJA.y}) scale(${s.toFixed(4)}) translate(-220 ${-HOJA.y})` : '');
    // el rótulo no se achica: sigue la esquina de la hoja, que se encoge hacia el centro
    rotulo.setAttribute('x', (220 - (220 - HOJA.x) * s).toFixed(1));
    notaHoja.textContent = `Four contact patches, one per tire, drawn to scale on an A4 sheet. ${hojas > 1 ? 'The dotted part runs off the page.' : 'There’s paper to spare.'}${s < 1 ? ' Sheet and patches shrunk together to fit.' : ''}`;
    autos.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.peso === peso)));
  }
  Object.values(entradas).forEach((i) => i.addEventListener('input', calcular));
  autos.forEach((b) => b.addEventListener('click', () => { entradas.peso.value = b.dataset.peso; calcular(); }));
  $('[data-calculo]').addEventListener('submit', (e) => e.preventDefault());

  pintarSeleccion();
  calcular();

  // ---------- motor ----------
  const sc = window.ScrollCraft.mount(document.body);

  let vh = window.innerHeight;
  // progreso de un acto fijado: 0 cuando su escena llega arriba, 1 cuando la suelta
  const progreso = (el) => {
    const r = el.getBoundingClientRect();
    return clamp01(-r.top / Math.max(r.height - vh, 1));
  };

  // ---------- 1 · hero: tres planos, y la huella que crece hasta ser la pantalla ----------
  const hero = {
    el: $('#inicio'), escena: $('.hero__escena'), lejos: $('.hero__lejos'), titulo: $('.hero__titulo'),
    sujeto: $('.hero__sujeto'), parche: $('.hero__parche'), copia: $('.hero__copia'), inunda: $('.hero__inunda'),
    base: null, abajo: false, arriba: false,
  };
  function medirHero() {
    // el neumático se acomoda entre el título y la copia: el lead nunca tapa la huella
    hero.escena.style.setProperty('--copia', `${hero.copia.offsetHeight}px`);
    hero.escena.style.setProperty('--titulo', `${hero.titulo.offsetTop + hero.titulo.offsetHeight}px`);
    const s = hero.sujeto, prev = s.style.transform;
    s.style.transform = 'none';
    const rs = s.getBoundingClientRect(), rp = hero.parche.getBoundingClientRect(), re = hero.escena.getBoundingClientRect();
    s.style.transform = prev;
    const cs = getComputedStyle(s).transformOrigin.split(' ').map(parseFloat);
    hero.base = {
      ox: rs.left - re.left + cs[0], oy: rs.top - re.top + cs[1],
      l: rp.left - re.left, t: rp.top - re.top, w: rp.width, h: rp.height,
      W: re.width, H: re.height,
    };
  }
  function pintarHero(p) {
    const b = hero.base; if (!b) return;
    const escala = 1 + .38 * salida(p / .8);
    const fueraTitulo = suave((p - .2) / .3), fueraCopia = suave((p - .1) / .22);
    // la huella se come la pantalla: termina justo cuando se suelta el pin, sin amarillo quieto
    const t = clamp01((p - .48) / .52);
    if (!reduce) {
      hero.lejos.style.transform = `translate3d(0, ${(-p * 4).toFixed(2)}vh, 0) scale(${(1.05 - .03 * p).toFixed(4)})`;
      hero.titulo.style.transform = `translate3d(0, ${(-p * 18).toFixed(2)}vh, 0) scale(${(1 - .12 * suave(p / .5)).toFixed(4)})`;
      hero.sujeto.style.transform = `scale(${escala.toFixed(4)})`;
      hero.copia.style.transform = `translate3d(0, ${(-p * 10).toFixed(2)}vh, 0)`;
    }
    hero.titulo.style.opacity = (1 - fueraTitulo).toFixed(3);
    hero.copia.style.opacity = (1 - fueraCopia).toFixed(3);
    hero.copia.inert = fueraCopia > .5;
    // mientras se ve el botón del hero, la barra no repite la misma acción
    barra.classList.toggle('sin-accion', !hero.copia.inert);

    const inunda = hero.inunda;
    if (reduce) {
      // corte seco: o negro o amarillo, nunca una mezcla
      const lleno = t > .5;
      hero.abajo = hero.arriba = lleno;
      inunda.style.visibility = lleno ? 'visible' : 'hidden';
      inunda.style.clipPath = 'none';
    } else if (t <= 0) {
      hero.abajo = hero.arriba = false;
      inunda.style.visibility = 'hidden';
    } else {
      // Arranca siendo el trapecio de la huella, escalado con el neumático alrededor de su apoyo, y se abre
      // desde ahí como un óvalo que acelera: tapa la rueda desde el piso, nunca la desvanece, y la pantalla
      // no pasa por una franja partida en dos.
      const e = (x, y) => [b.ox + (x - b.ox) * escala, b.oy + (y - b.oy) * escala];
      const [tlx, y0] = e(b.l + b.w * .14, b.t + b.h * .1), [trx] = e(b.l + b.w * .86, b.t + b.h * .1);
      const [brx, y1] = e(b.l + b.w * .98, b.t + b.h * .9), [blx] = e(b.l + b.w * .02, b.t + b.h * .9);
      const cx = (blx + brx) / 2, a0 = (trx - tlx) / 2, a1 = (brx - blx) / 2;
      // en una pantalla angosta el óvalo es más alto que ancho, para que se lea como cúpula y no como franja
      const K = Math.min(1.35, Math.max(.6, .85 * b.W / b.H)), dx = Math.max(cx, b.W - cx);
      // alto final: el óvalo de arriba alcanza las dos esquinas superiores
      const tope = Math.hypot(dx / K, y0) * 1.04;
      const h = tope * Math.pow(t, 1.8);
      // el borde de arriba se va ensanchando hasta el de abajo: sin escalón donde se juntan
      // por debajo de la huella el amarillo baja enseguida hasta el borde: el piso se inunda primero
      const hb = h + (b.H - y1) * 1.6 * suave(t / .06);
      const ancho = K * (h + (hb - h) * .67);
      const at = mezcla(a0, a1, suave((ancho / K) / (y1 - y0) / 3)) + ancho, ab = a1 + ancho;
      const cubre = (x, y) => (y <= y0
        ? ((x - cx) / at) ** 2 + ((y0 - y) / Math.max(h, .01)) ** 2
        : ((x - cx) / ab) ** 2 + ((y - y1) / Math.max(hb, .01)) ** 2) <= 1;
      const pts = [];
      for (let i = 0; i <= 96; i++) { const q = Math.PI * i / 96; pts.push([cx + at * Math.cos(q), y0 - h * Math.sin(q)]); }
      for (let i = 0; i <= 96; i++) { const q = Math.PI * i / 96; pts.push([cx - ab * Math.cos(q), y1 + hb * Math.sin(q)]); }
      hero.abajo = cubre(0, b.H - 2) && cubre(b.W, b.H - 2);
      hero.arriba = t >= 1 || (cubre(0, 0) && cubre(b.W, 0));
      inunda.style.visibility = 'visible';
      inunda.style.clipPath = t >= 1 ? 'none' : `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
    }
    hero.escena.dataset.scVerifyState = `${escala.toFixed(3)}|${fueraTitulo.toFixed(2)}|${t.toFixed(2)}`;
    // el cálculo, que espera debajo, aparece cuando el amarillo tapa toda la pantalla
    calculo.classList.toggle('es-debajo', !(hero.arriba || p >= 1));
  }
  const calculo = $('#calculo');

  // ---------- 3 · la huella: toda en amarillo, y después la zona de cada maniobra ----------
  const huella = { el: $('#huella'), luz: $('.huella__luz'), zonas: $$('.huella__zona'), frases: $$('.huella__lista li') };
  function pintarHuella(p) {
    const z = p < .3 ? -1 : p < .56 ? 0 : p < .84 ? 1 : 2;
    huella.zonas.forEach((img, i) => { img.style.opacity = i === z ? '1' : '0'; });
    // con una maniobra encendida, la franja entera queda tenue: se ve qué parte de la huella trabaja
    huella.luz.style.opacity = z < 0 ? '' : '.3';
    huella.frases.forEach((li, i) => li.classList.toggle('es-pasada', i < z));
  }

  // ---------- 4 · el despiece: un neumático, seis anillos, y las seis en la huella ----------
  const capas = { el: $('#capas'), escena: $('.capas__escena'), pista: $('.capas__pista'), anillos: $$('.capa'), textos: $$('.capas__lista li'), antes: $('.capas__antes'), barra: $('.capas__huella'), cabeza: $('.capas__cabeza'), titulo: $('.capas__cabeza h2'), lista: $('.capas__lista') };
  capas.on = capas.anillos.map((c) => c.querySelector('.capa__on'));
  capas.entera = $('.capa__entera');
  capas.banda = $('.capa__banda:not(.capa__on)');
  function pintarCapas(p) {
    const W = capas.pista.clientWidth, h = capas.pista.clientHeight, celu = esCelular();
    const abre = reduce ? 1 : suave((p - .08) / .14);
    const s = (p - .24) / (.64 / 6); // 0..6: qué capa se explica
    const fin = p >= .9;
    const activa = !fin && s >= 0 ? Math.min(5, Math.floor(s)) : -1;
    // en el celular: primero las seis juntas, después de a una, y al final las seis otra vez
    const z = celu ? (reduce ? (p > .22 && !fin ? 1 : 0) : suave((p - .22) / .05) * (1 - suave((p - .86) / .04))) : 0;
    const anchos = capas.anillos.map((c) => c.offsetWidth);
    const juntas = (W - 30) / anchos.reduce((a, w) => a + w, 0);
    let acum = 0;
    const compacta = anchos.map((w) => { const x = acum; acum += w * juntas + 6; return x; });
    // en el celular cada anillo queda centrado y los vecinos asoman: el paso sale del ancho de cada par
    const hueco = W * .06, centros = [];
    anchos.forEach((w, i) => centros.push(i ? centros[i - 1] + (anchos[i - 1] + w) / 2 + hueco : 0));
    const k = Math.min(5, Math.max(0, s));
    const corre = reduce ? Math.min(5, Math.max(0, Math.round(s - .4))) : Math.floor(k) + suave((k - Math.floor(k) - .78) / .22);
    const c0 = Math.min(4, Math.floor(corre)), foco = mezcla(centros[c0], centros[c0 + 1], corre - c0);

    const filas = [];
    capas.anillos.forEach((c, i) => {
      const w = anchos[i];
      let fila, esc;
      if (celu) {
        fila = mezcla(compacta[i], (W - w) / 2 + centros[i] - foco, z);
        esc = mezcla(juntas, 1, z);
      } else {
        const ini = h * .66, ult = W - anchos[5];
        fila = i ? ini + (ult - ini) * (i - 1) / 4 : 0;
        esc = 1;
      }
      filas.push(fila);
      const e0 = mezcla(i === 0 && !reduce && !celu ? 1.3 : 1, esc, abre);
      const x = mezcla((W - w * e0) / 2, fila, abre);
      c.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0) scale(${e0.toFixed(4)})`;
      if (i) c.style.opacity = clamp01((abre - .1) / .3).toFixed(3);
      capas.on[i].style.opacity = fin || i === activa ? '1' : '0';
    });
    capas.textos.forEach((t, i) => {
      t.style.opacity = (i === 6 ? fin : i === activa) ? '1' : '0';
      // en escritorio cada rótulo arriba de su anillo, sin pasarse del borde; el de las seis, al principio de la fila
      t.style.setProperty('--x', celu || i === 6 ? '0px' : `${Math.min(filas[i], W - t.offsetWidth).toFixed(1)}px`);
    });
    // el título sube y se achica cuando el despiece se abre: deja lugar a los rótulos. En pantallas bajas
    // se achica lo que haga falta para que el rótulo más alto no lo toque.
    const chico = celu ? 0 : reduce ? (s >= 0 ? 1 : 0) : abre;
    if (chico) {
      const aire = 24, alto = capas.lista.offsetTop - Math.max(...capas.textos.map((t) => t.offsetHeight)) - aire;
      const cabe = Math.max(.4, Math.min(.6, (alto - capas.cabeza.offsetTop + aire) / capas.titulo.offsetHeight));
      capas.cabeza.style.transform = `translate3d(0, ${(-aire * chico).toFixed(1)}px, 0) scale(${mezcla(1, cabe, chico).toFixed(4)})`;
    } else capas.cabeza.style.transform = '';
    capas.barra.style.transform = `scaleX(${(reduce ? (fin ? 1 : 0) : suave((p - .9) / .07)).toFixed(4)})`;
    capas.antes.style.opacity = (1 - suave((p - .06) / .06)).toFixed(3);
    // el neumático entero se queda sin flancos: lo que sale primero es la banda
    const cambio = reduce ? 1 : suave((abre - .3) / .12);
    capas.entera.style.opacity = (1 - cambio).toFixed(3);
    capas.banda.style.opacity = cambio.toFixed(3);
    capas.escena.dataset.scVerifyState = `${abre.toFixed(2)}|${activa}|${fin ? 1 : 0}|${z.toFixed(2)}`;
  }

  // ---------- 5 · pruebas: el riel avanza de a una tarjeta y se queda quieto en cada una ----------
  // Lo mueve esta página, no el motor: el motor lo lleva en línea recta y se pasaba del final.
  const pruebas = { el: $('#pruebas'), escena: $('.pruebas__escena'), riel: $('[data-riel]'), paradas: [] };
  // cuánto pesa cada tramo: quieto en la intro, en cada prueba y en el método; los viajes entre medio
  const QUIETO = [.5, 1, 1, 1, .8], VIAJE = 1.1;
  function medirPruebas() {
    const r = pruebas.riel, ancho = pruebas.escena.clientWidth;
    const fin = Math.max(0, r.scrollWidth - ancho), x0 = r.getBoundingClientRect().left;
    // cada prueba queda centrada en la pantalla; la última parada muestra el método entero, con su margen
    const centro = (el) => { const q = el.getBoundingClientRect(); return Math.min(fin, Math.max(0, q.left - x0 + q.width / 2 - ancho / 2)); };
    pruebas.paradas = [0, ...$$('.prueba', r).map(centro), fin];
  }
  function pintarPruebas(p) {
    const S = pruebas.paradas;
    if (reduce || S.length < 2) return;
    const total = QUIETO.reduce((a, q) => a + q, 0) + VIAJE * (S.length - 1);
    let u = p * total, x = S[S.length - 1];
    for (let i = 0; i < S.length; i++) {
      const q = QUIETO[i] ?? 1;
      if (u <= q) { x = S[i]; break; }
      u -= q;
      if (i === S.length - 1) break;
      if (u <= VIAJE) { x = mezcla(S[i], S[i + 1], suave(u / VIAJE)); break; }
      u -= VIAJE;
    }
    pruebas.riel.style.transform = `translate3d(${(-x).toFixed(1)}px, 0, 0)`;
  }

  // ---------- 7 · la medida, de a una parte, y al final completa ----------
  const medida = { el: $('#medida'), escena: $('.medida__escena'), partes: $$('.medida__flanco [data-parte]'), textos: $('.medida__partes'), resumen: $('.medida__resumen') };
  function pintarMedida(p) {
    const k = p <= .005 ? -1 : p < .11 ? 0 : p < .295 ? 1 : p < .495 ? 2 : p < .695 ? 3 : p < .87 ? 4 : 5;
    medida.partes.forEach((s, i) => { s.classList.toggle('es-leida', i < k); s.classList.toggle('es-actual', i === k); });
    // la explicación se para debajo de la parte que explica
    let x = 0;
    if (!esCelular() && k >= 0 && k < 5) {
      const e = medida.escena, derecha = e.clientWidth - parseFloat(getComputedStyle(e).paddingRight);
      const max = derecha - 26 * 16 - medida.textos.offsetLeft;
      x = Math.min(Math.max(0, medida.partes[k].offsetLeft - medida.textos.offsetLeft), Math.max(0, max));
    }
    medida.textos.style.setProperty('--x', `${x.toFixed(0)}px`);
    // «Ahora buscala» se toca solo cuando está a la vista
    medida.resumen.style.pointerEvents = k === 5 ? '' : 'none';
    medida.escena.dataset.scVerifyState = String(k);
  }

  // ---------- 9 · cierre: el neumático entra rodando y se apoya sobre la palabra ----------
  const cierre = { el: $('#cierre'), pista: $('.cierre__pista'), rueda: $('.cierre__rueda'), cerca: false };
  function pintarCierre() {
    cierre.cerca = cierre.el.getBoundingClientRect().top < vh * .35;
    const q = progreso(cierre.el);
    const d = cierre.rueda.offsetWidth, W = cierre.pista.clientWidth;
    const llegada = W * (422 / 630) - d / 2; // sobre la I de NEXTIRE
    const x = reduce ? llegada : mezcla(-d * 1.15, llegada, salida(q / .8));
    const golpe = reduce ? 0 : Math.sin(Math.PI * clamp01((q - .62) / .3));
    cierre.rueda.style.setProperty('--x', `${x.toFixed(1)}px`);
    cierre.rueda.style.setProperty('--giro', `${((x / (Math.PI * d)) * 360).toFixed(1)}deg`);
    const apoyo = 1 - .03 * golpe;
    cierre.rueda.style.setProperty('--apoyo', apoyo.toFixed(4));
    cierre.rueda.style.setProperty('--bajada', `${(d * (1 - apoyo) / 2).toFixed(2)}px`); // se aplasta contra la palabra, no se despega
  }

  // ---------- la ruta: una huella por tramo, el neumático rueda sin patinar ----------
  const ruta = {
    el: $('[data-ruta]'), rueda: $('.ruta__rueda'), links: $$('[data-tramo]'), tramos: [], slots: [],
    actual: $('[data-ruta-actual]'), pista: $('.ruta__pista'), avance: $('[data-ruta-avance]'), abrir: $('[data-ruta-abrir]'),
    celu: false, pistaX: 0, pistaW: 0,
  };
  // en el celular la ruta es una barra de progreso; «Secciones» abre la lista entera
  const rutaAbierta = () => ruta.abrir.getAttribute('aria-expanded') === 'true';
  function abrirRuta(si) {
    ruta.abrir.setAttribute('aria-expanded', String(si));
    ruta.el.classList.toggle('es-abierta', si);
  }
  ruta.abrir.addEventListener('click', () => abrirRuta(!rutaAbierta()));
  ruta.links.forEach((a) => a.addEventListener('click', () => abrirRuta(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && rutaAbierta()) { abrirRuta(false); ruta.abrir.focus(); }
  });
  document.addEventListener('pointerdown', (e) => { if (rutaAbierta() && !ruta.el.contains(e.target)) abrirRuta(false); });
  const barra = $('[data-barra]');
  const secciones = $$('main > section');
  function medirRuta() {
    const y = window.scrollY;
    // un tramo que se monta sobre el anterior (el cálculo sobre el hero) empieza donde termina el solape
    ruta.tramos = ruta.links.map((a) => { const s = $(a.getAttribute('href')); return s.getBoundingClientRect().top + y - Math.min(0, parseFloat(getComputedStyle(s).marginTop)); });
    ruta.fin = cierre.el.getBoundingClientRect().top + y;
    const base = ruta.el.getBoundingClientRect().left, d = ruta.rueda.offsetWidth;
    ruta.celu = esCelular();
    if (!ruta.celu) abrirRuta(false);
    const rp = ruta.pista.getBoundingClientRect();
    ruta.pistaX = rp.left - base; ruta.pistaW = rp.width;
    ruta.slots = ruta.links.map((a) => { const r = a.querySelector('svg').getBoundingClientRect(); return r.left + r.width / 2 - base - d / 2; });
    ruta.cero = ruta.rueda.offsetLeft;
  }
  function sueloEn(yPantalla) {
    for (const s of secciones) {
      const r = s.getBoundingClientRect();
      if (r.top <= yPantalla && r.bottom > yPantalla) {
        if (s === hero.el && (yPantalla > vh / 2 ? hero.abajo : hero.arriba)) return 'amarillo';
        return s.dataset.suelo;
      }
    }
    return 'negro';
  }
  function pintarRuta() {
    const y = window.scrollY + vh * .4, T = ruta.tramos;
    let c = 0;
    for (let i = 0; i < T.length; i++) if (T[i] <= y) c = i;
    const yaAmarillo = c === 0 && hero.arriba; // la pantalla ya es amarilla: estás en «Cuánto apoya»
    if (yaAmarillo) c = 1;
    const sig = c + 1 < T.length ? T[c + 1] : ruta.fin;
    const f = yaAmarillo ? 0 : clamp01((y - T[c]) / Math.max(sig - T[c], 1));
    const desde = ruta.slots[c], hasta = c + 1 < T.length ? ruta.slots[c + 1] : ruta.slots[c] + (ruta.slots[1] - ruta.slots[0]) * .6;
    const d = ruta.rueda.offsetWidth;
    let x;
    if (ruta.celu) {
      const avance = clamp01((c + f) / T.length), recorrido = Math.max(ruta.pistaW - d, 0);
      x = ruta.pistaX + recorrido * avance - ruta.cero;
      ruta.avance.style.transform = `scaleX(${((recorrido * avance + d / 2) / Math.max(ruta.pistaW, 1)).toFixed(4)})`;
      const nombre = ruta.links[c].textContent.trim();
      if (ruta.actual.textContent !== nombre) ruta.actual.textContent = nombre;
    } else x = mezcla(desde, hasta, f) - ruta.cero;
    ruta.rueda.style.setProperty('--x', `${x.toFixed(1)}px`);
    ruta.rueda.style.setProperty('--giro', reduce ? '0deg' : `${((x / (Math.PI * d)) * 360).toFixed(1)}deg`);
    ruta.links.forEach((a, i) => {
      a.classList.toggle('es-pisada', i <= c);
      if (i === c) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    // en el cierre se van la ruta y la barra: la rueda grande toma la posta
    ruta.el.classList.toggle('es-final', cierre.cerca);
    barra.classList.toggle('es-final', cierre.cerca);
    ruta.el.inert = cierre.cerca;
    if (cierre.cerca && rutaAbierta()) abrirRuta(false);
    barra.inert = cierre.cerca;
    ruta.el.dataset.suelo = sueloEn(vh - ruta.el.offsetHeight / 2);
    barra.dataset.suelo = sueloEn(barra.offsetHeight / 2);
    barra.classList.toggle('es-solida', window.scrollY > 8);
  }

  // ---------- un solo bucle ----------
  let pedido = false;
  function pintar() {
    pedido = false;
    pintarHero(progreso(hero.el));
    pintarHuella(progreso(huella.el));
    pintarCapas(progreso(capas.el));
    pintarPruebas(progreso(pruebas.el));
    pintarMedida(progreso(medida.el));
    pintarCierre();
    pintarRuta();
  }
  const pedir = () => { if (!pedido) { pedido = true; requestAnimationFrame(pintar); } };
  function medir() {
    vh = window.innerHeight;
    // recién acá, con el motor andando, el cálculo pasa a esperar debajo del hero
    if (!calculo.classList.contains('sobre-hero')) calculo.classList.add('sobre-hero', 'es-debajo');
    ajustarTodo();
    sc.layout();
    medirHero();
    medirPruebas();
    medirRuta();
    pintar();
  }
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', () => requestAnimationFrame(medir));
  if (document.fonts) document.fonts.ready.then(medir);
  window.addEventListener('load', medir);
  medir();
})();
