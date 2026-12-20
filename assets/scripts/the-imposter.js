/* ============================================
   The Imposter: animated figures
   Each figure animates only while it is on screen. With reduced motion
   on, every figure shows its finished state and still responds to its
   buttons and sliders.
   ============================================ */


(function () {
	"use strict";

	var NS = "http://www.w3.org/2000/svg";
	var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

	function reduced() {
		return motionQuery.matches;
	}

	function svg(tag, attrs, parent) {
		var node = document.createElementNS(NS, tag);
		for (var key in attrs) node.setAttribute(key, attrs[key]);
		if (parent) parent.appendChild(node);
		return node;
	}

	function clamp(v, lo, hi) {
		return Math.max(lo, Math.min(hi, v));
	}

	function lerp(a, b, t) {
		return a + (b - a) * t;
	}

	function ease(t) {
		return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
	}

	// A frame loop that can be paused while its figure is off screen.
	function Clock(onFrame) {
		this.onFrame = onFrame;
		this.running = false;
		this.raf = 0;
		this.last = 0;
	}

	Clock.prototype.start = function () {
		if (this.running) return;
		var self = this;
		this.running = true;
		this.last = performance.now();
		function step(now) {
			if (!self.running) return;
			var dt = Math.min(0.05, (now - self.last) / 1000);
			self.last = now;
			self.onFrame(dt);
			self.raf = requestAnimationFrame(step);
		}
		this.raf = requestAnimationFrame(step);
	};

	Clock.prototype.stop = function () {
		this.running = false;
		cancelAnimationFrame(this.raf);
	};

	// Animates a number or an array of numbers. Returns a cancel function.
	function tween(from, to, seconds, update, done) {
		var isArray = Array.isArray(from);
		function at(t) {
			if (!isArray) return lerp(from, to, t);
			return from.map(function (f, i) {
				return lerp(f, to[i], t);
			});
		}
		if (reduced() || seconds <= 0) {
			update(at(1));
			if (done) done();
			return function () {};
		}
		var start = performance.now();
		var raf = 0;
		var cancelled = false;
		function step(now) {
			if (cancelled) return;
			var t = clamp((now - start) / (seconds * 1000), 0, 1);
			update(at(ease(t)));
			if (t < 1) raf = requestAnimationFrame(step);
			else if (done) done();
		}
		raf = requestAnimationFrame(step);
		return function () {
			cancelled = true;
			cancelAnimationFrame(raf);
		};
	}

	// Wires the problem/fix buttons of a figure.
	function bindModes(fig, onChange) {
		var buttons = fig.querySelectorAll("[data-mode-btn]");
		buttons.forEach(function (button) {
			button.addEventListener("click", function () {
				var mode = button.getAttribute("data-mode-btn");
				if (fig.dataset.mode === mode) return;
				fig.dataset.mode = mode;
				buttons.forEach(function (b) {
					b.setAttribute("aria-pressed", String(b === button));
				});
				onChange(mode);
			});
		});
	}

	function setMode(fig, mode) {
		fig.dataset.mode = mode;
	}


	// Moves a group to (x, y).
	function moveTo(g, x, y) {
		g.setAttribute("transform", "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ")");
	}

	function drawPerson(g, scale) {
		var s = scale || 1;
		svg("circle", { cx: 0, cy: -30 * s, r: 7 * s }, g);
		svg("rect", { x: -6 * s, y: -22 * s, width: 12 * s, height: 22 * s, rx: 5 * s }, g);
	}

	// Position along keyframes [[t, x, y], ...], holding the ends.
	function along(keys, t) {
		if (t <= keys[0][0]) return [keys[0][1], keys[0][2]];
		for (var i = 1; i < keys.length; i++) {
			if (t <= keys[i][0]) {
				var a = keys[i - 1];
				var b = keys[i];
				var k = (t - a[0]) / (b[0] - a[0]);
				return [lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
			}
		}
		var last = keys[keys.length - 1];
		return [last[1], last[2]];
	}

	// Draws paths on with a dash transition.
	function drawOn(paths, seconds, stagger) {
		paths.forEach(function (path, i) {
			if (reduced()) return;
			var len = path.getTotalLength();
			path.style.transition = "none";
			path.style.strokeDasharray = len;
			path.style.strokeDashoffset = len;
			path.getBoundingClientRect();
			path.style.transition =
				"stroke-dashoffset " + seconds + "s ease " + i * stagger + "s";
			path.style.strokeDashoffset = 0;
		});
	}

	/* 1 · Six titles, one question --------------------------------- */
	function initMask(fig) {
		var layer = fig.querySelector(".badges");
		var fill = fig.querySelector(".meter-fill");
		var titles = [
			"Scholar",
			"Revolutionary",
			"Public speaker",
			"Journalist",
			"Artist",
			"Disc jockey",
		];
		var angle = -Math.PI / 2;
		var cancel = function () {};

		var badges = titles.map(function (name, i) {
			var g = svg("g", { class: "badge" }, layer);
			var w = name.length * 8.2 + 34;
			svg("rect", { x: -w / 2, y: -17, width: w, height: 34, rx: 17 }, g);
			svg("text", { class: "t-s", y: 5, "text-anchor": "middle" }, g)
				.textContent = name;
			var check = svg("g", { class: "badge-check" }, g);
			svg("circle", { cx: w / 2 - 4, cy: -15, r: 8 }, check);
			svg(
				"text",
				{
					x: w / 2 - 4,
					y: -11,
					"text-anchor": "middle",
					style: "font-size: 11px; fill: #0b1120; font-weight: 700",
				},
				check,
			).textContent = "✓";
			return { g: g, i: i, x: 320, y: 150 };
		});

		function targets() {
			if (fig.dataset.mode === "problem") {
				// The titles slide aside into a pile, out of the spotlight.
				return badges.map(function (b) {
					return [92, 42 + b.i * 42];
				});
			}
			if (fig.dataset.mode === "fix") {
				// Backed titles settle either side, leaving the meter clear.
				return badges.map(function (b) {
					return [b.i % 2 ? 535 : 105, 56 + Math.floor(b.i / 2) * 84];
				});
			}
			return badges.map(function (b) {
				var a = angle + (b.i * Math.PI * 2) / badges.length;
				return [320 + 232 * Math.cos(a), 140 + 112 * Math.sin(a)];
			});
		}

		function place(k) {
			var t = targets();
			badges.forEach(function (b, i) {
				b.x = lerp(b.x, t[i][0], k);
				b.y = lerp(b.y, t[i][1], k);
				moveTo(b.g, b.x, b.y);
			});
		}

		function meter() {
			var to = fig.dataset.mode === "fix" ? 153 : 54;
			var from = Number(fill.getAttribute("width"));
			cancel();
			cancel = tween(from, to, 1, function (v) {
				fill.setAttribute("width", v.toFixed(1));
			});
		}

		var clock = new Clock(function (dt) {
			if (fig.dataset.mode === "see") angle += dt * 0.18;
			place(1 - Math.exp(-dt * 5));
		});

		bindModes(fig, function (mode) {
			if (mode === "fix") fill.setAttribute("width", 54);
			meter();
			if (reduced()) place(1);
		});

		place(1);

		return {
			show: function () {
				if (reduced()) place(1);
				else clock.start();
			},
			hide: function () {
				clock.stop();
			},
		};
	}

	/* 2 · Familiarity is not expertise ----------------------------- */
	function initPlateau(fig) {
		var X0 = 60;
		var X1 = 610;
		var BASE = 220;
		var reveal = fig.querySelector(".reveal-rect");
		var cursor = fig.querySelector(".cursor");
		var familiar = fig.querySelector(".familiar");
		var expert = fig.querySelector(".expert");
		var gap = fig.querySelector(".gap-area");
		var yearsEl = fig.querySelector("[data-years]");
		var stateEl = fig.querySelector("[data-state]");
		var yearsG = fig.querySelector(".years");
		var cancel = function () {};

		for (var k = 2; k <= 10; k += 2) {
			svg(
				"text",
				{
					class: "t-mono",
					x: X0 + ((X1 - X0) * k) / 10,
					y: 244,
					"text-anchor": "end",
				},
				yearsG,
			).textContent = "YEAR " + k;
		}

		function fam(t) {
			return BASE - 165 * Math.pow(t, 0.6);
		}

		function exp(t, fix) {
			return fix
				? BASE - 150 * Math.pow(t, 0.65)
				: BASE - 75 * (1 - Math.exp(-t * 6));
		}

		function build() {
			var fix = fig.dataset.mode === "fix";
			var top = [];
			var bottom = [];
			for (var i = 0; i <= 60; i++) {
				var t = i / 60;
				var x = (X0 + (X1 - X0) * t).toFixed(1);
				top.push(x + " " + fam(t).toFixed(1));
				bottom.push(x + " " + exp(t, fix).toFixed(1));
			}
			familiar.setAttribute("d", "M" + top.join(" L"));
			expert.setAttribute("d", "M" + bottom.join(" L"));
			gap.setAttribute(
				"d",
				"M" + top.join(" L") + " L" + bottom.reverse().join(" L") + " Z",
			);
		}

		function draw(p) {
			var fix = fig.dataset.mode === "fix";
			var x = X0 + (X1 - X0) * p;
			reveal.setAttribute("width", (x + 4).toFixed(1));
			cursor.setAttribute("x1", x.toFixed(1));
			cursor.setAttribute("x2", x.toFixed(1));
			cursor.setAttribute("opacity", p > 0 && p < 1 ? 0.5 : 0);
			yearsEl.textContent = Math.round(10 * p);
			if (fix) {
				stateEl.textContent = "still growing";
				stateEl.className = "is-green";
			} else if (p < 0.3) {
				stateEl.textContent = "climbing";
				stateEl.className = "";
			} else {
				stateEl.textContent = "stalled";
				stateEl.className = "is-rose";
			}
		}

		function run() {
			build();
			cancel();
			cancel = tween(0, 1, 6, draw);
		}

		bindModes(fig, run);
		build();
		draw(1);

		return { first: run };
	}

	/* 3 · The peak that is not the peak ---------------------------- */
	function initPeak(fig) {
		var trail = fig.querySelector(".trail");
		var clouds = fig.querySelector(".clouds");
		var climber = fig.querySelector(".climber");
		var guide = fig.querySelector(".guide");
		var len = trail.getTotalLength();
		var t = 0;

		drawPerson(climber, 1);
		drawPerson(guide, 1);
		guide.querySelectorAll("circle, rect").forEach(function (n) {
			n.setAttribute("fill", "#34d399");
		});

		function at(g, length) {
			var p = trail.getPointAtLength(clamp(length, 0, len));
			moveTo(g, p.x, p.y);
		}

		function frame() {
			clouds.setAttribute(
				"transform",
				"translate(" + (Math.sin(t * 0.6) * 12).toFixed(1) + " 0)",
			);
			if (fig.dataset.mode === "fix") {
				var u = Math.min(1, (t % 7.5) / 6);
				guide.setAttribute("opacity", 1);
				at(climber, len * u * 0.82);
				at(guide, len * Math.min(1, u * 0.82 + 0.14));
			} else {
				guide.setAttribute("opacity", 0);
				at(climber, 0);
			}
		}

		var clock = new Clock(function (dt) {
			t += dt;
			frame();
		});

		bindModes(fig, function () {
			t = 0;
			if (reduced()) {
				t = 6;
				frame();
			}
		});

		frame();

		return {
			show: function () {
				if (reduced()) frame();
				else clock.start();
			},
			hide: function () {
				clock.stop();
			},
		};
	}

	/* 4 · Two ways into the same seat ------------------------------ */
	function initDoors(fig) {
		var q = fig.querySelector(".cand--q");
		var c = fig.querySelector(".cand--c");
		var seat = fig.querySelector(".seat");
		var note = fig.querySelector(".seat-note");
		var CYCLE = 8.5;
		var t = 0;

		var Q = [
			[0, 30, 110], [0.8, 200, 110], [1.5, 200, 110], [2.3, 320, 110],
			[3.0, 320, 110], [3.8, 440, 110], [4.5, 440, 110], [5.2, 540, 110],
			[5.7, 593, 196],
		];
		var Q_BOUNCE = Q.concat([[6.2, 520, 150]]);
		var C_SIDE = [[0, 30, 252], [1.4, 520, 252], [2.0, 593, 196]];
		var C_OPEN = [
			[0, 0, 110], [0.8, 170, 110], [1.5, 170, 110], [2.3, 290, 110],
			[3.0, 290, 110], [3.8, 410, 110], [4.5, 410, 110], [5.1, 410, 170],
		];

		function setNote(text, cls) {
			note.textContent = text;
			note.setAttribute("class", "t-s seat-note " + cls);
		}

		function frame(time) {
			var fix = fig.dataset.mode === "fix";
			var qp;
			var cp;
			var qo = 1;
			var co = 1;
			seat.classList.remove("is-amber", "is-green");
			setNote("", "");

			if (fix) {
				qp = along(Q, time);
				cp = along(C_OPEN, time);
				if (time > 4.5) {
					co = Math.max(0, 1 - (time - 4.5) / 0.6);
					if (time < 5.7) setNote("Did not make the cut", "t-rose");
				}
				if (time >= 5.7) {
					seat.classList.add("is-green");
					setNote("Best candidate ✓", "t-green");
				}
			} else {
				qp = along(Q_BOUNCE, time);
				cp = along(C_SIDE, time);
				if (time >= 2.0) {
					seat.classList.add("is-amber");
					setNote("Filled by connection", "");
					note.style.fill = "#fbbf24";
				}
				if (time >= 5.6) {
					qo = Math.max(0.3, 1 - (time - 5.6) / 0.6);
					setNote("Already filled", "t-rose");
				}
			}
			if (fix || time < 2.0 || time >= 5.6) note.style.fill = "";

			moveTo(q, qp[0], qp[1]);
			moveTo(c, cp[0], cp[1]);
			q.setAttribute("opacity", qo);
			c.setAttribute("opacity", co);
		}

		var clock = new Clock(function (dt) {
			t = (t + dt) % CYCLE;
			frame(t);
		});

		bindModes(fig, function () {
			t = 0;
			if (reduced()) frame(7);
		});

		frame(7);

		return {
			show: function () {
				if (reduced()) frame(7);
				else clock.start();
			},
			hide: function () {
				clock.stop();
			},
		};
	}

	/* 5 · 739 hires ------------------------------------------------- */
	function initAudit(fig) {
		var layer = fig.querySelector(".hires");
		var countEl = fig.querySelector("[data-count]");
		var labelEl = countEl.parentNode;
		var TOTAL = 739;
		var COLS = 37;
		var dots = [];
		var cancel = function () {};

		for (var i = 0; i < TOTAL; i++) {
			dots.push(
				svg(
					"circle",
					{
						class: "hire",
						cx: 50 + (i % COLS) * 15,
						cy: 22 + Math.floor(i / COLS) * 15,
						r: 5,
					},
					layer,
				),
			);
		}

		function show(n) {
			var count = Math.round(n);
			dots.forEach(function (d, i) {
				d.setAttribute("opacity", i < count ? 1 : 0.08);
			});
			countEl.textContent = count;
		}

		function label() {
			var fix = fig.dataset.mode === "fix";
			labelEl.firstChild.textContent = fix
				? "Should be hired through competitive recruitment: "
				: "Hired without evidence of competitive recruitment: ";
			countEl.className = fix ? "is-green" : "is-rose";
		}

		bindModes(fig, label);
		show(TOTAL);

		return {
			first: function () {
				cancel();
				cancel = tween(0, TOTAL, 3.2, show);
			},
		};
	}

	/* 6 · What the system teaches people --------------------------- */
	function initIncentive(fig) {
		var rowsEl = fig.querySelector(".rows");
		var range = fig.querySelector('input[type="range"]');
		var verdict = fig.querySelector(".viz__verdict");
		var X0 = 280;
		var W = 330;
		var touched = false;
		var cancel = function () {};
		var defs = [
			{ name: ["Reason to keep", "improving"], at: function (c) { return 100 - 0.88 * c; } },
			{ name: ["Qualified people", "who bother to apply"], at: function (c) { return 100 - 0.72 * c; } },
			{ name: ["Performance", "on the job"], at: function (c) { return 95 - 0.75 * c; } },
		];

		var rows = defs.map(function (d, i) {
			var y = 40 + i * 64;
			svg("text", { class: "t-s", x: 16, y: y - 2 }, rowsEl).textContent = d.name[0];
			svg("text", { class: "t-s", x: 16, y: y + 16 }, rowsEl).textContent = d.name[1];
			svg("rect", { class: "track", x: X0, y: y - 10, width: W, height: 20, rx: 10 }, rowsEl);
			return svg("rect", { x: X0, y: y - 10, width: W, height: 20, rx: 10 }, rowsEl);
		});

		function color(v) {
			if (v >= 60) return "#34d399";
			if (v >= 35) return "#fbbf24";
			return "#fb7185";
		}

		function render(c) {
			rows.forEach(function (bar, i) {
				var v = clamp(defs[i].at(c), 4, 100);
				bar.setAttribute("width", ((W * v) / 100).toFixed(1));
				bar.setAttribute("fill", color(v));
			});
			if (c < 30) {
				verdict.textContent = "Merit decides, so people have every reason to get better.";
				verdict.className = "viz__verdict is-green";
			} else if (c < 65) {
				verdict.textContent = "Mixed signals: why study for years when a phone call works?";
				verdict.className = "viz__verdict";
				verdict.style.color = "var(--viz-amber)";
				return;
			} else {
				verdict.textContent = "Connections decide, and competence becomes optional.";
				verdict.className = "viz__verdict is-rose";
			}
			verdict.style.color = "";
		}

		function set(v) {
			range.value = Math.round(v);
			render(v);
		}

		range.addEventListener("input", function () {
			touched = true;
			cancel();
			render(Number(range.value));
		});

		render(Number(range.value));

		return {
			first: function () {
				if (reduced() || touched) return;
				cancel = tween(20, 88, 2.2, set, function () {
					if (touched) return;
					cancel = tween(88, 20, 2.2, set);
				});
			},
		};
	}

	/* 7 · Same person, two standards ------------------------------- */
	function initMirror(fig) {
		var high = fig.querySelector(".crossbar--high");
		var low = fig.querySelector(".crossbar--low");
		var current = [136, 236];
		var cancel = function () {};

		function draw(v) {
			current = v;
			high.setAttribute("y1", v[0]);
			high.setAttribute("y2", v[0]);
			low.setAttribute("y1", v[1]);
			low.setAttribute("y2", v[1]);
		}

		function animate(from) {
			var to = fig.dataset.mode === "fix" ? [176, 176] : [136, 236];
			cancel();
			cancel = tween(from || current.slice(), to, 1.1, draw);
		}

		bindModes(fig, function () {
			animate();
		});

		return {
			first: function () {
				// Start level, then watch the bar move with self-interest.
				draw([186, 186]);
				animate([186, 186]);
			},
		};
	}

	/* 8 · The student and the imposter ----------------------------- */
	function initShield(fig) {
		var layer = fig.querySelector(".drops");
		var studentBar = fig.querySelector(".grow--student");
		var imposterBar = fig.querySelector(".grow--imposter");
		var STUDENT = [150, 188];
		var SHIELD = [470, 184];
		var R = 62;
		var drops = [];
		var spawnTimer = 0;
		var side = 0;
		var growth = 0.25;
		var hold = 0;

		function bar(el, g) {
			var h = 140 * g;
			el.setAttribute("y", (250 - h).toFixed(1));
			el.setAttribute("height", h.toFixed(1));
		}

		function spawn() {
			side = 1 - side;
			var cx = side ? SHIELD[0] : STUDENT[0];
			var x = cx + (Math.random() - 0.5) * 180;
			var y = 40;
			var tx = side ? SHIELD[0] : STUDENT[0];
			var ty = side ? 150 : STUDENT[1];
			var d = Math.hypot(tx - x, ty - y);
			drops.push({
				el: svg("circle", { r: 4.5, cx: x, cy: y, fill: "#cbd5e1" }, layer),
				x: x,
				y: y,
				vx: ((tx - x) / d) * 170,
				vy: ((ty - y) / d) * 170,
				imposter: !!side,
				bounced: false,
				life: 0,
			});
		}

		var clock = new Clock(function (dt) {
			spawnTimer += dt;
			if (spawnTimer > 0.28) {
				spawnTimer = 0;
				spawn();
			}

			if (growth >= 0.95) {
				hold += dt;
				if (hold > 1.6) {
					growth = 0.25;
					hold = 0;
				}
			}

			for (var i = drops.length - 1; i >= 0; i--) {
				var d = drops[i];
				d.life += dt;
				d.x += d.vx * dt;
				d.y += d.vy * dt;
				var gone = d.life > 2.5;

				if (d.imposter && !d.bounced) {
					var nx = d.x - SHIELD[0];
					var ny = d.y - SHIELD[1];
					var dist = Math.hypot(nx, ny);
					if (dist < R && d.y < 160) {
						nx /= dist;
						ny /= dist;
						var dot = d.vx * nx + d.vy * ny;
						d.vx -= 2 * dot * nx;
						d.vy -= 2 * dot * ny;
						d.bounced = true;
						d.el.setAttribute("fill", "#fb7185");
					}
				} else if (!d.imposter) {
					if (Math.hypot(d.x - STUDENT[0], d.y - STUDENT[1]) < 14) {
						growth = Math.min(0.95, growth + 0.03);
						gone = true;
					}
				}

				if (d.bounced) d.el.setAttribute("opacity", Math.max(0, 1 - d.life / 2));

				if (gone || d.y > 300 || d.y < -20) {
					d.el.remove();
					drops.splice(i, 1);
					continue;
				}
				d.el.setAttribute("cx", d.x.toFixed(1));
				d.el.setAttribute("cy", d.y.toFixed(1));
			}

			bar(studentBar, growth);
		});

		bar(studentBar, reduced() ? 0.9 : 0.25);
		bar(imposterBar, 0.25);

		return {
			show: function () {
				if (!reduced()) clock.start();
			},
			hide: function () {
				clock.stop();
			},
		};
	}

	/* 9 · One finger out, three pointing back ---------------------- */
	function initFinger(fig) {
		var arrowsEl = fig.querySelector(".arrows");
		var index = fig.querySelector(".index");
		var t = 0;
		var ends = [
			["M268 160 C232 160 240 84 210 84", 210, 84],
			["M266 180 C236 180 236 155 210 155", 210, 155],
			["M270 200 C236 200 236 218 210 218", 210, 218],
		];
		var paths = ends.map(function (e) {
			var p = svg("path", { class: "back-arrow", d: e[0] }, arrowsEl);
			svg("circle", { cx: e[1], cy: e[2], r: 4, fill: "#34d399" }, arrowsEl);
			return p;
		});
		arrowsEl.setAttribute("data-show", "fix");

		var clock = new Clock(function (dt) {
			t += dt;
			var poke = fig.dataset.mode === "fix" ? 0 : Math.max(0, Math.sin(t * 5)) * 10;
			index.setAttribute("transform", "translate(" + poke.toFixed(1) + " 0)");
		});

		bindModes(fig, function (mode) {
			if (mode === "fix") drawOn(paths, 0.8, 0.25);
		});

		return {
			show: function () {
				if (!reduced()) clock.start();
			},
			hide: function () {
				clock.stop();
			},
		};
	}

	/* Boot ---------------------------------------------------------- */
	var builders = {
		mask: initMask,
		plateau: initPlateau,
		peak: initPeak,
		doors: initDoors,
		audit: initAudit,
		incentive: initIncentive,
		mirror: initMirror,
		shield: initShield,
		finger: initFinger,
	};

	function boot() {
		var figures = [];
		document.querySelectorAll("[data-viz]").forEach(function (fig) {
			var build = builders[fig.getAttribute("data-viz")];
			if (!build) return;
			var api = build(fig) || {};
			api.seen = false;
			figures.push({ fig: fig, api: api });
		});

		function enter(api) {
			if (!api.seen) {
				api.seen = true;
				if (api.first) api.first();
			}
			if (api.show) api.show();
		}

		if (!("IntersectionObserver" in window)) {
			figures.forEach(function (f) {
				enter(f.api);
			});
			return;
		}

		var observer = new IntersectionObserver(
			function (entries) {
				entries.forEach(function (entry) {
					var item = figures.filter(function (f) {
						return f.fig === entry.target;
					})[0];
					if (!item) return;
					if (entry.isIntersecting) enter(item.api);
					else if (item.api.hide) item.api.hide();
				});
			},
			{ threshold: 0.35 },
		);

		figures.forEach(function (f) {
			observer.observe(f.fig);
		});
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", boot);
	} else {
		boot();
	}
})();
