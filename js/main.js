(() => {
  "use strict";

  function init() {
    const body = document.body;
    const menuToggle = document.getElementById("menu-toggle");
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const siteNav = document.getElementById("site-nav");
    const themeToggle = document.getElementById("theme-toggle");
    const themeLabel = themeToggle ? themeToggle.querySelector(".theme-label") : null;
    const year = document.getElementById("year");
    const mobileView = window.matchMedia("(max-width: 900px)");

    if (year) year.textContent = String(new Date().getFullYear());

    function setMenuOpen(open, returnFocus = false) {
      if (!menuToggle || !sidebar) return;

      const isOpen = Boolean(open && mobileView.matches);
      sidebar.classList.toggle("is-open", isOpen);
      if (backdrop) backdrop.classList.toggle("is-open", isOpen);
      body.classList.toggle("menu-open", isOpen);
      menuToggle.setAttribute("aria-expanded", String(isOpen));
      menuToggle.setAttribute(
        "aria-label",
        isOpen ? "Close navigation" : "Open navigation"
      );

      // Keep the offscreen menu out of keyboard and screen-reader navigation.
      sidebar.inert = mobileView.matches && !isOpen;
      sidebar.setAttribute("aria-hidden", String(mobileView.matches && !isOpen));
      if (backdrop) {
        backdrop.setAttribute("aria-hidden", String(!isOpen));
        backdrop.tabIndex = isOpen ? 0 : -1;
      }

      if (isOpen) {
        requestAnimationFrame(() => {
          if (sidebar.classList.contains("is-open")) {
            const firstLink = sidebar.querySelector("a[href]");
            if (firstLink) firstLink.focus();
          }
        });
      } else if (returnFocus) {
        menuToggle.focus({ preventScroll: true });
      }
    }

    if (menuToggle && sidebar) {
      setMenuOpen(false);
      menuToggle.addEventListener("click", () => {
        setMenuOpen(!sidebar.classList.contains("is-open"));
      });
      if (backdrop) {
        backdrop.addEventListener("click", () => setMenuOpen(false, true));
      }
      if (siteNav) {
        siteNav.addEventListener("click", (event) => {
          if (event.target.closest('a[href^="#"]')) setMenuOpen(false, true);
        });
      }
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
          setMenuOpen(false, true);
        }
      });
      window.addEventListener("resize", () => setMenuOpen(false));
    }

    function setTheme(isLight) {
      body.classList.toggle("light-mode", isLight);
      const themeColor = document.querySelector('meta[name="theme-color"]');
      if (themeColor) themeColor.content = isLight ? "#f3f5f7" : "#0b0d10";
      if (!themeToggle) return;
      themeToggle.setAttribute("aria-pressed", String(isLight));
      themeToggle.setAttribute(
        "aria-label",
        `Switch to ${isLight ? "dark" : "light"} mode`
      );
      if (themeLabel) themeLabel.textContent = isLight ? "Dark mode" : "Light mode";
    }

    let savedTheme;
    try {
      savedTheme = window.localStorage.getItem("theme");
    } catch (_) {
      // Storage can be unavailable in private browsing contexts.
    }
    setTheme(savedTheme === "light");

    if (themeToggle) {
      themeToggle.addEventListener("click", () => {
        const isLight = !body.classList.contains("light-mode");
        setTheme(isLight);
        try {
          window.localStorage.setItem("theme", isLight ? "light" : "dark");
        } catch (_) {
          // The toggle still works for this visit when storage is unavailable.
        }
      });
    }

    const navLinks = Array.from(
      siteNav ? siteNav.querySelectorAll('a[href^="#"]') : []
    );
    const observedSections = navLinks
      .map((link) => document.getElementById(link.hash.slice(1)))
      .filter(Boolean);

    function setActiveSection(id) {
      for (const link of navLinks) {
        const active = link.hash === `#${id}`;
        link.classList.toggle("is-active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }

    if (observedSections.length) {
      setActiveSection(window.location.hash.slice(1) || observedSections[0].id);
      navLinks.forEach((link) => {
        link.addEventListener("click", () => setActiveSection(link.hash.slice(1)));
      });
      window.addEventListener("hashchange", () => {
        if (window.location.hash) setActiveSection(window.location.hash.slice(1));
      });

      if ("IntersectionObserver" in window) {
        const visibleSections = new Set();
        const observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) visibleSections.add(entry.target);
              else visibleSections.delete(entry.target);
            }
            const current = Array.from(visibleSections).sort(
              (a, b) =>
                Math.abs(a.getBoundingClientRect().top - window.innerHeight * 0.2) -
                Math.abs(b.getBoundingClientRect().top - window.innerHeight * 0.2)
            )[0];
            if (current) setActiveSection(current.id);
          },
          { rootMargin: "-12% 0px -62% 0px", threshold: 0 }
        );
        observedSections.forEach((section) => observer.observe(section));
      }
    }

    const canvas = document.getElementById("network-canvas");
    const context = canvas ? canvas.getContext("2d", { alpha: true }) : null;
    if (!canvas || !context) return;

    canvas.setAttribute("aria-hidden", "true");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let points = [];
    let frame = 0;
    let lastFrameTime = 0;

    function drawNetwork() {
      context.clearRect(0, 0, width, height);
      if (!width || !height) return;

      const color = body.classList.contains("light-mode") ? "#0078a8" : "#33d1ff";
      const maxDistance = Math.min(180, width * 0.27);
      context.strokeStyle = color;
      context.lineWidth = 0.8;

      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          const dx = points[i].x - points[j].x;
          const dy = points[i].y - points[j].y;
          const distance = Math.hypot(dx, dy);
          if (distance >= maxDistance) continue;

          context.globalAlpha = 0.18 * (1 - distance / maxDistance);
          context.beginPath();
          context.moveTo(points[i].x, points[i].y);
          context.lineTo(points[j].x, points[j].y);
          context.stroke();
        }
      }

      context.fillStyle = color;
      for (const point of points) {
        context.globalAlpha = 0.55;
        context.beginPath();
        context.arc(point.x, point.y, point.radius, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    }

    function animate(time) {
      const elapsed = lastFrameTime ? Math.min((time - lastFrameTime) / 1000, 0.05) : 0;
      lastFrameTime = time;

      for (const point of points) {
        point.x += point.vx * elapsed;
        point.y += point.vy * elapsed;
        if (point.x < 0 || point.x > width) point.vx *= -1;
        if (point.y < 0 || point.y > height) point.vy *= -1;
        point.x = Math.min(width, Math.max(0, point.x));
        point.y = Math.min(height, Math.max(0, point.y));
      }

      drawNetwork();
      frame = requestAnimationFrame(animate);
    }

    function syncAnimation() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      lastFrameTime = 0;
      drawNetwork();
      if (!document.hidden && !reducedMotion.matches && width && height) {
        frame = requestAnimationFrame(animate);
      }
    }

    function resizeCanvas() {
      const bounds = canvas.getBoundingClientRect();
      const nextWidth = Math.round(bounds.width);
      const nextHeight = Math.round(bounds.height);
      const nextPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      if (
        nextWidth === width &&
        nextHeight === height &&
        nextPixelRatio === pixelRatio
      ) return;

      width = nextWidth;
      height = nextHeight;
      pixelRatio = nextPixelRatio;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      const count = Math.min(44, Math.max(16, Math.round((width * height) / 22000)));
      points = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 18,
        radius: 0.8 + Math.random() * 1.2,
      }));
      syncAnimation();
    }

    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", syncAnimation);
    if (reducedMotion.addEventListener) {
      reducedMotion.addEventListener("change", syncAnimation);
    } else {
      reducedMotion.addListener(syncAnimation);
    }
    if (themeToggle) themeToggle.addEventListener("click", drawNetwork);
    resizeCanvas();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
