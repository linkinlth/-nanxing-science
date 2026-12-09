(function (global) {
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function showFeedback(el, kind, text) {
    el.className = "feedback show " + kind;
    el.textContent = text;
  }

  function bindReorder(list) {
    let drag = null;

    function endDrag() {
      if (!drag) return;
      drag.classList.remove("dragging");
      drag = null;
    }

    list.addEventListener("pointerdown", function (e) {
      const handle = e.target.closest(".grab");
      if (!handle || !list.contains(handle)) return;
      drag = handle.closest("[data-id]");
      if (!drag) return;
      drag.classList.add("dragging");
      handle.setPointerCapture(e.pointerId);
    });

    list.addEventListener("pointermove", function (e) {
      if (!drag) return;
      e.preventDefault();
      const y = e.clientY;
      const items = list.querySelectorAll("[data-id]");
      for (let i = 0; i < items.length; i++) {
        const el = items[i];
        if (el === drag) continue;
        const r = el.getBoundingClientRect();
        if (y < r.top + r.height / 2) {
          list.insertBefore(drag, el);
          return;
        }
      }
      list.appendChild(drag);
    });

    list.addEventListener("pointerup", endDrag);
    list.addEventListener("pointercancel", endDrag);

    list.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-dir]");
      if (!btn || !list.contains(btn)) return;
      const li = btn.closest("[data-id]");
      const dir = Number(btn.dataset.dir);
      if (dir < 0 && li.previousElementSibling) {
        list.insertBefore(li, li.previousElementSibling);
      }
      if (dir > 0 && li.nextElementSibling) {
        list.insertBefore(li.nextElementSibling, li);
      }
    });

    return {
      order: function () {
        return Array.prototype.map.call(list.querySelectorAll("[data-id]"), function (li) {
          return li.dataset.id;
        });
      },
      setOrder: function (ids) {
        const map = {};
        list.querySelectorAll("[data-id]").forEach(function (li) {
          map[li.dataset.id] = li;
        });
        ids.forEach(function (id) {
          if (map[id]) list.appendChild(map[id]);
        });
      },
      shuffle: function (correctIds) {
        const ids = this.order();
        let next = shuffle(ids);
        const correct = correctIds ? correctIds.join(",") : "";
        let guard = 0;
        while (correct && next.join(",") === correct && guard < 8) {
          next = shuffle(ids);
          guard += 1;
        }
        this.setOrder(next);
      }
    };
  }

  function bindQuiz(root) {
    const cards = root.querySelectorAll(".q-card");
    const scoreEl = root.querySelector(".score");

    function updateScore() {
      let n = 0;
      cards.forEach(function (card) {
        if (card.dataset.solved === "1") n += 1;
      });
      if (scoreEl) scoreEl.textContent = "答對 " + n + "／" + cards.length;
      if (n === cards.length) root.dispatchEvent(new CustomEvent("quiz-done"));
    }

    cards.forEach(function (card) {
      const why = card.querySelector(".why");
      card.querySelectorAll(".options button").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (card.dataset.solved === "1") return;
          const fb = card.querySelector(".feedback");
          const ok = btn.dataset.v === card.dataset.ok;
          if (ok) {
            btn.classList.add("right");
            card.dataset.solved = "1";
            card.querySelectorAll(".options button").forEach(function (b) {
              b.disabled = true;
            });
            showFeedback(fb, "ok", card.dataset.okmsg || "答對！");
          } else {
            btn.classList.add("wrong");
            if (why) why.hidden = false;
            showFeedback(fb, "bad", "還不是這個。");
          }
          updateScore();
        });
      });
    });

    updateScore();
  }

  function bindBins(pool, zonesRoot) {
    const chips = Array.prototype.slice.call(pool.querySelectorAll(".chip"));
    let selected = null;
    let moved = false;
    let suppressClick = false;

    function place(chip, zone) {
      zone.appendChild(chip);
      chip.classList.add("placed");
      chip.classList.remove("right", "wrong", "selected");
      if (selected === chip) selected = null;
    }

    function back(chip) {
      pool.appendChild(chip);
      chip.classList.remove("placed", "right", "wrong", "selected");
      if (selected === chip) selected = null;
    }

    chips.forEach(function (chip) {
      let drag = false;
      let start = null;
      chip.addEventListener("pointerdown", function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        drag = true;
        moved = false;
        start = { x: e.clientX, y: e.clientY };
        chip.setPointerCapture(e.pointerId);
      });
      chip.addEventListener("pointermove", function (e) {
        if (!drag || !start) return;
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) {
          moved = true;
          chip.classList.add("dragging");
        }
        zonesRoot.querySelectorAll(".zone").forEach(function (z) {
          const r = z.getBoundingClientRect();
          const over = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
          z.classList.toggle("over", over && moved);
        });
      });
      chip.addEventListener("pointerup", function (e) {
        if (!drag) return;
        drag = false;
        chip.classList.remove("dragging");
        zonesRoot.querySelectorAll(".zone").forEach(function (z) { z.classList.remove("over"); });
        if (moved) {
          suppressClick = true;
          let hit = null;
          zonesRoot.querySelectorAll(".zone").forEach(function (z) {
            const r = z.getBoundingClientRect();
            if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) hit = z;
          });
          if (hit) place(chip, hit);
          else back(chip);
          setTimeout(function () { suppressClick = false; moved = false; }, 0);
        }
      });
      chip.addEventListener("pointercancel", function () {
        drag = false;
        chip.classList.remove("dragging");
      });
      chip.addEventListener("click", function () {
        if (suppressClick) return;
        if (selected && selected !== chip) selected.classList.remove("selected");
        if (selected === chip) {
          chip.classList.remove("selected");
          selected = null;
          return;
        }
        chips.forEach(function (c) { c.classList.remove("selected"); });
        selected = chip;
        chip.classList.add("selected");
      });
    });

    zonesRoot.querySelectorAll(".zone").forEach(function (zone) {
      zone.addEventListener("click", function () {
        if (suppressClick || !selected) return;
        place(selected, zone);
      });
    });

    return {
      chips: chips,
      reset: function () {
        chips.forEach(back);
        zonesRoot.querySelectorAll(".zone").forEach(function (z) {
          z.classList.remove("correct", "over");
        });
        const ids = shuffle(chips.map(function (c) { return c; }));
        ids.forEach(function (c) { pool.appendChild(c); });
      }
    };
  }

  global.Surface = {
    shuffle: shuffle,
    showFeedback: showFeedback,
    bindReorder: bindReorder,
    bindQuiz: bindQuiz,
    bindBins: bindBins
  };
})(window);
