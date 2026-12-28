/* Seen Jeem game engine: setup hand-off from the category pages, board, questions, lifelines, result. */
var SeenGame = (function () {
  "use strict";

  var KEY = "seenjeem_game_v1";
  var LEVELS = [100, 200, 300, 400, 500, 600];
  var LIFELINE_LABELS = { friend: "اتصال بصديق", double: "جاوب جوابين", hole: "الحفرة" };

  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "null");
    } catch (e) {
      return null;
    }
  }

  function save(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  function clean(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  function startGame(setup) {
    var labels = setup.categories.slice(0, 6);
    if (labels.length < 6) return false;
    var state = {
      name: clean(setup.name) || "لعبة سين جيم",
      createdAt: new Date().toISOString(),
      teams: [
        { name: clean(setup.teamA) || "الفريق الأول", players: setup.playersA || 1, score: 0, lifelines: { friend: 1, double: 1, hole: 1 } },
        { name: clean(setup.teamB) || "الفريق الثاني", players: setup.playersB || 1, score: 0, lifelines: { friend: 1, double: 1, hole: 1 } }
      ],
      categories: labels.map(function (label) {
        return { label: clean(label), bank: bankForCategory(label) };
      }),
      used: {},
      turn: 0,
      finished: false
    };
    save(state);
    location.href = "game.html";
    return true;
  }

  /* ---------------- setup screens ---------------- */

  function labelOfCard(card) {
    var p = card.querySelector("figcaption") || card.querySelector("p.font-bold") || card.querySelector("p");
    return p ? clean(p.textContent) : "";
  }

  function bindPlayPage() {
    var cards = Array.prototype.slice.call(document.querySelectorAll("main .rounded-2xl.overflow-hidden.shadow-md"));
    if (!cards.length) return;
    cards.forEach(function (card) {
      card.style.cursor = "pointer";
      card.addEventListener("click", function (event) {
        if (event.target.closest("button") && !event.target.closest(".seenInfo")) return;
        card.classList.toggle("seen-selected");
        updateCounter();
      });
    });

    var startBtn = null;
    var buttons = document.querySelectorAll("button");
    Array.prototype.forEach.call(buttons, function (b) {
      if (clean(b.textContent) === "ابدأ اللعب") startBtn = b;
    });
    if (!startBtn) return;

    var counter = document.createElement("p");
    counter.id = "seenCounter";
    counter.className = "text-center text-lg font-bold mb-4";
    counter.style.color = "#8B0000";
    startBtn.parentElement.insertBefore(counter, startBtn);

    function selected() {
      return cards.filter(function (c) {
        return c.classList.contains("seen-selected");
      });
    }

    function updateCounter() {
      counter.textContent = "الفئات المختارة: " + selected().length + " من 6 (3 لكل فريق)";
    }

    updateCounter();

    startBtn.addEventListener("click", function (event) {
      event.preventDefault();
      var chosen = selected();
      if (chosen.length < 6) {
        cards.forEach(function (card) {
          if (chosen.length < 6 && !card.classList.contains("seen-selected")) {
            card.classList.add("seen-selected");
            chosen.push(card);
          }
        });
        updateCounter();
      }
      var names = document.querySelectorAll('input[placeholder="اسم الفريق"]');
      var counts = document.querySelectorAll("span.text-center.flex-1");
      var gameName = document.querySelector('input[placeholder="اسم اللعبة"]');
      startGame({
        name: gameName ? gameName.value : "",
        teamA: names[0] ? names[0].value : "",
        teamB: names[1] ? names[1].value : "",
        playersA: counts[0] ? parseInt(clean(counts[0].textContent), 10) || 1 : 1,
        playersB: counts[1] ? parseInt(clean(counts[1].textContent), 10) || 1 : 1,
        categories: chosen.map(labelOfCard)
      });
    });
  }

  function bindKidsPage() {
    var boxes = Array.prototype.slice.call(document.querySelectorAll('input[name="quiz-category"]'));
    if (!boxes.length) return;
    var form = boxes[0].closest("form");
    var labels = boxes.map(function (box) {
      var scope = box.parentElement || document;
      var cap = scope.querySelector("figcaption");
      return cap ? clean(cap.textContent) : "";
    });

    function startFromForm(event) {
      event.preventDefault();
      var picked = [];
      boxes.forEach(function (box, i) {
        if (box.checked) picked.push(i);
      });
      if (picked.length < 6) {
        for (var i = 0; i < boxes.length && picked.length < 6; i++) {
          if (!boxes[i].checked) {
            boxes[i].checked = true;
            picked.push(i);
          }
        }
      }
      var val = function (id) {
        var el = document.getElementById(id);
        return el ? el.value : "";
      };
      startGame({
        name: val("gameName"),
        teamA: val("teamOneName"),
        teamB: val("teamTwoName"),
        playersA: parseInt(val("teamOnePlayers"), 10) || 1,
        playersB: parseInt(val("teamTwoPlayers"), 10) || 1,
        categories: picked.map(function (i) {
          return labels[i];
        })
      });
    }

    if (form) form.addEventListener("submit", startFromForm);

    var startBtn = null;
    Array.prototype.forEach.call(document.querySelectorAll("button"), function (b) {
      if (clean(b.textContent) === "ابدأ اللعب") startBtn = b;
    });
    if (startBtn) startBtn.addEventListener("click", startFromForm);
  }

  /* ---------------- game board ---------------- */

  function bindGamePage() {
    var board = document.getElementById("board");
    if (!board) return;
    var state = load();
    if (!state || !state.categories || state.categories.length < 6) {
      document.getElementById("boardWrap").innerHTML =
        '<div class="text-center py-20"><p class="text-2xl font-bold mb-4">لا توجد لعبة محفوظة</p>' +
        '<a class="inline-block bg-[#8B0000] text-white px-8 py-3 rounded-full font-bold" href="play.html">إنشاء لعبة جديدة</a></div>';
      return;
    }

    var current = null;

    function pointsFor(level) {
      return LEVELS[level];
    }

    function totalCells() {
      return state.categories.length * LEVELS.length;
    }

    function usedCount() {
      return Object.keys(state.used).length;
    }

    function renderScores() {
      document.getElementById("gameName").textContent = state.name;
      ["A", "B"].forEach(function (side, index) {
        var team = state.teams[index];
        document.getElementById("team" + side + "Name").textContent = team.name;
        document.getElementById("team" + side + "Players").textContent = team.players + " لاعب";
        document.getElementById("team" + side + "Score").textContent = team.score;
        var card = document.getElementById("team" + side);
        card.classList.toggle("activeTurn", state.turn === index);
        var ll = card.querySelector(".llRow");
        ll.innerHTML = ["friend", "double", "hole"]
          .map(function (key) {
            var left = team.lifelines[key];
            return '<span class="ll ' + (left ? "" : "used") + '">' + LIFELINE_LABELS[key] + "</span>";
          })
          .join("");
      });
      document.getElementById("turnLabel").textContent = "دور " + state.teams[state.turn].name;
      document.getElementById("progress").textContent = "الأسئلة المتبقية: " + (totalCells() - usedCount()) + " من " + totalCells();
    }

    function renderBoard() {
      board.innerHTML = state.categories
        .map(function (cat, c) {
          var cells = LEVELS.map(function (points, l) {
            var key = c + "-" + l;
            var used = Boolean(state.used[key]);
            return '<button type="button" class="cell' + (used ? " used" : "") + '" data-c="' + c + '" data-l="' + l + '">' +
              (used ? "✓" : points) + "</button>";
          }).join("");
          return '<div class="col"><div class="colHead">' + cat.label + "</div>" + cells + "</div>";
        })
        .join("");
      Array.prototype.forEach.call(board.querySelectorAll(".cell"), function (cell) {
        cell.addEventListener("click", function () {
          openQuestion(Number(cell.getAttribute("data-c")), Number(cell.getAttribute("data-l")));
        });
      });
    }

    function render() {
      renderScores();
      renderBoard();
      save(state);
    }

    /* ----- question modal ----- */

    function openQuestion(c, l) {
      var key = c + "-" + l;
      if (state.used[key]) return;
      var bank = BANKS[state.categories[c].bank] || BANKS.general;
      var raw = bank.q[l];
      if (!raw) return;
      current = {
        c: c,
        l: l,
        question: { q: raw[0], options: raw[1], answer: raw[2] },
        picked: [],
        answered: false,
        friendUsed: false,
        doubleUsed: false,
        holeUsed: false
      };
      document.getElementById("qCat").textContent = state.categories[c].label;
      document.getElementById("qPoints").textContent = pointsFor(l) + " نقطة";
      document.getElementById("qTeam").textContent = state.teams[state.turn].name;
      document.getElementById("qText").textContent = current.question.q;
      document.getElementById("qFeedback").textContent = "";
      document.getElementById("qFeedback").className = "feedback";
      document.getElementById("qNext").classList.add("hidden");
      renderOptions();
      renderLifelines();
      document.getElementById("qModal").classList.remove("hidden");
    }

    function renderOptions() {
      var holder = document.getElementById("qOptions");
      holder.innerHTML = current.question.options
        .map(function (opt, i) {
          return '<button type="button" class="opt" data-i="' + i + '">' + opt + "</button>";
        })
        .join("");
      Array.prototype.forEach.call(holder.querySelectorAll(".opt"), function (btn) {
        btn.addEventListener("click", function () {
          answer(Number(btn.getAttribute("data-i")));
        });
      });
    }

    function renderLifelines() {
      var team = state.teams[state.turn];
      var holder = document.getElementById("qLifelines");
      holder.innerHTML = ["friend", "double", "hole"]
        .map(function (key) {
          var left = team.lifelines[key];
          var active = (key === "friend" && current.friendUsed) || (key === "double" && current.doubleUsed) || (key === "hole" && current.holeUsed);
          return '<button type="button" class="llBtn' + (left && !current.answered && !active ? "" : " off") + '" data-ll="' + key + '">' +
            LIFELINE_LABELS[key] + (left ? "" : " (مستخدمة)") + "</button>";
        })
        .join("");
      Array.prototype.forEach.call(holder.querySelectorAll(".llBtn"), function (btn) {
        btn.addEventListener("click", function () {
          useLifeline(btn.getAttribute("data-ll"));
        });
      });
    }

    function useLifeline(key) {
      var team = state.teams[state.turn];
      if (current.answered || !team.lifelines[key]) return;
      if ((key === "friend" && current.friendUsed) || (key === "double" && current.doubleUsed) || (key === "hole" && current.holeUsed)) return;
      team.lifelines[key] = 0;
      if (key === "friend") {
        current.friendUsed = true;
        var wrong = [];
        current.question.options.forEach(function (opt, i) {
          if (i !== current.question.answer) wrong.push(i);
        });
        wrong.slice(0, 2).forEach(function (i) {
          var btn = document.querySelector('.opt[data-i="' + i + '"]');
          if (btn) {
            btn.classList.add("gone");
            btn.disabled = true;
          }
        });
      } else if (key === "double") {
        current.doubleUsed = true;
      } else if (key === "hole") {
        current.holeUsed = true;
      }
      save(state);
      renderLifelines();
      renderScores();
      if (key === "hole") {
        document.getElementById("qFeedback").textContent = "الحفرة جاهزة: إذا أجبت صح تُخصم النقاط من نقاط الفريق الثاني.";
        document.getElementById("qFeedback").className = "feedback info";
      }
      if (key === "double") {
        document.getElementById("qFeedback").textContent = "لك محاولتان: اختر جوابًا، وإن كان خطأ تختار مرة أخرى.";
        document.getElementById("qFeedback").className = "feedback info";
      }
    }

    function answer(index) {
      if (current.answered) return;
      var btn = document.querySelector('.opt[data-i="' + index + '"]');
      if (!btn || btn.classList.contains("gone") || current.picked.indexOf(index) !== -1) return;
      current.picked.push(index);
      var correct = index === current.question.answer;
      var points = pointsFor(current.l);

      if (correct) {
        btn.classList.add("right");
        var team = state.teams[state.turn];
        team.score += points;
        var note = "+" + points + " لـ " + team.name;
        if (current.holeUsed) {
          var other = state.teams[1 - state.turn];
          other.score -= points;
          note += " و−" + points + " من " + other.name;
        }
        finish(true, note);
        return;
      }

      btn.classList.add("wrong");
      btn.disabled = true;
      if (current.doubleUsed && current.picked.length === 1) {
        document.getElementById("qFeedback").textContent = "إجابة غير صحيحة، ولديك محاولة ثانية.";
        document.getElementById("qFeedback").className = "feedback info";
        return;
      }
      finish(false, "الإجابة الصحيحة: " + current.question.options[current.question.answer]);
    }

    function finish(ok, note) {
      current.answered = true;
      var correctBtn = document.querySelector('.opt[data-i="' + current.question.answer + '"]');
      if (correctBtn) correctBtn.classList.add("right");
      var fb = document.getElementById("qFeedback");
      fb.textContent = (ok ? "إجابة صحيحة! " : "إجابة غير صحيحة. ") + note;
      fb.className = "feedback " + (ok ? "ok" : "bad");
      state.used[current.c + "-" + current.l] = true;
      document.getElementById("qNext").classList.remove("hidden");
      save(state);
      renderScores();
      renderBoard();
    }

    function nextTurn() {
      document.getElementById("qModal").classList.add("hidden");
      current = null;
      state.turn = 1 - state.turn;
      save(state);
      render();
      if (usedCount() >= totalCells()) showResult();
    }

    function showResult() {
      var a = state.teams[0];
      var b = state.teams[1];
      var winner = a.score === b.score ? null : a.score > b.score ? a : b;
      var body = document.getElementById("resultBody");
      body.innerHTML =
        '<div class="resRow"><span>' + a.name + "</span><strong>" + a.score + "</strong></div>" +
        '<div class="resRow"><span>' + b.name + "</span><strong>" + b.score + "</strong></div>" +
        '<p class="resLine">' + (winner ? "الفائز: " + winner.name : "تعادل!") + "</p>";
      document.getElementById("resultModal").classList.remove("hidden");
      state.finished = true;
      save(state);
    }

    document.getElementById("qNext").addEventListener("click", nextTurn);
    document.getElementById("endGame").addEventListener("click", function () {
      if (confirm("هل تريد إنهاء اللعبة وعرض النتيجة الآن؟")) showResult();
    });

    render();
  }

  return {
    startGame: startGame,
    bindPlayPage: bindPlayPage,
    bindKidsPage: bindKidsPage,
    bindGamePage: bindGamePage
  };
})();
