(function (root) {
  "use strict";

  function createReadingGuide(container) {
    var guideEl = document.createElement("div");
    guideEl.className = "a11y-reading-guide";
    guideEl.setAttribute("aria-hidden", "true");
    guideEl.setAttribute("data-testid", "a11y-reading-guide");
    guideEl.hidden = true;
    container.appendChild(guideEl);

    var active = false;
    var currentY = Math.round(window.innerHeight * 0.38);
    var pendingY = currentY;
    var rafId = 0;

    function clampY(y) {
      var half = 22;
      var max = Math.max(half, window.innerHeight - half);
      return Math.max(half, Math.min(max, y));
    }

    function render() {
      rafId = 0;
      currentY = clampY(pendingY);
      guideEl.style.transform = "translate3d(0, " + (currentY - 22) + "px, 0)";
    }

    function schedule(y) {
      pendingY = y;
      if (!rafId) {
        rafId = window.requestAnimationFrame(render);
      }
    }

    function onPointerMove(ev) {
      if (typeof ev.clientY === "number") {
        schedule(ev.clientY);
      }
    }

    function onTouchMove(ev) {
      if (ev.touches && ev.touches[0]) {
        schedule(ev.touches[0].clientY);
      }
    }

    function onResize() {
      schedule(currentY);
    }

    function setActive(next) {
      var flag = Boolean(next);
      if (flag === active) return;
      active = flag;
      guideEl.hidden = !active;
      if (active) {
        schedule(currentY);
        window.addEventListener("pointermove", onPointerMove, { passive: true });
        window.addEventListener("touchmove", onTouchMove, { passive: true });
        window.addEventListener("resize", onResize, { passive: true });
      } else {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("resize", onResize);
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }
    }

    return {
      element: guideEl,
      setActive: setActive,
      isActive: function () {
        return active;
      },
    };
  }

  root.HimpalubiA11yReadingGuide = {
    create: createReadingGuide,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
