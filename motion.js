(() => {
  if (window.__rfMotionLoaded) return;
  window.__rfMotionLoaded = true;

  const init = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // 1. Reveals (skip forms and form controls)
    const reveals = Array.from(document.querySelectorAll(".rf-reveal")).filter(
      (el) => !el.matches("form, input, textarea, select") && !el.closest("form")
    );

    if (reduced || !("IntersectionObserver" in window)) {
      reveals.forEach((el) => el.classList.add("is-visible"));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          });
        },
        { threshold: 0.1, rootMargin: "0px 0px -30px 0px" }
      );
      reveals.forEach((el) => io.observe(el));
    }

    // 2. Parallax via CSS variable (avoids clobbering inline transforms)
    const parallaxEls = Array.from(document.querySelectorAll(".rf-parallax"));
    if (!reduced && parallaxEls.length) {
      let ticking = false;
      const updateParallax = () => {
        const y = window.scrollY || 0;
        parallaxEls.forEach((el) => {
          const speed = Number.parseFloat(el.dataset.speed || "0.08");
          const clamped = Math.max(-60, Math.min(60, y * speed));
          el.style.setProperty("--rf-py", `${clamped.toFixed(1)}px`);
        });
        ticking = false;
      };
      window.addEventListener(
        "scroll",
        () => {
          if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(updateParallax);
          }
        },
        { passive: true }
      );
      updateParallax();
    }

    // 3. Cursor (desktop pointer only; hides over form fields)
    if (!reduced && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const cursor = document.createElement("div");
      cursor.className = "rf-cursor";
      cursor.setAttribute("aria-hidden", "true");
      document.body.appendChild(cursor);

      window.addEventListener(
        "mousemove",
        (e) => {
          cursor.style.transform = `translate3d(${e.clientX - 9}px, ${e.clientY - 9}px, 0)`;
        },
        { passive: true }
      );

      document.addEventListener("pointerover", (e) => {
        const target = e.target instanceof Element ? e.target : null;
        if (!target) return;
        if (target.closest("input, textarea, select")) {
          cursor.style.opacity = "0";
          cursor.classList.remove("is-active");
          return;
        }
        cursor.style.opacity = "1";
        cursor.classList.toggle("is-active", Boolean(target.closest("a, button, .rf-card")));
      });

      document.addEventListener("mouseleave", () => {
        cursor.style.opacity = "0";
      });
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();