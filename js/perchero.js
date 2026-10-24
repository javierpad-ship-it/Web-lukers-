/* ============================================================
   LUKERS — Perchero de categorías
   Las tarjetas de categoría cuelgan de una barra y se balancean:
   - al pasar el cursor por encima, como quien pasa la mano por la ropa;
   - al deslizar el perchero en el móvil, por inercia;
   - al llegar por teclado a una tarjeta, con un vaivén corto;
   - una vez, al entrar el perchero en pantalla.
   Cada percha es un péndulo amortiguado. El bucle solo corre mientras
   alguna percha se mueve, y nada de esto se ejecuta con
   «reducir movimiento». Sin este archivo las tarjetas se ven quietas.
   ============================================================ */
"use strict";

(function initPerchero() {
  const raiz = document.querySelector("[data-perchero]");
  if (!raiz) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const barra = raiz.querySelector(".perchero__barra");
  const perchas = Array.from(raiz.querySelectorAll(".percha")).map((el) => ({
    el,
    giro: 0,          // grados
    vel: 0,           // grados por fotograma (60 fps)
    // Cada prenda pesa un poco distinto: así no se mueven al unísono.
    rigidez: 0.011 * (0.88 + Math.random() * 0.24),
  }));
  if (!perchas.length) return;

  const AMORTIGUA = 0.045;
  const GIRO_MAX = 11;
  const VEL_MAX = 2.4;

  let animando = false;
  let ultimo = 0;

  function empujar(p, impulso) {
    p.vel = Math.max(-VEL_MAX, Math.min(VEL_MAX, p.vel + impulso));
    arrancar();
  }

  function arrancar() {
    if (animando) return;
    animando = true;
    ultimo = performance.now();
    requestAnimationFrame(paso);
  }

  function paso(ahora) {
    // Normalizado a 60 fps y acotado por si la pestaña estuvo en segundo plano.
    const dt = Math.min((ahora - ultimo) / 16.67, 3);
    ultimo = ahora;
    let quietas = true;

    perchas.forEach((p) => {
      p.vel += (-p.rigidez * p.giro - AMORTIGUA * p.vel) * dt;
      p.giro += p.vel * dt;
      if (p.giro > GIRO_MAX) { p.giro = GIRO_MAX; p.vel *= -0.4; }
      if (p.giro < -GIRO_MAX) { p.giro = -GIRO_MAX; p.vel *= -0.4; }

      if (Math.abs(p.giro) < 0.02 && Math.abs(p.vel) < 0.005) {
        p.giro = 0;
        p.vel = 0;
      } else {
        quietas = false;
      }
      p.el.style.setProperty("--giro", p.giro.toFixed(3) + "deg");
    });

    if (quietas) { animando = false; return; }
    requestAnimationFrame(paso);
  }

  /* --- Cursor: la percha bajo el ratón recibe el empuje de su velocidad.
     Moverse a la derecha empuja la prenda a la derecha (giro negativo,
     porque el eje está arriba). --- */
  let px = null;
  let pt = 0;
  barra.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const ahora = performance.now();
    if (px !== null && ahora > pt) {
      const vx = (e.clientX - px) / (ahora - pt);   // px por ms
      const p = perchas.find(({ el }) => {
        const r = el.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right;
      });
      if (p && Math.abs(vx) > 0.05) empujar(p, -vx * 0.35);
    }
    px = e.clientX;
    pt = ahora;
  });
  barra.addEventListener("pointerleave", () => { px = null; });

  /* --- Móvil: al deslizar la barra, las prendas se quedan atrás un
     instante. Todas reciben el mismo empuje, cada una con su peso. --- */
  let sx = barra.scrollLeft;
  let st = 0;
  barra.addEventListener("scroll", () => {
    const ahora = performance.now();
    const dx = barra.scrollLeft - sx;
    const dtms = Math.max(ahora - st, 8);
    sx = barra.scrollLeft;
    st = ahora;
    const v = dx / dtms;
    if (Math.abs(v) < 0.02) return;
    perchas.forEach((p) => empujar(p, -v * 0.25));
  }, { passive: true });

  /* --- Teclado: un vaivén corto al enfocar cada tarjeta. --- */
  perchas.forEach((p) => {
    p.el.addEventListener("focusin", () => empujar(p, 0.9));
  });

  /* --- Entrada: al aparecer, las perchas se asientan una tras otra. --- */
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      obs.disconnect();
      perchas.forEach((p, i) => {
        window.setTimeout(() => empujar(p, i % 2 ? -1.1 : 1.1), 350 + i * 120);
      });
    }, { threshold: 0.35 });
    obs.observe(raiz);
  }
})();
