// Pre-inyectar navbar desde caché antes de DOMContentLoaded.
// main.js se ejecuta con defer (DOM ya parseado), así que el placeholder ya existe.
(function () {
  var cached = sessionStorage.getItem('__comp_navbar.html');
  if (cached) {
    var el = document.getElementById('navbar-placeholder');
    if (el) el.innerHTML = cached;
  }
}());

document.addEventListener('DOMContentLoaded', () => {

  // ==========================================
  // 0. ANTI-SPAM: MARCA DE TIEMPO EN FORMULARIOS
  // ==========================================
  document.querySelectorAll('form[action="enviar.php"] input[name="form_ts"]').forEach((input) => {
    input.value = Date.now();
  });

  // ==========================================
  // 1. CARGA DE COMPONENTES (Navbar y Footer)
  // ==========================================
  function loadComponent(url, elementId) {
    const element = document.getElementById(elementId);
    if (!element) return;

    const cacheKey = '__comp_' + url;
    const cached = sessionStorage.getItem(cacheKey);

    function inject(html, force) {
      // El placeholder del footer trae un respaldo estático (para los crawlers que no
      // ejecutan JS). Cuenta como vacío: siempre hay que reemplazarlo por el real.
      const soloRespaldo = element.querySelector('[data-footer-fallback]') !== null;

      // No re-inyectar si el IIFE ya lo hizo (evita parpadeo y doble animación),
      // salvo que forcemos la actualización porque el HTML cambió respecto al caché.
      if (force || soloRespaldo || !element.innerHTML.trim()) element.innerHTML = html;
      if (elementId === 'navbar-placeholder') {
        initMobileMenu();
        initScrollNav();
        initHashScroll();
        updateNavHeightVar();
        window.addEventListener('resize', updateNavHeightVar, { passive: true });
        setTimeout(initActiveLinks, 500);
      }
    }

    if (cached) inject(cached);

    fetch(url, { cache: 'no-cache' })
      .then(r => { if (!r.ok) throw new Error('Error al cargar ' + url); return r.text(); })
      .then(data => {
        const changed = data !== cached;
        sessionStorage.setItem(cacheKey, data);
        // Si no había caché, ya se inyectó abajo con force=true.
        // Si había caché pero el contenido cambió (el archivo se actualizó), reemplazamos.
        if (!cached || changed) inject(data, true);
      })
      .catch(err => console.error('Error cargando componente:', err));
  }

  loadComponent('navbar.html', 'navbar-placeholder');
  loadComponent('footer.html', 'footer-placeholder');


  // ==========================================
  // 2. SCRIPTS DEL NAVBAR
  // ==========================================
  function initMobileMenu() {
    const btn = document.getElementById('menu-toggle');
    const menu = document.getElementById('mobile-menu');
    if (!btn || !menu) return;

    btn.addEventListener('click', () => {
      if (menu.classList.contains('max-h-0')) {
        menu.classList.remove('max-h-0'); menu.classList.add('max-h-[500px]');
      } else {
        menu.classList.add('max-h-0'); menu.classList.remove('max-h-[500px]');
      }
    });

    document.querySelectorAll('#mobile-menu a').forEach(link => {
      link.addEventListener('click', () => {
        menu.classList.add('max-h-0'); menu.classList.remove('max-h-[500px]');
      });
    });
  }

  function initScrollNav() {
    const nav = document.getElementById('main-nav');
    if (!nav) return;

    // Optimización: Solo cambia la clase si es necesario
    window.addEventListener('scroll', () => {
      if (window.scrollY > 50) {
        if(!nav.classList.contains('bg-black/90')) nav.classList.add('bg-black/90', 'backdrop-blur-md', 'shadow-lg');
      } else {
        if(nav.classList.contains('bg-black/90')) nav.classList.remove('bg-black/90', 'backdrop-blur-md', 'shadow-lg');
      }
    }, { passive: true }); // 'passive: true' mejora el rendimiento en móviles
  }

  // ==========================================
  // 2b. SCROLL A SECCIÓN DESCONTANDO EL NAV FIJO
  // ==========================================
  // Los enlaces del nav/footer apuntan a index.html#seccion (para que
  // funcionen igual desde cualquier página interior). Esto corrige el
  // aterrizaje: sin esto, el salto nativo del navegador deja la sección
  // tapada bajo el nav fijo, o no calza exacto si el layout aún se está
  // acomodando (imágenes/fuentes cargando).
  function updateNavHeightVar() {
    const nav = document.getElementById('main-nav');
    if (!nav) return;
    // Medimos solo la fila persistente (logo + links + botón hamburguesa),
    // nunca el nav completo: si el menú mobile está abierto, su alto se
    // suma al de #main-nav y el aterrizaje deja de calzar bajo la barra.
    const row = document.getElementById('nav-bar-row');
    const mobileMenu = document.getElementById('mobile-menu');
    if (row) {
      const navStyles = getComputedStyle(nav);
      const paddingY = (parseFloat(navStyles.paddingTop) || 0) + (parseFloat(navStyles.paddingBottom) || 0);
      // El margen superior del menú mobile ocupa espacio incluso colapsado
      // (max-height:0 no recorta márgenes), así que también cuenta.
      const menuMarginTop = mobileMenu ? (parseFloat(getComputedStyle(mobileMenu).marginTop) || 0) : 0;
      document.documentElement.style.setProperty('--nav-h', (row.offsetHeight + paddingY + menuMarginTop) + 'px');
    } else {
      document.documentElement.style.setProperty('--nav-h', nav.offsetHeight + 'px');
    }
  }

  function scrollToHash(hash, smooth) {
    const id = (hash || '').replace('#', '');
    const target = id && document.getElementById(id);
    if (!target) return false;

    updateNavHeightVar();
    target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    return true;
  }

  function initHashScroll() {
    document.querySelectorAll('#main-nav a[href*="#"]').forEach(link => {
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href') || '';
        const hashIndex = href.indexOf('#');
        if (hashIndex === -1) return;
        const hash = href.slice(hashIndex);

        // Si la sección no existe en esta página (estamos en una página
        // interior), dejamos que el navegador navegue a index.html normal.
        if (!document.getElementById(hash.slice(1))) return;

        e.preventDefault();
        history.pushState(null, '', hash);
        scrollToHash(hash, true);
      });
    });
  }

  // Al cargar la página con un hash en la URL (ej. llegando desde una
  // página interior a index.html#propiedades), corregimos el aterrizaje
  // una vez que la carga (imágenes/fuentes) se asienta.
  window.addEventListener('load', () => {
    if (!location.hash) return;
    scrollToHash(location.hash, false);
    setTimeout(() => scrollToHash(location.hash, false), 350);
  });

  // ==========================================
  // 3. SCROLL SPY OPTIMIZADO (Solución al "Golpe")
  // ==========================================
  function initActiveLinks() {
    if (!document.getElementById('inicio')) return;

    const sections = document.querySelectorAll('section, header');
    const navLinks = document.querySelectorAll('#main-nav a');
    let ticking = false; // Variable de control para el rendimiento

    window.addEventListener('scroll', () => {
      // Si ya hay una actualización pendiente, no hacemos nada
      if (!ticking) {
        window.requestAnimationFrame(() => {
          updateActiveLinks(sections, navLinks);
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });
  }

  // Función separada para limpiar la lógica
  function updateActiveLinks(sections, navLinks) {
    let current = '';

    // A. Detectar sección actual
    sections.forEach(section => {
      const sectionTop = section.offsetTop;
      const sectionHeight = section.clientHeight;
      // Ajuste: detectamos si el usuario está viendo el tercio superior de la sección
      if (window.scrollY >= (sectionTop - 200)) {
        current = section.getAttribute('id');
      }
    });

    // B. Si estamos arriba del todo
    if (window.scrollY < 100) current = 'inicio';

    // C. Pintar enlaces
    navLinks.forEach(link => {
      const href = link.getAttribute('href');
      const linkId = href.includes('#') ? href.split('#')[1] : '';
      if (!linkId) return;

      const isButton = link.classList.contains('bg-orange-600') || link.classList.contains('bg-white');

      if (current === linkId) {
          if (isButton) {
              // Solo cambiamos si no tiene ya la clase (evita parpadeo)
              if(!link.classList.contains('bg-white')) {
                  link.classList.remove('bg-orange-600', 'text-white', 'hover:bg-orange-700');
                  link.classList.add('bg-white', 'text-gray-900', 'hover:bg-gray-100');
              }
          } else {
              // Enlace de texto (desktop o mobile): color naranja = "estás aquí".
              link.classList.add('text-orange-400', 'font-bold');
              link.classList.remove('text-white');
              if (link.classList.contains('border-b-2')) {
                  // Solo el nav desktop usa el subrayado inferior.
                  link.classList.add('border-orange-400');
                  link.classList.remove('border-transparent');
              }
          }
      } else {
          if (isButton) {
              if(!link.classList.contains('bg-orange-600')) {
                  link.classList.add('bg-orange-600', 'text-white', 'hover:bg-orange-700');
                  link.classList.remove('bg-white', 'text-gray-900', 'hover:bg-gray-100');
              }
          } else {
              link.classList.add('text-white');
              link.classList.remove('text-orange-400', 'font-bold');
              if (link.classList.contains('border-b-2')) {
                  link.classList.add('border-transparent');
                  link.classList.remove('border-orange-400');
              }
          }
      }
    });
  }


  // ==========================================
  // 4. LÓGICA CARRUSELES (Swiper)
  // ==========================================
  // Se mantiene igual, son librerías optimizadas
  if (document.querySelector('.mySwiper')) {
    var heroGsapReady = typeof gsap !== 'undefined';

    function animateHeroSlide(swiper) {
      const slide = swiper.slides[swiper.activeIndex];
      if (!slide) return;

      if (heroGsapReady) {
        const items = slide.querySelectorAll('.relative.z-10 .coord-tag, .relative.z-10 h2, .relative.z-10 p, .relative.z-10 a');
        if (!items.length) return;
        const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        gsap.fromTo(items,
          { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: reduceMotion ? 0 : 0.8, ease: 'power2.out', stagger: reduceMotion ? 0 : 0.15 }
        );
        return;
      }

      const content = slide.querySelector('.relative.z-10');
      if (!content) return;
      content.classList.remove('hero-slide-anim');
      void content.offsetWidth; // forzar reflow para reiniciar animación
      content.classList.add('hero-slide-anim');
    }

    var heroSwiper = new Swiper(".mySwiper", {
      effect: "fade", loop: true, speed: 1000,
      fadeEffect: { crossFade: true },
      pagination: { el: ".swiper-pagination", clickable: true },
      navigation: { nextEl: ".swiper-button-next", prevEl: ".swiper-button-prev" },
      autoplay: { delay: 6000, disableOnInteraction: false },
      on: {
        init: function() { animateHeroSlide(this); },
        slideChangeTransitionStart: function() { animateHeroSlide(this); }
      }
    });
  }

  if (document.querySelector('.propertiesSwiper')) {
     new Swiper(".propertiesSwiper", {
      slidesPerView: 1, spaceBetween: 30, loop: true, speed: 700,
      autoplay: { delay: 4000, disableOnInteraction: false },
      pagination: { el: ".swiper-pagination", clickable: true },
      navigation: { nextEl: ".swiper-button-next", prevEl: ".swiper-button-prev" },
      breakpoints: {
        640: { slidesPerView: 1, spaceBetween: 20 },
        768: { slidesPerView: 2, spaceBetween: 30 },
        1024: { slidesPerView: 3, spaceBetween: 30 },
      },
      on: { touchEnd: function (swiper) { swiper.autoplay.start(); } }
    });
  }

  // Testimonios: una tarjeta por slide; avanza solo cada 6 s (se pausa con el mouse encima) y tiene flechas en escritorio
  if (document.querySelector('.testimoniosSwiper')) {
    new Swiper(".testimoniosSwiper", {
      slidesPerView: 1, spaceBetween: 24, loop: true, speed: 700,
      autoplay: { delay: 6000, disableOnInteraction: false, pauseOnMouseEnter: true },
      pagination: { el: ".testimonios-pagination", clickable: true },
      navigation: { nextEl: ".testimonios-next", prevEl: ".testimonios-prev" },
    });
  }

  if (document.querySelector('.pricingSwiper')) {
    new Swiper(".pricingSwiper", {
      slidesPerView: 1, spaceBetween: 30, loop: true, speed: 700,
      pagination: { el: ".swiper-pagination", clickable: true },
      navigation: { nextEl: ".swiper-button-next", prevEl: ".swiper-button-prev" },
      breakpoints: {
        640: { slidesPerView: 1, spaceBetween: 20 },
        768: { slidesPerView: 2, spaceBetween: 30 },
        1024: { slidesPerView: 3, spaceBetween: 30 },
      },
    });
  }

  if (document.querySelector('.gallerySwiper')) {
     new Swiper(".gallerySwiper", {
       slidesPerView: 1, spaceBetween: 0, rewind: true, effect: "fade", speed: 800,
       fadeEffect: { crossFade: true },
       autoplay: { delay: 4000, disableOnInteraction: false },
       pagination: { el: ".swiper-pagination", clickable: true },
       navigation: { nextEl: ".custom-next", prevEl: ".custom-prev" },
     });
  }


  // ==========================================
  // 5. FORMULARIO DE CONTACTO PRINCIPAL
  // ==========================================
  const contactForm = document.getElementById('contactForm');
  const successModal = document.getElementById('successModal');
  const closeModalBtn = document.getElementById('closeModalBtn');

  if (contactForm && successModal) {
    contactForm.addEventListener('submit', function(e) {
      e.preventDefault(); 
      const formData = new FormData(contactForm);

      fetch('enviar.php', { method: 'POST', body: formData })
      .then(response => response.json()) 
      .then(data => {
        if (data.status === 'success') {
          if (window.registrarLead) {
            window.registrarLead('generate_lead', { seccion: 'contacto', cta: 'formulario-contacto' });
          }
          successModal.classList.remove('hidden');
          setTimeout(() => {
            successModal.classList.remove('opacity-0');
            successModal.querySelector('div').classList.remove('scale-95');
            successModal.querySelector('div').classList.add('scale-100');
          }, 10);
          contactForm.reset();
          setTimeout(() => hideModal(), 4000);
        } else {
          alert('Hubo un error al enviar el mensaje. Por favor intenta nuevamente.');
        }
      })
      .catch(error => { console.error('Error:', error); alert('Error de conexión.'); });
    });

    function hideModal() {
      successModal.classList.add('opacity-0');
      successModal.querySelector('div').classList.add('scale-95');
      successModal.querySelector('div').classList.remove('scale-100');
      setTimeout(() => successModal.classList.add('hidden'), 300); 
    }

    if(closeModalBtn) closeModalBtn.addEventListener('click', hideModal);
  }

  // ==========================================
  // 6. FORMULARIO SIDEBAR (PROPIEDADES)
  // ==========================================
  const sidebarForm = document.getElementById('sidebarForm');
  const sidebarSuccessModal = document.getElementById('sidebarSuccessModal');
  const closeSidebarModalBtn = document.getElementById('closeSidebarModalBtn');

  if (sidebarForm && sidebarSuccessModal) {
    sidebarForm.addEventListener('submit', function(e) {
      e.preventDefault(); 
      const formData = new FormData(sidebarForm);

      fetch('enviar.php', { method: 'POST', body: formData })
      .then(response => response.json())
      .then(data => {
        if (data.status === 'success') {
          if (window.registrarLead) {
            const asunto = sidebarForm.querySelector('[name="asunto"]');
            window.registrarLead('generate_lead', {
              seccion: 'ficha-propiedad',
              cta: (asunto && asunto.value) || 'formulario-propiedad'
            });
          }
          sidebarSuccessModal.classList.remove('hidden');
          setTimeout(() => {
            sidebarSuccessModal.classList.remove('opacity-0');
            sidebarSuccessModal.querySelector('div').classList.remove('scale-95');
            sidebarSuccessModal.querySelector('div').classList.add('scale-100');
          }, 10);
          sidebarForm.reset();
          setTimeout(() => hideSidebarModal(), 4000);
        } else {
          alert('Hubo un error. Intenta nuevamente.');
        }
      })
      .catch(error => { console.error('Error:', error); alert('Error de conexión.'); });
    });

    function hideSidebarModal() {
      sidebarSuccessModal.classList.add('opacity-0');
      sidebarSuccessModal.querySelector('div').classList.add('scale-95');
      sidebarSuccessModal.querySelector('div').classList.remove('scale-100');
      setTimeout(() => sidebarSuccessModal.classList.add('hidden'), 300);
    }

    if(closeSidebarModalBtn) closeSidebarModalBtn.addEventListener('click', hideSidebarModal);
  }

  // ==========================================
  // 6b. CTA QUE ABREN EL ASISTENTE
  // ==========================================
  // El widget del chat expone window.chatAsistente al cargar. Si todavía no está
  // (script async que aún no llegó, o worker caído), el CTA no queda muerto: cae
  // al formulario de contacto.
  document.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-abrir-asistente]');
    if (!boton) return;

    e.preventDefault();
    if (window.chatAsistente && window.chatAsistente.abrir) {
      window.chatAsistente.abrir();
      if (window.registrarLead) {
        window.registrarLead('asistente_abierto', { seccion: 'hero', cta: 'cotizar-asistente' });
      }
    } else {
      window.location.href = '/#contacto';
    }
  });

  // ==========================================
  // 6c. MAPA DE SUBDIVISIÓN (Testimonios)
  // ==========================================
  // Botón con data-mapa-subdivision="<geojson>" abre una ventana con el predio
  // sobre imagen satelital. Leaflet se descarga recién al primer clic, y el
  // GeoJSON sale del KMZ convertido una vez (solo lote y superficie, sin
  // datos del propietario). El z-index queda sobre el del asistente (2147483000).
  const LEAFLET = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/';
  let leafletListo = null;

  function cargarLeaflet() {
    if (window.L) return Promise.resolve();
    if (leafletListo) return leafletListo;
    leafletListo = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = LEAFLET + 'leaflet.css';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = LEAFLET + 'leaflet.js';
      js.onload = resolve;
      js.onerror = () => { leafletListo = null; reject(); };
      document.head.appendChild(js);
    });
    return leafletListo;
  }

  let modalMapa = null;
  let mapa = null;
  let capaLotes = null;
  let botonOrigen = null;
  let capaSatelite = null;

  // El mapa parte con Ñuble completo y vuela hasta el predio.
  const VISTA_NUBLE = { centro: [-36.62, -72.1], zoom: 8 };
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MARGEN_PREDIO = { padding: [8, 8] };

  // Colores de la leyenda de laspilcas.cl, para los GeoJSON que traen "estado".
  const COLOR_ESTADO = { disponible: '#ffffff', vendido: '#dc2626', reservado: '#fbbf24', tramite: '#06b6d4' };
  const NOMBRE_ESTADO = { disponible: 'Disponible', reservado: 'Reservada', tramite: 'En trámite', vendido: 'Vendida' };
  let leyendaMapa = null;

  // Los lotes se dibujan recién al llegar al predio: durante el vuelo, a zoom
  // lejano, el contorno amarillo se ve como una mancha brillante.
  function mostrarLotes() {
    capaLotes.addTo(mapa);
    capaLotes.eachLayer(capa => capa.getElement()?.setAttribute('pathLength', '1'));
  }

  function crearModalMapa() {
    modalMapa = document.createElement('div');
    modalMapa.className = 'mapa-modal fixed inset-0 z-[2147483001] hidden items-center justify-center bg-black/70 p-3 sm:p-6';
    modalMapa.setAttribute('role', 'dialog');
    modalMapa.setAttribute('aria-modal', 'true');
    modalMapa.setAttribute('aria-labelledby', 'mapa-subdivision-titulo');
    modalMapa.innerHTML = `
      <div class="relative flex flex-col w-full max-w-7xl h-[90svh] bg-white rounded-2xl overflow-hidden shadow-2xl">
        <div class="flex items-center justify-between gap-4 px-5 py-3 border-b border-gray-200">
          <h3 id="mapa-subdivision-titulo" class="text-lg sm:text-2xl font-bold text-gray-900"></h3>
          <button type="button" data-cerrar-mapa class="shrink-0 w-10 h-10 text-gray-500 hover:text-gray-900 transition-colors focus:outline-none focus-visible:text-orange-600" aria-label="Cerrar mapa">
            <i class="fa-solid fa-xmark text-xl" aria-hidden="true"></i>
          </button>
        </div>
        <div data-mapa class="flex-1 bg-gray-900"></div>
        <div data-mapa-estado class="hidden absolute inset-x-0 top-1/2 -translate-y-1/2 z-[500] flex-col items-center gap-3 text-center text-white text-sm">
          <span data-mapa-spinner class="mapa-spinner" aria-hidden="true"></span>
          <p data-mapa-texto></p>
        </div>
      </div>`;
    document.body.appendChild(modalMapa);

    modalMapa.addEventListener('click', (e) => {
      if (e.target === modalMapa || e.target.closest('[data-cerrar-mapa]')) cerrarMapa();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modalMapa.classList.contains('hidden')) cerrarMapa();
    });
  }

  function estadoMapa(texto, cargando = false) {
    const estado = modalMapa.querySelector('[data-mapa-estado]');
    estado.querySelector('[data-mapa-texto]').textContent = texto;
    estado.querySelector('[data-mapa-spinner]').classList.toggle('hidden', !cargando);
    estado.classList.toggle('hidden', !texto);
    estado.classList.toggle('flex', !!texto);
  }

  // Resuelve cuando las teselas visibles terminaron de cargar (o a los 3 s,
  // para no dejar el spinner pegado si alguna tesela no responde).
  function esperarTeselas(fn) {
    return new Promise((resolve) => {
      const listo = () => { clearTimeout(t); resolve(); };
      const t = setTimeout(() => { capaSatelite.off('load', listo); resolve(); }, 3000);
      capaSatelite.once('load', listo);
      fn();
    });
  }

  // Bloqueo del scroll de fondo: fijar el body (overflow:hidden no alcanza en
  // iOS, y acá el que hace scroll es html por el overflow-x: hidden inline).
  let scrollGuardado = 0;

  function bloquearScroll() {
    scrollGuardado = window.scrollY;
    Object.assign(document.body.style, { position: 'fixed', top: `-${scrollGuardado}px`, left: '0', right: '0' });
  }

  function desbloquearScroll() {
    Object.assign(document.body.style, { position: '', top: '', left: '', right: '' });
    window.scrollTo({ top: scrollGuardado, behavior: 'instant' });
  }

  async function abrirMapa(boton) {
    if (!modalMapa) crearModalMapa();
    botonOrigen = boton;
    modalMapa.querySelector('#mapa-subdivision-titulo').textContent = boton.dataset.mapaTitulo || 'Subdivisión';
    const contenedor = modalMapa.querySelector('[data-mapa]');
    contenedor.classList.remove('is-ready');
    modalMapa.classList.remove('hidden');
    modalMapa.classList.add('flex');
    requestAnimationFrame(() => requestAnimationFrame(() => modalMapa.classList.add('is-open')));
    bloquearScroll();
    modalMapa.querySelector('[data-cerrar-mapa]').focus({ preventScroll: true });
    estadoMapa('Cargando mapa…', true);

    try {
      const [, geojson] = await Promise.all([
        cargarLeaflet(),
        fetch(boton.dataset.mapaSubdivision).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      ]);

      if (!mapa) {
        mapa = L.map(contenedor, { zoomSnap: 0.1 }); // zoom fino: el encuadre final llena el mapa en vez de quedar al nivel entero de abajo
        capaSatelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 19,
          attribution: 'Imagen &copy; Esri, Maxar, Earthstar Geographics'
        }).addTo(mapa);
      }
      if (capaLotes) capaLotes.remove();
      capaLotes = L.geoJSON(geojson, {
        style: f => {
          const color = COLOR_ESTADO[f.properties.estado];
          return color
            ? { color, weight: 2.5, fillColor: color, fillOpacity: 0.14, className: 'lote-trazo' }
            : { color: '#facc15', weight: 2.5, fillColor: '#000', fillOpacity: 0.35, className: 'lote-trazo' };
        },
        onEachFeature: (f, capa) => {
          capa.bindTooltip(`<strong>${`${boton.dataset.mapaEtiqueta ?? 'Lote'} ${f.properties.lote}`.trim()}</strong>`, {
            permanent: true, direction: 'center', className: 'lote-etiqueta',
            offset: f.properties.desfase || [0, 0] // px, para lotes angostos cuya etiqueta cae sobre el borde
          });
        }
      });

      // Leyenda de colores, solo si los lotes traen estado.
      if (leyendaMapa) { leyendaMapa.remove(); leyendaMapa = null; }
      if (geojson.features.some(f => COLOR_ESTADO[f.properties.estado])) {
        leyendaMapa = L.control({ position: 'bottomright' });
        leyendaMapa.onAdd = () => {
          const caja = L.DomUtil.create('div');
          caja.style.cssText = 'background:rgba(17,24,39,.78);color:#fff;border-radius:10px;padding:8px 12px;font-size:13px;line-height:1.9;font-weight:600';
          caja.innerHTML = Object.keys(NOMBRE_ESTADO).map(k => `<div style="display:flex;align-items:center;gap:8px"><span style="width:16px;height:16px;border-radius:4px;box-sizing:border-box;border:2px solid ${COLOR_ESTADO[k]};background:${COLOR_ESTADO[k]}33"></span>${NOMBRE_ESTADO[k]}</div>`).join('');
          return caja;
        };
        leyendaMapa.addTo(mapa);
      }

      mapa.off('moveend', mostrarLotes);
      mapa.invalidateSize();
      const limites = capaLotes.getBounds();
      const m = Number(boton.dataset.mapaMargen) || MARGEN_PREDIO.padding[0]; // px de aire alrededor de los lotes
      const margen = { padding: [m, m] };
      if (sinMovimiento) {
        mostrarLotes();
        await esperarTeselas(() => mapa.fitBounds(limites, margen));
      } else {
        await esperarTeselas(() => mapa.setView(VISTA_NUBLE.centro, VISTA_NUBLE.zoom, { animate: false }));
      }
      if (modalMapa.classList.contains('hidden')) return; // se cerró mientras cargaba
      estadoMapa('');
      contenedor.classList.add('is-ready');
      if (!sinMovimiento) {
        mapa.once('moveend', mostrarLotes);
        mapa.flyToBounds(limites, { ...margen, duration: 2.2 });
      }
    } catch {
      estadoMapa('No se pudo cargar el mapa. Inténtalo de nuevo más tarde.');
    }
  }

  function cerrarMapa() {
    if (mapa) {
      mapa.off('moveend', mostrarLotes);
      mapa.stop();
    }
    modalMapa.classList.remove('is-open');
    setTimeout(() => {
      if (modalMapa.classList.contains('is-open')) return; // se volvió a abrir
      modalMapa.classList.add('hidden');
      modalMapa.classList.remove('flex');
    }, sinMovimiento ? 0 : 250);
    desbloquearScroll();
    if (botonOrigen) botonOrigen.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-mapa-subdivision]');
    if (boton) abrirMapa(boton);
  });

  // ==========================================
  // 7. ANIMACIONES DE SCROLL (Reveal)
  // ==========================================
  // Misma lógica de selección de siempre (encabezados, grillas, cards,
  // titulares sueltos); el motor de animación usa GSAP + ScrollTrigger.batch()
  // cuando están cargados (index.html) para un stagger que responde al ritmo
  // real del scroll, y cae de vuelta al IntersectionObserver + CSS anterior
  // en las páginas que todavía no incluyen esos scripts.
  function collectRevealTargets() {
    const seen = new WeakSet();
    const targets = [];

    function tag(el) {
      if (!el || seen.has(el) || el.closest('.swiper-wrapper, .swiper-slide')) return;
      seen.add(el);
      targets.push(el);
    }

    document.querySelectorAll('section .text-center').forEach(el => {
      if (!el.closest('.swiper')) tag(el);
    });

    document.querySelectorAll('section .grid').forEach(grid => {
      if (!grid.closest('.swiper'))
        [...grid.children].forEach(c => tag(c));
    });

    document.querySelectorAll('section article').forEach(el => {
      if (!el.closest('.swiper, .grid')) tag(el);
    });

    document.querySelectorAll('section h2, section h3').forEach(el => {
      if (!el.closest('.text-center, article, .swiper')) tag(el);
    });

    return targets;
  }

  function initScrollRevealGSAP() {
    gsap.registerPlugin(ScrollTrigger);
    const targets = collectRevealTargets();
    if (!targets.length) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.set(targets, { autoAlpha: 0, y: 28 });
      ScrollTrigger.batch(targets, {
        start: 'top 92%',
        once: true,
        onEnter: (batch) => gsap.to(batch, {
          autoAlpha: 1, y: 0, duration: 0.9, ease: 'power2.out',
          stagger: { each: 0.12, from: 'start' }
        })
      });
    });
  }

  function initScrollRevealFallback() {
    if (!('IntersectionObserver' in window)) return;

    const targets = collectRevealTargets();
    const perParentIndex = new Map();
    targets.forEach(el => {
      el.classList.add('sr');
      const parent = el.parentElement;
      const i = perParentIndex.get(parent) || 0;
      perParentIndex.set(parent, i + 1);
      if (i) el.style.transitionDelay = (i * 110) + 'ms';
    });

    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('sr-show');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.sr').forEach(el => io.observe(el));
  }

  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    initScrollRevealGSAP();
  } else {
    initScrollRevealFallback();
  }

});