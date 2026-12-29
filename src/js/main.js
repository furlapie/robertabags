if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash && !location.search) scrollTo({ top: 0, behavior: 'instant' });

var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

// a capo CRLF: alcuni programmi di posta ignorano il solo LF
var mailTo = function (subj, text) { return 'mailto:' + window.SHOP_EMAIL + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text.replace(/\r?\n/g, '\r\n')); };
var copyText = function (text, btn) {
  var done = function (ok) { btn.textContent = ok ? 'Copiato ✓' : 'Non riuscito'; };
  // metodo di riserva per i browser che bloccano gli appunti
  var fallback = function () {
    var t = document.createElement('textarea'), ok = false;
    t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0'; btn.after(t); t.select();
    try { ok = document.execCommand('copy'); } catch (e) {}
    t.remove(); btn.focus({ preventScroll: true }); done(ok);
  };
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback); else fallback();
};

(function () {
  var KEY = 'robi-cart', opener;
  var eur = function (n) { return '€ ' + n; };

  // un articolo del carrello con i dati attuali del catalogo
  function lookup(id) {
    var found = null;
    (window.PRODUCTS || []).forEach(function (m) { m.variants.forEach(function (v) {
      if (v.id === id) found = { id: v.id, name: m.name, variant: v.name, price: v.price || m.price, max: v.stock || 5, img: v.card, url: '/borse/' + m.slug + '/?v=' + v.id };
    }); });
    return found;
  }

  var Cart = {
    // si salvano id e quantità: nome, prezzo e disponibilità vengono sempre dal catalogo
    items: function () {
      var saved; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      return (Array.isArray(saved) ? saved : []).map(function (x) {
        var item = x && lookup(x.id);
        return item && Object.assign(item, { qty: Math.max(1, Math.min(Number(x.qty) || 1, item.max)) });
      }).filter(Boolean);
    },
    save: function (items) { try { localStorage.setItem(KEY, JSON.stringify(items.map(function (x) { return { id: x.id, qty: x.qty }; }))); } catch (e) {} Cart.render(); },
    add: function (id) {
      var items = Cart.items(), f = items.find(function (x) { return x.id === id; }), item = f || lookup(id);
      if (!item) return;
      if (f) f.qty = Math.min(f.qty + 1, f.max); else items.push(Object.assign(item, { qty: 1 }));
      Cart.save(items); Cart.open();
    },
    step: function (id, n) {
      Cart.save(Cart.items().map(function (x) { if (x.id === id) x.qty = Math.max(1, Math.min(x.qty + n, x.max)); return x; }));
    },
    remove: function (id) { Cart.save(Cart.items().filter(function (x) { return x.id !== id; })); },
    open: function () {
      var d = document.getElementById('drawer'); if (d.classList.contains('open')) return;
      opener = document.activeElement;
      d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
      d.querySelector('.drawer-close').focus({ preventScroll: true });
    },
    close: function () {
      var d = document.getElementById('drawer'); if (!d.classList.contains('open')) return;
      document.activeElement.blur(); if (opener && opener.isConnected) opener.focus({ preventScroll: true });
      d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
    },
    // borse simili a quelle nel carrello, tra gli articoli e il subtotale
    more: function (items) {
      var box = document.getElementById('drawer-more'), all = [];
      (window.PRODUCTS || []).forEach(function (m) { m.variants.forEach(function (v) { all.push({ m: m, v: v }); }); });
      var inCart = function (o) { return items.some(function (x) { return x.id === o.v.id; }); };
      var mine = all.filter(inCart);
      var score = function (o) {
        return mine.reduce(function (n, c) { return n + (c.m === o.m ? 1 : 0) + (c.v.group === o.v.group ? 2 : 0) + (c.v.fabricId === o.v.fabricId ? 3 : 0) + (c.v.lining && c.v.lining === o.v.lining ? 1 : 0); }, 0);
      };
      var list = all.filter(function (o) { return !inCart(o); }).sort(function (a, b) { return score(b) - score(a); }).slice(0, 8);
      box.hidden = !mine.length || !list.length;
      if (box.hidden) { box.innerHTML = ''; return; }
      box.innerHTML = '<h3>Altre borse simili</h3><div class="more-row" data-lenis-prevent>' + list.map(function (o) {
        return '<div class="more"><a href="/borse/' + o.m.slug + '/?v=' + esc(o.v.id) + '"><img src="' + esc(o.v.card) + '" alt="' + esc(o.m.name + ', ' + o.v.name) + '"><span>' + esc(o.v.name) + '</span></a><button data-more="' + esc(o.v.id) + '" aria-label="Aggiungi ' + esc(o.v.name) + ' al carrello">+ ' + eur(o.v.price || o.m.price) + '</button></div>';
      }).join('') + '</div>';
    },
    render: function () {
      var items = Cart.items(), body = document.getElementById('drawer-body');
      var count = items.reduce(function (n, x) { return n + x.qty; }, 0);
      var total = items.reduce(function (n, x) { return n + x.qty * x.price; }, 0);
      document.getElementById('cart-count').textContent = count;
      document.getElementById('drawer-total').textContent = eur(total);
      document.getElementById('checkout-btn').disabled = !items.length;
      document.getElementById('drawer-sent').hidden = true;
      Cart.more(items);
      if (!items.length) { body.innerHTML = '<p class="empty">Il tuo carrello è vuoto.</p>'; return; }
      body.innerHTML = items.map(function (x) {
        return '<div class="line">' +
          '<a class="line-img" href="' + esc(x.url) + '"><img src="' + esc(x.img) + '" alt="" onerror="this.remove()"></a>' +
          '<div><h4>' + esc(x.name) + '</h4><small>' + esc(x.variant) + '</small>' +
          (x.max > 1 ? '<div class="qty"><button data-dec="' + esc(x.id) + '" aria-label="Togli uno"' + (x.qty <= 1 ? ' disabled' : '') + '>−</button><span>' + x.qty + '</span><button data-inc="' + esc(x.id) + '" aria-label="Aggiungi uno"' + (x.qty >= x.max ? ' disabled' : '') + '>+</button></div>' : '<div class="qty">Pezzo unico</div>') + '</div>' +
          '<div class="line-right"><div>' + eur(x.price * x.qty) + '</div><button class="line-remove" data-rm="' + esc(x.id) + '">Rimuovi</button></div></div>';
      }).join('');
    }
  };

  var root = document.documentElement, baseColor = null;
  function tint(c) {
    var x = c || baseColor;
    if (x) { root.style.setProperty('--hov', x); root.classList.add('tint'); }
    else root.classList.remove('tint');
  }
  // colore di base della pagina: torna quando il puntatore lascia una borsa della collezione
  function setTint(c) { baseColor = c; tint(null); }
  window.setTint = setTint;

  function initProduct() {
    var m = window.MODEL, q = new URLSearchParams(location.search).get('v');
    var state = { i: 0, v: m.variants.find(function (v) { return v.id === q; }) ||
                           m.variants.find(function (v) { return v.stock > 0; }) || m.variants[0] };
    var $ = function (id) { return document.getElementById(id); };
    var main = $('pdp-main'), img = $('pdp-main-img'), thumbs = $('pdp-thumbs'), sw = $('pdp-swatches'), add = $('pdp-add');
    var price = function (v) { return v.price || m.price; };

    function show() {
      var v = state.v;
      setTint(v.swatch);
      var src = v.images[state.i] || '';
      if (img.getAttribute('src') !== src) {
        img.src = src;
        if (img.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) img.animate([{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
      img.style.display = ''; img.onerror = function () { img.style.display = 'none'; };
      $('pdp-variant-name').textContent = v.name;
      $('pdp-fabric').textContent = v.liningName ? '· fodera ' + v.liningName.toLowerCase() : '· ' + v.fabric.toLowerCase();
      $('pdp-price').textContent = eur(price(v));
      $('pdp-stock').textContent = v.stock > 0 ? 'Pezzo unico, già pronto' : 'Su ordinazione, cucita per te';
      $('pdp-custom').href = '/?v=' + v.id + '#crea';
      thumbs.innerHTML = '';
      if (v.images.length > 1) v.images.forEach(function (src, i) {
        var b = document.createElement('button'); b.className = i === state.i ? 'on' : '';
        b.innerHTML = '<img src="' + esc(src) + '" alt="">'; b.setAttribute('aria-label', 'Foto ' + (i + 1));
        b.onclick = function () { state.i = i; show(); };
        thumbs.appendChild(b);
      });
      sw.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.id === v.id); });
    }

    m.variants.forEach(function (v) {
      var b = document.createElement('button');
      b.dataset.id = v.id; b.title = v.name; b.setAttribute('aria-label', v.name + (v.liningName ? ', fodera ' + v.liningName : '')); b.style.backgroundImage = 'url(' + v.thumb + ')';
      b.onclick = function () { state.v = v; state.i = 0; show(); history.replaceState(null, '', '?v=' + v.id); };
      sw.appendChild(b);
    });

    add.addEventListener('click', function () { Cart.add(state.v.id); });
    show();
  }

  window.Cart = Cart;

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('#bag-btn')) return Cart.open();
    if (t.closest('[data-close]')) return Cart.close();
    var inc = t.closest('[data-inc]'), dec = t.closest('[data-dec]'), rm = t.closest('[data-rm]');
    if (inc) Cart.step(inc.dataset.inc, 1);
    if (dec) Cart.step(dec.dataset.dec, -1);
    if (rm) Cart.remove(rm.dataset.rm);
    var more = t.closest('[data-more]'); if (more) Cart.add(more.dataset.more);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') Cart.close(); });
  // carrello modificato in un'altra scheda
  window.addEventListener('storage', function (e) { if (e.key === KEY) Cart.render(); });
  // i link del menu verso la stessa pagina scorrono senza ricaricarla, così la borsa creata non si perde
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="/#"]');
    if (!a || location.pathname !== '/' || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var target = document.getElementById(a.hash.slice(1));
    if (target) { e.preventDefault(); target.scrollIntoView(); }
  });

  document.addEventListener('DOMContentLoaded', function () {
    Cart.render();

    document.querySelectorAll('.card').forEach(function (card) {
      card.addEventListener('mouseenter', function () { tint(card.dataset.color); });
      card.addEventListener('mouseleave', function () { tint(null); });
    });
    // collezione: due categorie, poi le borse di quella scelta
    var cats = document.getElementById('cats'), grid = document.getElementById('grid'), swap;
    function pickCat(slug) {
      cats.classList.add('picked');
      cats.querySelectorAll('.cat').forEach(function (c) { var on = c.dataset.cat === slug; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
      grid.classList.add('leaving'); clearTimeout(swap);
      swap = setTimeout(function () {
        var i = 0;
        grid.querySelectorAll('.card').forEach(function (c) { c.hidden = c.dataset.model !== slug; if (!c.hidden) c.style.setProperty('--k', Math.min(i++, 14)); });
        grid.hidden = false; grid.classList.remove('leaving');
      }, grid.hidden ? 0 : 200);
    }
    if (cats) {
      cats.addEventListener('click', function (e) { var b = e.target.closest('.cat'); if (!b || b.classList.contains('on')) return;
        pickCat(b.dataset.cat);
        // tornando indietro da una borsa si ritrova la stessa categoria
        history.replaceState(null, '', '/?c=' + b.dataset.cat + '#collezione');
      });
      var c0 = new URLSearchParams(location.search).get('c');
      if (c0 && cats.querySelector('[data-cat="' + CSS.escape(c0) + '"]')) { pickCat(c0); document.getElementById('collezione').scrollIntoView({ behavior: 'instant' }); }
    }

    // riflesso del vetro che segue il puntatore
    document.addEventListener('pointermove', function (e) {
      var g = e.target.closest && e.target.closest('.btn, .cfg-view button, .bag-btn, .nav-pill'); if (!g) return;
      var r = g.getBoundingClientRect(); g.style.setProperty('--mx', (e.clientX - r.left) + 'px'); g.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });

    if (window.MODEL) initProduct();

    // ordine via email: il pagamento online arriverà più avanti
    var orderText = function () {
      var items = Cart.items(), total = items.reduce(function (n, x) { return n + x.qty * x.price; }, 0);
      return ['Ciao Roberta! Vorrei ordinare:', ''].concat(items.map(function (x) {
        return '- ' + x.name + ', ' + x.variant + ' (cod. ' + x.id + ') x' + x.qty + ': ' + eur(x.price * x.qty);
      }), ['', 'Subtotale: ' + eur(total) + ' (spedizione esclusa)', '', 'Nome:', 'Indirizzo di spedizione:', 'Telefono:']).join('\n');
    };
    document.getElementById('checkout-btn').addEventListener('click', function () {
      location.href = mailTo('Ordine dal sito Robi', orderText());
      // senza un programma di posta il link non fa nulla: si offre l'alternativa
      document.getElementById('drawer-copy').textContent = 'Copia l’ordine';
      document.getElementById('drawer-sent').hidden = false;
    });
    document.getElementById('drawer-copy').addEventListener('click', function () { copyText(orderText(), this); });
  });
})();

/* ===== CONFIGURATORE ===== */
(function () {
  var root = document.getElementById('cfg');
  if (!root || !window.PRODUCTS || !window.CONFIG) return;
  var P = window.PRODUCTS, C = window.CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var by = function (list, id) { return list.find(function (x) { return x.id === id; }); };

  /* ---------- stato ---------- */
  var st = { step: 'modello', model: P[0].slug, view: 'out', group: 'tutti', sent: false, form: {}, mail: null };
  var model = function () { return P.find(function (m) { return m.slug === st.model; }); };
  var conf = function () { return C[st.model]; };
  var outer = function () { return by(conf().outer, st.outer); };
  var strap = function () { return by(conf().straps, st.strap); };
  var lining = function () { return by(conf().linings, st.lining); };
  var hasInside = function () { return conf().linings.length > 0; };
  // fodera, tracolla, bottone e targhetta seguono il consiglio finché non li scelgono loro
  function setOuter(id) { var o = by(conf().outer, id); st.outer = o.id; if (!st.ownStrap) st.strap = o.strap; if (hasInside() && !st.ownLining) setLining(o.lining); }
  function setLining(id) { st.lining = id; if (!st.ownButton) st.button = lining().button; if (!st.ownTag) st.tag = lining().tag; }
  // tessuto con cui si apre ogni modello
  var firstOuter = function (slug) { return C[slug].outer[slug === 'pochette' ? 2 : 0].id; };
  function setModel(slug) { st.model = slug; st.group = 'tutti'; st.pocket = 'fodera'; st.example = st.ownLining = st.ownStrap = st.ownButton = st.ownTag = false; st.view = 'out'; setOuter(firstOuter(slug)); }
  function steps() {
    var s = [['modello', 'Modello'], ['tessuto', 'Tessuto']];
    if (hasInside()) s.push(['interno', 'Interno']);
    s.push(['tracolla', hasInside() ? 'Tracolla' : 'Manici']);
    if (hasInside()) s.push(['dettagli', 'Dettagli']);
    s.push(['richiesta', 'Richiesta']);
    return s;
  }
  var stepIndex = function () { return steps().findIndex(function (s) { return s[0] === st.step; }); };

  /* ---------- la borsa: foto vere dei tessuti sulla sagoma della pochette ---------- */
  // contorni ricavati dalle foto vere: borsa aperta dall'alto e tasca interna
  var MOUTH = 'M59 396L65 379L73 363L82 347L91 332L102 317L114 304L126 290L139 277L152 264L165 251L179 239L192 227L205 215L219 203L233 192L246 181L260 170L274 160L289 149L303 139L318 130L333 121L348 112L364 103L380 95L396 88L413 80L430 74L447 68L464 62L481 57L499 53L517 49L535 46L552 44L570 43L588 43L605 45L623 48L640 53L656 58L673 65L689 73L705 82L720 91L735 101L750 111L765 121L779 132L793 143L807 155L820 167L833 179L846 192L857 205L869 219L880 233L890 248L900 263L910 278L918 294L926 310L933 326L939 343L944 360L949 377L952 395L955 412L956 430L956 448L955 466L953 484L949 502L943 519L936 536L927 551L918 567L907 581L896 594L884 607L871 619L858 630L844 641L830 652L815 662L800 672L785 681L769 691L754 700L738 709L722 719L706 728L690 737L674 746L658 754L641 761L625 768L608 774L591 779L574 782L557 785L539 786L522 787L504 786L486 784L469 781L451 777L434 773L417 768L400 762L383 756L366 749L350 742L334 735L318 726L302 718L287 709L272 699L257 689L242 679L228 668L214 657L200 645L186 633L173 621L160 608L148 596L135 582L123 569L112 555L100 541L89 527L79 512L70 497L62 481L57 465L53 449L53 431L55 413Z';
  var POCKET = 'M177 379Q500 366 858 372Q862 600 886 846Q540 836 185 833Q180 600 177 379Z';
  var ribbonPath = function (d, w, s) {
    return '<g fill="none" stroke-linecap="round"><path d="' + d + '" stroke="' + s.color + '" stroke-width="' + w + '"/><path d="' + d + '" stroke="#fff" stroke-opacity=".13" stroke-width="' + w + '" stroke-linecap="butt" stroke-dasharray="2 5"/><path d="' + d + '" stroke="#000" stroke-opacity=".16" stroke-width="' + w + '" stroke-linecap="butt" stroke-dasharray="1 6"/></g>';
  };
  function outside(o, s) {
    var tab = function (x, a) { return '<rect x="' + (x - 22) + '" y="318" width="44" height="74" rx="9" fill="' + s.color + '" transform="rotate(' + a + ' ' + x + ' 355)"/><path d="M' + (x - 15) + ' 380h30" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="6 4" transform="rotate(' + a + ' ' + x + ' 355)"/>'; };
    return '<svg viewBox="-60 10 1020 1200" role="img" aria-label="La pochette vista da fuori"><ellipse class="cfg-shadow" cx="450" cy="1160" rx="360" ry="20"/>' + ribbonPath('M44 372C-30 -70 930 -70 856 372', 34, s) +
      '<image href="' + o.body + '" y="340" width="900" height="820" preserveAspectRatio="none"/>' + tab(44, -6) + tab(856, 6) + '</svg>';
  }
  function above(o, s, li) {
    return '<svg viewBox="-60 -20 1120 920" role="img" aria-label="La pochette aperta, vista dall’alto"><defs><pattern id="rim" patternUnits="userSpaceOnUse" x="-90" y="-60" width="1200" height="1150"><image href="' + o.body + '" width="1200" height="1150" preserveAspectRatio="none"/></pattern></defs>' +
      '<path class="cfg-shadow" d="' + MOUTH + '" transform="translate(6 34)" stroke="#3c1428" stroke-width="30"/>' +
      ribbonPath('M66 408C-34 372 -34 486 62 470', 24, s) + ribbonPath('M944 398C1040 372 1040 500 944 480', 24, s) +
      '<g fill="none" stroke-linejoin="round"><path d="' + MOUTH + '" stroke="url(#rim)" stroke-width="42"/><path d="' + MOUTH + '" stroke="#000" stroke-opacity=".28" stroke-width="42"/><path d="' + MOUTH + '" stroke="url(#rim)" stroke-width="34"/></g>' +
      '<image href="' + li.dentro + '" width="1000" height="846"/><image href="/img/shop/view/dentro/bottoni-' + st.button + '.webp" width="1000" height="846"/></svg>';
  }
  function real(m, fabric) {
    var same = m.variants.filter(function (v) { return v.fabricId === fabric; });
    return same.find(function (v) { return v.lining === st.lining; }) || same[0] || m.variants[0];
  }
  function photo(li) { return '<img class="cfg-photo" src="' + esc(li.img) + '" alt="Foto della fodera ' + esc(li.name) + '">'; }
  // la borsa rovesciata, come nelle foto vere: fascia del tessuto esterno, fodera, tasca, bottone e targhetta
  function pocketView(o, li, pocket) {
    // cucite a mano: ogni fodera ha verso, proporzioni e posizioni un po' diverse
    var n = conf().linings.indexOf(li), r = function (k, a) { return +((((n * k) % 11) / 5 - 1) * a).toFixed(3); };
    var tilt = 'rotate(' + r(3, 1.3) + ' 500 200)', size = 'translate(500 200) scale(' + (1 + r(7, .03)).toFixed(3) + ' ' + (1 + r(5, .07)).toFixed(3) + ') translate(-500 -200)';
    var side = n % 2 ? ' translate(1000 0) scale(-1 1)' : '', py = 422 + 222 * r(5, .07), tx = r(4, 9) - (n % 2 ? 16 : 0);
    var band = 'M34 96Q34 58 74 54Q500 22 926 54Q966 58 966 96L958 214Q500 176 42 214Z';
    return '<svg viewBox="0 10 1000 960" role="img" aria-label="L’interno della pochette con la tasca, il bottone e la targhetta"><defs><clipPath id="band"><path d="' + band + '"/></clipPath><clipPath id="pk"><path d="' + POCKET + '"/></clipPath>' +
      '<linearGradient id="fold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>' +
      '<filter id="hw" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="2" dy="5" stdDeviation="4" flood-color="#1e0a14" flood-opacity=".5"/></filter></defs>' +
      '<ellipse class="cfg-shadow" cx="510" cy="926" rx="330" ry="22" transform="' + size + '"/><g transform="' + tilt + ' ' + size + side + '"><image href="' + li.tasca + '" width="1000" height="985"/>' +
      (pocket === 'esterno' ? '<path d="' + POCKET + '" fill="#000" fill-opacity=".35" transform="translate(0 5)" style="filter:blur(4px)"/><image href="' + o.body + '" x="60" y="330" width="920" height="838" preserveAspectRatio="none" clip-path="url(#pk)"/><image href="/img/shop/view/tasca/ombre.webp" width="1000" height="985" clip-path="url(#pk)"/>' : '') + '</g>' +
      '<path d="M46 208Q500 172 954 208L950 232Q500 196 50 232Z" fill="#000" fill-opacity=".4" style="filter:blur(7px)"/>' +
      '<g clip-path="url(#band)"><image href="' + o.body + '" x="0" y="-10" width="1000" height="911" preserveAspectRatio="none"/><path d="' + band + '" fill="url(#fold)"/></g>' +
      '<path d="M46 200Q500 162 954 200" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-dasharray="9 6"/>' +
      '<image href="' + by(conf().buttons, st.button).img + '" x="' + (446 + r(6, 16)) + '" y="' + (242 + r(2, 8)) + '" width="96" height="96" filter="url(#hw)"/>' +
      '<image href="' + by(conf().tags, st.tag).img + '" x="' + (380 + tx) + '" y="' + (py - 38).toFixed(1) + '" width="256" height="76" transform="' + tilt + ' rotate(' + (r(9, 2) - 1) + ' ' + (508 + tx) + ' ' + py.toFixed(1) + ')" filter="url(#hw)"/></svg>';
  }
  var shown = {};
  function draw() {
    var o = outer(), s = strap(), m = model(), html;
    // primo passaggio: la foto vera della borsa; l'anteprima arriva con i tessuti
    var first = hasInside() && st.step === 'modello';
    if (first) html = '<img src="' + esc(real(m, st.outer).images[0]) + '" alt="' + esc(m.name + ', ' + o.name) + '">';
    else if (hasInside()) html = st.view === 'in' ? (st.example ? above(o, s, lining()) : photo(lining())) : st.view === 'pocket' ? pocketView(o, lining(), st.pocket) : outside(o, s);
    else html = '<img src="' + esc(o.photo[s.id]) + '" alt="Anteprima ' + esc(m.name) + ', ' + esc(o.name) + '">';
    var box = $('cfg-bag');
    if (shown.html !== html) {
      box.innerHTML = html;
      // solo una dissolvenza leggera quando l'immagine cambia davvero
      if (shown.html && box.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) box.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      shown = { html: html };
    }
    // di base la foto vera; "Esempio" mostra la fodera dentro la borsa aperta
    var peek = $('cfg-peek'), inPhoto = hasInside() && st.view === 'in' && !st.example;
    peek.hidden = !hasInside() || st.view !== 'in';
    $('cfg-stage').classList.toggle('photo', inPhoto);
    if (!peek.hidden) { peek.firstElementChild.src = st.example ? lining().thumb : lining().dentro; peek.lastElementChild.textContent = st.example ? 'Foto vera' : 'Esempio'; peek.classList.toggle('is-photo', st.example); }
    $('cfg-stage').classList.toggle('real', first);
    $('cfg-view').hidden = !hasInside() || first;
    $('cfg-view').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.view === st.view); b.setAttribute('aria-pressed', b.dataset.view === st.view); });
    $('cfg-note').hidden = !hasInside() || first || st.view !== 'pocket';
    $('cfg-label').innerHTML = '<small>' + esc(m.name) + '</small>' + esc(o.name) + '<span>' + (hasInside() ? 'Fodera ' + esc(lining().name.toLowerCase()) : 'Stesso tessuto anche dentro') + '</span>';
    $('cfg-price').textContent = '€ ' + m.price;
    window.setTint(o.color);
  }

  /* ---------- pannelli ---------- */
  function swatch(x, a, on) {
    return '<button class="sw' + (on ? ' on' : '') + '" data-a="' + a + '" data-v="' + x.id + '" aria-pressed="' + on + '"><i style="' +
      (x.thumb ? 'background-image:url(' + x.thumb + ')' : 'background:' + x.color) + '"></i><span>' + esc(x.name) + '</span></button>';
  }
  var grid = function (list, a, id) { return '<div class="sws">' + list.map(function (x) { return swatch(x, a, x.id === id); }).join('') + '</div>'; };
  var panels = {
    modello: function () {
      return '<div class="cfg-models">' + P.map(function (m) {
        var v = real(m, firstOuter(m.slug));
        return '<button class="cfg-model' + (st.model === m.slug ? ' on' : '') + '" data-a="model" data-v="' + m.slug + '" aria-pressed="' + (st.model === m.slug) + '"><img src="' + v.card + '" alt=""><strong>' + esc(m.name) + '</strong><small>' + esc(m.type) + ' · € ' + m.price + '</small></button>';
      }).join('') + '</div><p class="cfg-hint">Scegli la forma, poi le stoffe: sono tutti tessuti veri, fotografati da vicino.</p>';
    },
    tessuto: function () {
      var c = conf(), list = c.outer.filter(function (o) { return st.group === 'tutti' || o.group === st.group; });
      return (c.groups.length ? '<div class="cfg-fams">' + c.groups.map(function (g) { return '<button class="fam' + (st.group === g[0] ? ' on' : '') + '" data-a="group" data-v="' + g[0] + '">' + g[1] + '</button>'; }).join('') + '</div>' : '') + grid(list, 'outer', st.outer);
    },
    interno: function () {
      return '<h3 class="cfg-h">Fodera</h3>' + grid(conf().linings, 'lining', st.lining) +
        '<h3 class="cfg-h">Tasca interna</h3>' + grid([{ id: 'fodera', name: 'Come la fodera', thumb: lining().thumb }, { id: 'esterno', name: 'Come l’esterno', thumb: outer().thumb }], 'pocket', st.pocket);
    },
    tracolla: function () { return '<h3 class="cfg-h">' + (hasInside() ? 'Tracolla' : 'Manici') + '</h3>' + grid(conf().straps, 'strap', st.strap); },
    dettagli: function () {
      var row = function (list, a, id, tip) {
        return '<div class="hws hws-' + a + '">' + list.map(function (x) {
          return '<button class="hw' + (x.id === id ? ' on' : '') + '" data-a="' + a + '" data-v="' + x.id + '" aria-pressed="' + (x.id === id) + '"><img src="' + x.img + '" alt=""><span>' + esc(x.name) + '</span>' + (x.id === tip ? '<em>Consigliato</em>' : '') + '</button>';
        }).join('') + '</div>';
      };
      return '<p class="cfg-hint">Li abbiamo già abbinati noi alla tua fodera. Se ti piacciono così, vai avanti.</p><h3 class="cfg-h">Bottone</h3>' + row(conf().buttons, 'button', st.button, lining().button) +
        '<h3 class="cfg-h">Targhetta</h3>' + row(conf().tags, 'tag', st.tag, lining().tag).replace('Consigliato', 'Consigliata');
    },
    richiesta: function () {
      var f = function (n) { return esc(st.form[n]); }, made = ready();
      return '<div class="cfg-sumchips">' + rows().map(function (r) { return '<span><small>' + esc(r[0]) + '</small>' + esc(r[1]) + '</span>'; }).join('') + '</div>' + made +
        '<h3 class="cfg-h">' + (made ? 'Oppure fattela' : 'Fattela') + ' cucire così</h3><form id="cfg-form" class="cfg-form" novalidate>' +
        '<label>Nome<input name="name" required autocomplete="name" value="' + f('name') + '"></label>' +
        '<label>Email<input name="email" type="email" required autocomplete="email" value="' + f('email') + '"></label>' +
        '<label>Telefono<input name="phone" type="tel" autocomplete="tel" placeholder="facoltativo" value="' + f('phone') + '"></label>' +
        '<label>Entro quando<input name="when" placeholder="facoltativo" value="' + f('when') + '"></label>' +
        '<label class="wide">Note<textarea name="note" rows="2" placeholder="Un’occasione, una richiesta particolare…">' + f('note') + '</textarea></label><button type="submit" hidden></button></form>';
    }
  };

  /* ---------- borse già pronte ---------- */
  function ready() {
    var m = model(), o = outer(), made = m.variants.filter(function (v) { return v.stock > 0; });
    if (!made.length) return '';
    var same = made.filter(function (v) { return v.fabricId === st.outer; });
    var groupOf = function (v) { var x = by(conf().outer, v.fabricId); return x && x.group; };
    var near = made.filter(function (v) { return v.fabricId !== st.outer && groupOf(v) === o.group; })
      .sort(function (a, b) { return (b.lining === st.lining) - (a.lining === st.lining); }).slice(0, Math.max(0, 4 - same.length));
    var card = function (v) {
      var exact = v.fabricId === st.outer && v.lining === st.lining && v.strap === st.strap;
      return '<div class="ready' + (exact ? ' exact' : '') + '"><a href="/borse/' + m.slug + '/?v=' + v.id + '"><img src="' + v.card + '" alt="' + esc(v.name) + '" loading="lazy"></a><div><strong>' + esc(v.name) + '</strong><small>' +
        (v.liningName ? 'Fodera ' + esc(v.liningName.toLowerCase()) : esc(v.fabric)) + (exact ? ' · proprio la tua!' : '') + '</small><button class="cfg-link" data-a="add" data-v="' + v.id + '">Prendi questa · € ' + (v.price || m.price) + '</button></div></div>';
    };
    return (same.length ? '<h3 class="cfg-h">Già pronte in questo tessuto</h3><div class="readies">' + same.map(card).join('') + '</div>' : '') +
      (near.length ? '<h3 class="cfg-h">Pronte e simili</h3><div class="readies">' + near.map(card).join('') + '</div>' : '');
  }

  /* ---------- richiesta ---------- */
  function rows() {
    var r = [['Modello', model().name], ['Tessuto', outer().name]];
    if (hasInside()) r.push(['Fodera', lining().name], ['Tasca', st.pocket === 'esterno' ? 'Come l’esterno' : 'Come la fodera']);
    r.push([hasInside() ? 'Tracolla' : 'Manici', strap().name]);
    if (hasInside()) r.push(['Bottone', by(conf().buttons, st.button).name], ['Targhetta', by(conf().tags, st.tag).name]);
    return r;
  }
  function mailto() { return mailTo(st.mail.subj, st.mail.text); }
  function thanks() {
    return '<div class="cfg-thanks"><svg class="cfg-ok" viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l8 8 15-16"/></svg><h3>Richiesta pronta</h3>' +
      '<p>Si è aperta la tua email: premi invia e Roberta ti risponde.</p><p>Non si è aperta? Copia il riepilogo e scrivi a <strong>' + esc(window.SHOP_EMAIL) + '</strong></p><div class="cfg-actions"><a class="btn" href="' + esc(mailto()) + '">Riapri email</a><button class="btn btn-ghost" data-a="copy">Copia riepilogo</button></div>' +
      '<button class="cfg-link" data-a="again">Crea un’altra borsa</button></div>' + ready();
  }
  function send() {
    var form = $('cfg-form'); if (!form.reportValidity()) return;
    var f = st.form;
    st.mail = { subj: 'Richiesta borsa su misura: ' + model().name + ', ' + outer().name,
      text: ['Ciao Roberta! Vorrei una borsa cucita così:', ''].concat(rows().map(function (r) { return r[0] + ': ' + r[1]; }),
        ['Prezzo sul sito: € ' + model().price, '', 'Nome: ' + f.name, 'Email: ' + f.email, 'Telefono: ' + (f.phone || '-'), 'Entro quando: ' + (f.when || '-'), 'Note: ' + (f.note || '-')]).join('\n') };
    st.sent = true; render(true); location.href = mailto();
  }

  /* ---------- render / navigazione ---------- */
  function render(top) {
    var el = $('cfg-body'), y = el.scrollTop, all = steps(), i = stepIndex();
    el.innerHTML = st.sent ? thanks() : panels[st.step](); el.scrollTop = top ? 0 : y;
    $('cfg-tabs').hidden = $('cfg-foot').hidden = st.sent;
    var tabs = $('cfg-tabs'), sig = all.join();
    if (tabs.dataset.sig !== sig) {
      tabs.dataset.sig = sig; tabs.style.setProperty('--n', all.length);
      tabs.innerHTML = all.map(function (s) { return '<button data-step="' + s[0] + '"><i></i>' + s[1] + '</button>'; }).join('');
    }
    tabs.style.setProperty('--i', i);
    [].forEach.call(tabs.children, function (b, k) { b.className = k === i ? 'on' : k < i ? 'done' : ''; if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    $('cfg-prev').disabled = i === 0; $('cfg-next').textContent = st.step === 'richiesta' ? 'Invia richiesta' : 'Avanti';
  }
  function go(step) { st.step = step; st.view = step === 'interno' ? 'in' : step === 'dettagli' ? 'pocket' : 'out'; st.example = false; render(true); draw();
    // on phones the page itself scrolls: bring the new step back into view
    var y = root.getBoundingClientRect().top;
    if (y < 0) window.scrollBy({ top: y, behavior: 'instant' });
  }
  var set = {
    model: function (v) { if (v !== st.model) setModel(v); }, group: function (v) { st.group = v; },
    outer: function (v) { setOuter(v); st.view = 'out'; }, lining: function (v) { st.ownLining = true; setLining(v); if (st.view === 'out') st.view = 'in'; },
    pocket: function (v) { st.pocket = v; st.view = 'pocket'; }, strap: function (v) { st.strap = v; st.ownStrap = true; st.view = 'out'; },
    button: function (v) { st.button = v; st.ownButton = true; st.view = 'pocket'; }, tag: function (v) { st.tag = v; st.ownTag = true; st.view = 'pocket'; }
  };
  root.addEventListener('click', function (e) {
    var s = e.target.closest('[data-step]'), w = e.target.closest('[data-view]'), b = e.target.closest('[data-a]');
    if (s) return go(s.dataset.step);
    if (w) { st.view = w.dataset.view; return draw(); }
    if (!b) return;
    var a = b.dataset.a, v = b.dataset.v, all = steps(), i = stepIndex();
    if (set[a]) {
      set[a](v); draw();
      // scelta di un tessuto: aggiorna solo l'evidenziazione, così l'anello si anima
      if (a === 'model' || a === 'group') render();
      else {
        root.querySelectorAll('[data-a="' + a + '"]').forEach(function (x) { var on = x.dataset.v === v; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        var pt = a === 'lining' && root.querySelector('[data-a="pocket"][data-v="fodera"] i'); if (pt) pt.style.backgroundImage = 'url(' + lining().thumb + ')';
      }
      // il ridisegno perde il fuoco: lo si rimette solo a chi usa la tastiera
      var f = root.querySelector('[data-a="' + a + '"][data-v="' + v + '"]'); if (f && f !== b && e.detail === 0) f.focus({ preventScroll: true });
    }
    else if (a === 'peek') { st.example = !st.example; draw(); }
    else if (a === 'prev') { if (i > 0) go(all[i - 1][0]); }
    else if (a === 'next') { if (st.step === 'richiesta') send(); else go(all[i + 1][0]); }
    else if (a === 'add') window.Cart.add(v);
    else if (a === 'copy') { copyText(st.mail.text, b); }
    else if (a === 'again') { st.sent = false; go('modello'); }
  });
  root.addEventListener('input', function (e) { if (e.target.closest('#cfg-form')) st.form[e.target.name] = e.target.value; });
  root.addEventListener('submit', function (e) { e.preventDefault(); send(); });

  /* ---------- avvio (/?v=pochette-518#crea) ---------- */
  setModel(st.model);
  var qv = new URLSearchParams(location.search).get('v');
  P.forEach(function (m) {
    var v = by(m.variants, qv); if (!v) return;
    setModel(m.slug); setOuter(v.fabricId); st.strap = v.strap; if (v.lining) setLining(v.lining); st.step = 'tessuto';
  });
  render(true); draw();
})();

// ===== CUSTOM JS CURSOR =====
(function() {
  const cursor = document.getElementById('custom-cursor');
  // on touch screens the cursor is hidden: no point animating it
  if (!cursor || !matchMedia('(pointer: fine)').matches) return;

  let mouseX = 0, mouseY = 0;
  let cursorX = 0, cursorY = 0;

  // Update target mouse position
  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    cursor.style.opacity = '1'; // Show cursor on first move
  });

  // Hide when leaving window
  document.addEventListener('mouseleave', () => cursor.style.opacity = '0');
  document.addEventListener('mouseenter', () => cursor.style.opacity = '1');

  // Smooth animation loop
  function animateCursor() {
    // Lerp (Linear Interpolation) for a smooth, trailing effect
    cursorX += (mouseX - cursorX) * 0.25;
    cursorY += (mouseY - cursorY) * 0.25;

    // Apply position
    cursor.style.left = `${cursorX}px`;
    cursor.style.top = `${cursorY}px`;

    requestAnimationFrame(animateCursor);
  }
  animateCursor();

  // Delegated, so it also works on content the configurator re-renders
  document.addEventListener('mouseover', (e) => {
    document.body.classList.toggle('cursor-hover', !!e.target.closest('a, button'));
  });
})();

// ===== LENIS SMOOTH SCROLL =====
(function() {
  if (typeof Lenis === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var lenis = new Lenis({
    lerp: 0.08,
    wheelMultiplier: 0.9,
    smoothWheel: true,
    syncTouch: false
  });

  // Start the animation loop
  function raf(time) {
    lenis.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);
  
})();
