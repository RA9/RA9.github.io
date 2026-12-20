/* ============================================
   Mistaken Identity: animated figures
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

	/* 1 · The excuse loop ------------------------------------------ */
	function initLoop(fig) {
		var loop = fig.querySelector(".loop-track");
		var fix = fig.querySelector(".fix-track");
		var runner = fig.querySelector(".runner");
		var root = fig.querySelector(".root");
		var chevrons = fig.querySelector(".loop-chevrons");
		var loopLen = loop.getTotalLength();
		var fixLen = fix.getTotalLength();
		var t = 0;

		[0.125, 0.375, 0.625, 0.875].forEach(function (f) {
			var p = loop.getPointAtLength(f * loopLen);
			var q = loop.getPointAtLength(f * loopLen + 1);
			var angle = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
			svg(
				"path",
				{
					class: "chev",
					d: "M-6 -6 L6 0 L-6 6 Z",
					transform:
						"translate(" + p.x + " " + p.y + ") rotate(" + angle + ")",
				},
				chevrons,
			);
		});

		function place(path, length) {
			var p = path.getPointAtLength(length);
			runner.setAttribute("cx", p.x);
			runner.setAttribute("cy", p.y);
		}

		function still() {
			if (fig.dataset.mode === "fix") {
				place(fix, fixLen);
				root.classList.add("is-hit");
			} else {
				place(loop, 0);
				root.classList.remove("is-hit");
			}
		}

		var clock = new Clock(function (dt) {
			t += dt;
			if (fig.dataset.mode === "fix") {
				var u = Math.min(1, (t % 3.6) / 2.4);
				place(fix, ease(u) * fixLen);
				root.classList.toggle("is-hit", u > 0.45);
			} else {
				place(loop, ((t % 6) / 6) * loopLen);
				root.classList.remove("is-hit");
			}
		});

		bindModes(fig, function () {
			t = 0;
			if (reduced()) still();
		});

		return {
			show: function () {
				if (reduced()) still();
				else clock.start();
			},
			hide: function () {
				clock.stop();
			},
		};
	}

	/* 2 · Degrees that never reach their field ---------------------- */
	function initDegree(fig) {
		var layer = fig.querySelector(".dots");
		var reasonEl = fig.querySelector(".reason");
		var doors = fig.querySelectorAll(".door");
		var countIn = fig.querySelector('[data-count="in"]');
		var countOut = fig.querySelector('[data-count="out"]');
		var lanes = [70, 130, 190];
		var colors = ["#818cf8", "#60a5fa", "#c084fc"];
		var reasons = [
			"Little practical training",
			"Limited exposure",
			"Bills that cannot wait",
		];
		var dots = [];
		var spawnTimer = 0;
		var reasonTimer = 0;
		var reasonIndex = 0;
		var nIn = 0;
		var nOut = 0;

		function render() {
			countIn.textContent = nIn;
			countOut.textContent = nOut;
		}

		function reset() {
			dots.forEach(function (d) {
				d.el.remove();
			});
			dots = [];
			nIn = 0;
			nOut = 0;
			if (reduced()) {
				// A still frame can't count, so show the typical split.
				var fix = fig.dataset.mode === "fix";
				nIn = fix ? 17 : 3;
				nOut = fix ? 3 : 17;
			}
			render();
		}

		function spawn() {
			var lane = Math.floor(Math.random() * 3);
			var fix = fig.dataset.mode === "fix";
			dots.push({
				el: svg(
					"circle",
					{ r: 7, cx: 80, cy: lanes[lane], fill: colors[lane] },
					layer,
				),
				lane: lane,
				x: 80,
				y: lanes[lane],
				divert: Math.random() < (fix ? 0.15 : 0.85),
				phase: "run",
				t: 0,
				targetX: 190 + Math.random() * 260,
			});
		}

		function lightDoor(lane) {
			var door = doors[lane];
			door.classList.add("is-lit");
			setTimeout(function () {
				door.classList.remove("is-lit");
			}, 320);
		}

		var clock = new Clock(function (dt) {
			spawnTimer += dt;
			if (spawnTimer > 0.5) {
				spawnTimer = 0;
				spawn();
			}

			reasonTimer += dt;
			if (reasonTimer > 2.2) {
				reasonTimer = 0;
				reasonIndex = (reasonIndex + 1) % reasons.length;
				reasonEl.textContent = reasons[reasonIndex];
			}

			for (var i = dots.length - 1; i >= 0; i--) {
				var d = dots[i];
				if (d.phase === "run") {
					var stopX = d.divert ? 343 : 548;
					d.x = Math.min(stopX, d.x + 150 * dt);
					if (d.x >= stopX) {
						d.t = 0;
						d.x0 = d.x;
						d.y0 = d.y;
						if (d.divert) {
							d.phase = "fall";
						} else {
							d.phase = "fade";
							nIn++;
							lightDoor(d.lane);
							render();
						}
					}
				} else if (d.phase === "fall") {
					d.t = Math.min(1, d.t + dt / 0.9);
					var u = d.t;
					var cx = d.x0 + 12;
					var cy = 250;
					d.x = (1 - u) * (1 - u) * d.x0 + 2 * (1 - u) * u * cx + u * u * d.targetX;
					d.y = (1 - u) * (1 - u) * d.y0 + 2 * (1 - u) * u * cy + u * u * 287;
					if (u >= 1) {
						d.phase = "fade";
						d.t = 0;
						nOut++;
						render();
					}
				} else {
					d.t += dt / 0.5;
					d.el.setAttribute("opacity", Math.max(0, 1 - d.t));
					if (d.t >= 1) {
						d.el.remove();
						dots.splice(i, 1);
						continue;
					}
				}
				d.el.setAttribute("cx", d.x.toFixed(1));
				d.el.setAttribute("cy", d.y.toFixed(1));
			}
		});

		bindModes(fig, reset);
		reset();

		return {
			show: function () {
				if (!reduced()) clock.start();
			},
			hide: function () {
				clock.stop();
			},
		};
	}

	/* 3 · The waiting bench --------------------------------------- */
	function initWait(fig) {
		var range = fig.querySelector('input[type="range"]');
		var num = fig.querySelector(".month-num");
		var unit = fig.querySelector(".month-unit");
		var head = fig.querySelector(".head");
		var torso = fig.querySelector(".torso");
		var meter = fig.querySelector(".meter-fill");
		var line1 = fig.querySelector(".bubble-1");
		var line2 = fig.querySelector(".bubble-2");
		var chips = fig.querySelectorAll("[data-from]");
		var stages = [
			[0, "“I’m looking for", "electrical work.”"],
			[4, "“Anything close to", "my trade.”"],
			[10, "“Office work, cleaning…", "I’ll take it.”"],
			[18, "“Anything. The", "embarrassment is too much.”"],
		];
		var cancel = function () {};

		function render(month) {
			num.textContent = month;
			unit.textContent = month === 1 ? "MONTH" : "MONTHS";
			head.setAttribute("transform", "rotate(" + month * 1.6 + " 0 116)");
			torso.setAttribute("transform", "rotate(" + month * 0.5 + " 0 170)");
			meter.setAttribute(
				"transform",
				"scale(" + Math.max(0.04, month / 24) + " 1)",
			);

			var stage = stages[0];
			stages.forEach(function (s) {
				if (month >= s[0]) stage = s;
			});
			line1.textContent = stage[1];
			line2.textContent = stage[2];

			chips.forEach(function (chip) {
				var on = month >= Number(chip.getAttribute("data-from"));
				chip.classList.toggle("is-off", !on);
				chip.classList.toggle("is-on", on);
			});
		}

		function play() {
			cancel();
			cancel = tween(0, 24, 7, function (v) {
				var m = Math.round(v);
				range.value = m;
				render(m);
			});
		}

		range.addEventListener("input", function () {
			cancel();
			render(Number(range.value));
		});

		fig.querySelector("[data-replay]").addEventListener("click", play);

		render(0);

		return {
			first: play,
		};
	}

	/* 4 · Willing is not the same as ready ------------------------- */
	function initReady(fig) {
		var rowsEl = fig.querySelector(".rows");
		var verdict = fig.querySelector(".viz__verdict");
		var jobButtons = fig.querySelectorAll("[data-job]");
		var trainButton = fig.querySelector("[data-train]");
		var skills = [
			"Computer basics",
			"Email & documents",
			"Records & scheduling",
			"Hands-on reliability",
		];
		var HAS = [15, 10, 25, 85];
		var TRAINED = [80, 78, 72, 85];
		var NEEDS = {
			house: [0, 0, 10, 75],
			cleaner: [0, 0, 5, 70],
			office: [80, 75, 70, 60],
		};
		var NAMES = {
			house: "House help",
			cleaner: "Cleaner",
			office: "Office assistant",
		};
		var X0 = 236;
		var W = 380;
		var job = "office";
		var trained = false;
		var current = [0, 0, 0, 0, 0, 0, 0, 0];
		var cancel = function () {};

		var rows = skills.map(function (name, i) {
			var y = 30 + i * 56;
			svg("text", { x: 16, y: y + 5, class: "t-s" }, rowsEl).textContent =
				name;
			svg(
				"rect",
				{ class: "track", x: X0, y: y - 9, width: W, height: 18, rx: 9 },
				rowsEl,
			);
			return {
				gap: svg(
					"rect",
					{ class: "gap", x: X0, y: y - 9, width: 0, height: 18 },
					rowsEl,
				),
				has: svg(
					"rect",
					{ class: "has", x: X0, y: y - 9, width: 0, height: 18, rx: 9 },
					rowsEl,
				),
				need: svg(
					"line",
					{ class: "need", x1: X0, x2: X0, y1: y - 16, y2: y + 16 },
					rowsEl,
				),
			};
		});

		function draw(values) {
			rows.forEach(function (row, i) {
				var has = values[i];
				var need = values[i + 4];
				var hx = (W * has) / 100;
				var nx = (W * need) / 100;
				row.has.setAttribute("width", Math.max(0, hx).toFixed(1));
				row.gap.setAttribute("x", (X0 + hx).toFixed(1));
				row.gap.setAttribute("width", Math.max(0, nx - hx).toFixed(1));
				row.need.setAttribute("x1", (X0 + nx).toFixed(1));
				row.need.setAttribute("x2", (X0 + nx).toFixed(1));
				row.need.setAttribute("opacity", need > 1 ? 1 : 0);
			});
		}

		function target() {
			return (trained ? TRAINED : HAS).concat(NEEDS[job]);
		}

		function update(seconds) {
			var to = target();
			var gap = 0;
			for (var i = 0; i < 4; i++) gap += Math.max(0, to[i + 4] - to[i]);

			if (gap === 0) {
				verdict.textContent =
					NAMES[job] +
					(trained && job === "office"
						? ": ready to start after the course. ✓"
						: ": within reach today. ✓");
				verdict.className = "viz__verdict is-green";
			} else {
				verdict.textContent =
					NAMES[job] +
					": a gap of " +
					gap +
					" points. This is where the quiet retreat happens.";
				verdict.className = "viz__verdict is-rose";
			}

			cancel();
			cancel = tween(current.slice(), to, seconds, function (v) {
				current = v;
				draw(v);
			});
		}

		jobButtons.forEach(function (button) {
			button.addEventListener("click", function () {
				job = button.getAttribute("data-job");
				jobButtons.forEach(function (b) {
					b.setAttribute("aria-pressed", String(b === button));
				});
				update(0.7);
			});
		});

		trainButton.addEventListener("click", function () {
			trained = !trained;
			trainButton.setAttribute("aria-pressed", String(trained));
			setMode(fig, trained ? "fix" : "problem");
			update(1.1);
		});

		// Before the figure is seen, show the destination without animating.
		draw(target());
		current = target();
		update(0);

		return {
			first: function () {
				current = [0, 0, 0, 0, 0, 0, 0, 0];
				update(1.4);
			},
		};
	}

	/* 5 · Matching people to opportunities ------------------------ */
	function initMatch(fig) {
		var linksEl = fig.querySelector(".links");
		var nodesEl = fig.querySelector(".nodes");
		var matchedEl = fig.querySelector("[data-matched]");
		var vacantEl = fig.querySelector("[data-vacant]");
		var ys = [50, 110, 170, 230, 290];
		var people = [
			"Accounting grad",
			"TVET electrician",
			"Nursing grad",
			"School leaver",
			"IT grad",
		];
		var roles = [
			"Bookkeeper",
			"Electrical tech",
			"Ward nurse",
			"Office assistant",
			"Help desk",
		];
		// Today: who-you-know placements. null means nothing found.
		var today = [4, 3, null, 1, null];

		function pill(cx, y, label, parent) {
			var g = svg(
				"g",
				{ class: "pill", transform: "translate(" + cx + " " + y + ")" },
				parent,
			);
			svg("rect", { x: -85, y: -18, width: 170, height: 36, rx: 18 }, g);
			svg(
				"text",
				{ class: "t-s", y: 5, "text-anchor": "middle" },
				g,
			).textContent = label;
			return g;
		}

		var personPills = people.map(function (name, i) {
			return pill(105, ys[i], name, nodesEl);
		});
		var rolePills = roles.map(function (name, i) {
			return pill(535, ys[i], name, nodesEl);
		});

		function draw() {
			var fix = fig.dataset.mode === "fix";
			linksEl.textContent = "";
			var paths = [];
			var taken = {};

			if (fix) {
				ys.forEach(function (y) {
					paths.push(
						svg(
							"path",
							{
								class: "link link--good",
								d:
									"M190 " + y + " C250 " + y + " 270 170 320 170" +
									" C370 170 390 " + y + " 450 " + y,
							},
							linksEl,
						),
					);
				});
			} else {
				today.forEach(function (j, i) {
					var y = ys[i];
					if (j === null) {
						// Goes nowhere: a short line that trails off into a "?".
						paths.push(
							svg(
								"path",
								{
									class: "link link--bad",
									d: "M190 " + y + " C214 " + y + " 222 " + (y + 14) + " 228 " + (y + 22),
								},
								linksEl,
							),
						);
						svg(
							"text",
							{ class: "t-h t-rose", x: 232, y: y + 38 },
							linksEl,
						).textContent = "?";
					} else {
						taken[j] = true;
						paths.push(
							svg(
								"path",
								{
									class: "link link--bad",
									d:
										"M190 " + y + " C300 " + y + " 340 " + ys[j] +
										" 450 " + ys[j],
								},
								linksEl,
							),
						);
					}
				});
			}

			personPills.forEach(function (p, i) {
				p.classList.toggle("is-idle", !fix && today[i] === null);
			});
			rolePills.forEach(function (p, j) {
				p.classList.toggle("is-idle", !fix && !taken[j]);
			});

			matchedEl.textContent = fix ? "5 of 5" : "0 of 5";
			matchedEl.className = fix ? "is-green" : "is-rose";
			vacantEl.textContent = fix ? "0" : "2";
			vacantEl.className = fix ? "is-green" : "is-rose";

			if (reduced()) return;
			paths.forEach(function (path, i) {
				var len = path.getTotalLength();
				path.style.strokeDasharray = len;
				path.style.strokeDashoffset = len;
				// Force a reflow so the transition starts from the hidden state.
				path.getBoundingClientRect();
				path.style.transition =
					"stroke-dashoffset 0.9s ease " + i * 0.22 + "s";
				path.style.strokeDashoffset = 0;
			});
		}

		bindModes(fig, draw);
		draw();

		return {
			show: draw,
		};
	}

	/* 6 · When the urgent problem arrives ------------------------- */
	function initRace(fig) {
		var rowsEl = fig.querySelector(".rows");
		var cursor = fig.querySelector(".cursor");
		var X0 = 200;
		var W = 410;
		var PROBLEM = 0.4;
		var plans = [
			{
				label: ["Placed out of", "sympathy"],
				segs: [
					[0, 1, "seat"],
					[PROBLEM, 1, "open"],
				],
				solved: null,
			},
			{
				label: ["Trained first,", "then placed"],
				segs: [
					[0, 0.3, "train"],
					[0.3, 1, "seat"],
					[PROBLEM, 0.5, "open"],
					[0.5, 1, "solved"],
				],
				solved: 0.5,
			},
			{
				label: ["The right fit", "from the start"],
				segs: [
					[0, 1, "seat"],
					[PROBLEM, 0.45, "open"],
					[0.45, 1, "solved"],
				],
				solved: 0.45,
			},
		];
		var running = false;

		var rows = plans.map(function (plan, i) {
			var y = 66 + i * 70;
			svg("text", { class: "t-s", x: 16, y: y - 3 }, rowsEl).textContent =
				plan.label[0];
			svg("text", { class: "t-s", x: 16, y: y + 15 }, rowsEl).textContent =
				plan.label[1];
			svg(
				"rect",
				{ class: "track", x: X0, y: y - 10, width: W, height: 20, rx: 4 },
				rowsEl,
			);
			var segs = plan.segs.map(function (s) {
				return {
					from: s[0],
					to: s[1],
					el: svg(
						"rect",
						{
							class: "seg--" + s[2],
							x: X0 + W * s[0],
							y: y - 10,
							width: 0,
							height: 20,
						},
						rowsEl,
					),
				};
			});
			var mark = plan.solved
				? svg(
						"text",
						{
							class: "t-h t-green",
							x: X0 + W * plan.solved,
							y: y - 16,
							"text-anchor": "middle",
							opacity: 0,
						},
						rowsEl,
					)
				: svg(
						"text",
						{
							class: "t-s t-rose",
							x: X0 + W,
							y: y - 16,
							"text-anchor": "end",
							opacity: 0,
						},
						rowsEl,
					);
			mark.textContent = plan.solved ? "✓" : "Still open…";
			return { segs: segs, mark: mark, at: plan.solved || 1 };
		});

		function draw(p) {
			rows.forEach(function (row) {
				row.segs.forEach(function (s) {
					var w = Math.max(0, Math.min(p, s.to) - s.from) * W;
					s.el.setAttribute("width", w.toFixed(1));
				});
				row.mark.setAttribute("opacity", p >= row.at - 0.001 ? 1 : 0);
			});
			var x = (X0 + W * p).toFixed(1);
			cursor.setAttribute("x1", x);
			cursor.setAttribute("x2", x);
			cursor.setAttribute("opacity", p > 0 && p < 1 ? 0.6 : 0);
		}

		function run() {
			if (running) return;
			running = true;
			var start = performance.now();
			if (reduced()) {
				draw(1);
				running = false;
				return;
			}
			(function step(now) {
				var p = clamp((now - start) / 7000, 0, 1);
				draw(p);
				if (p < 1) requestAnimationFrame(step);
				else running = false;
			})(start);
		}

		fig.querySelector("[data-replay]").addEventListener("click", run);
		draw(1);

		return {
			show: run,
		};
	}

	/* 7 · A position vs an opportunity ---------------------------- */
	function initLadder(fig) {
		var tower = fig.querySelector(".tower");
		var dropper = fig.querySelector(".drop-person");
		var climber = fig.querySelector(".climb-person");
		var qmarks = fig.querySelectorAll(".qmark");
		var check = fig.querySelector(".check");
		var CYCLE = 5.6;
		var stops = [
			[340, 270],
			[382, 230],
			[442, 190],
			[502, 150],
			[566, 88],
		];
		var t = 0;

		[dropper, climber].forEach(function (g) {
			svg("circle", { cx: 0, cy: -38, r: 9 }, g);
			svg("rect", { x: -7, y: -28, width: 14, height: 28, rx: 6 }, g);
		});

		function at(g, x, y, opacity) {
			g.setAttribute("transform", "translate(" + x + " " + y + ")");
			g.setAttribute("opacity", opacity);
		}

		function frame(time) {
			// Left: dropped straight onto the seat, then the seat wobbles.
			var angle = 0;
			var leftOpacity = 1;
			var q = 0;
			if (time < 0.8) {
				var u = time / 0.8;
				at(dropper, 158, lerp(-50, 128, u * u), Math.min(1, u * 3));
			} else {
				if (time < 3.8) {
					angle = 6 * Math.sin((time - 0.8) * 7);
					q = 1;
				} else if (time < 4.6) {
					leftOpacity = 1 - (time - 3.8) / 0.8;
					q = leftOpacity;
				} else {
					leftOpacity = 0;
				}
				at(dropper, 158, 128, leftOpacity);
			}
			tower.setAttribute("transform", "rotate(" + angle + " 160 270)");
			qmarks.forEach(function (m) {
				m.setAttribute("opacity", q);
			});

			// Right: one step at a time, then the seat.
			var pos = stops[0];
			var rightOpacity = 1;
			for (var i = 0; i < stops.length - 1; i++) {
				var start = 0.4 + i * 0.8;
				if (time >= start + 0.6) {
					pos = stops[i + 1];
				} else if (time >= start) {
					var k = (time - start) / 0.6;
					var a = stops[i];
					var b = stops[i + 1];
					pos = [
						lerp(a[0], b[0], k),
						lerp(a[1], b[1], k) - Math.sin(k * Math.PI) * 30,
					];
					break;
				} else {
					break;
				}
			}
			if (time > 4.8) rightOpacity = Math.max(0, 1 - (time - 4.8) / 0.5);
			at(climber, pos[0], pos[1], rightOpacity);
			check.setAttribute(
				"opacity",
				time > 3.5 ? Math.min(1, (time - 3.5) * 4) * rightOpacity : 0,
			);
		}

		var clock = new Clock(function (dt) {
			t = (t + dt) % CYCLE;
			frame(t);
		});

		frame(3);

		return {
			show: function () {
				if (reduced()) frame(3.6);
				else clock.start();
			},
			hide: function () {
				clock.stop();
			},
		};
	}

	/* 8 · Six years in office ------------------------------------- */
	function initTenure(fig) {
		var X0 = 60;
		var X1 = 610;
		var BASE = 220;
		var STEP = 26;
		var yearsEl = fig.querySelector(".years");
		var reviewsEl = fig.querySelector(".reviews");
		var milestonesEl = fig.querySelector(".milestones");
		var results = fig.querySelector(".results");
		var reveal = fig.querySelector(".reveal-rect");
		var cursor = fig.querySelector(".cursor");
		var monthsEl = fig.querySelector("[data-months]");
		var resultsEl = fig.querySelector("[data-results]");
		var cancel = function () {};
		var stepped = "M" + X0 + " " + BASE;

		for (var k = 1; k <= 6; k++) {
			var x = X0 + ((X1 - X0) * k) / 6;
			var y = BASE - STEP * k;
			svg("text", { class: "t-mono", x: x, y: 244, "text-anchor": "end" }, yearsEl)
				.textContent = "YEAR " + k;
			svg("line", { class: "review", x1: x, x2: x, y1: 60, y2: 222 }, reviewsEl);
			svg("circle", { class: "milestone", cx: x, cy: y, r: 6 }, milestonesEl);
			stepped += " H" + x + " V" + y;
		}
		svg(
			"text",
			{ class: "t-mono", x: X1 - ((X1 - X0) * 1) / 12, y: 56, "text-anchor": "middle", style: "fill: #34d399" },
			reviewsEl,
		).textContent = "REVIEW";

		function draw(p) {
			var fix = fig.dataset.mode === "fix";
			var x = X0 + (X1 - X0) * p;
			reveal.setAttribute("width", (x + 8).toFixed(1));
			cursor.setAttribute("x1", x.toFixed(1));
			cursor.setAttribute("x2", x.toFixed(1));
			cursor.setAttribute("opacity", p > 0 && p < 1 ? 0.5 : 0);
			monthsEl.textContent = Math.round(72 * p);
			resultsEl.textContent = fix ? Math.floor(6 * p + 0.0001) : 0;
		}

		function run() {
			var fix = fig.dataset.mode === "fix";
			results.setAttribute("d", fix ? stepped : "M" + X0 + " " + BASE + " H" + X1);
			resultsEl.className = fix ? "is-green" : "is-rose";
			cancel();
			cancel = tween(0, 1, 6, draw);
		}

		bindModes(fig, run);
		draw(1);

		return {
			first: run,
		};
	}

	/* 9 · Opportunities or standards? ----------------------------- */
	function initScale(fig) {
		var range = fig.querySelector('input[type="range"]');
		var beam = fig.querySelector(".beam-g");
		var verdict = fig.querySelector(".viz__verdict");
		var PIVOT = [320, 86];
		var ARM = 170;
		var touched = false;
		var cancel = function () {};

		function makePan(g, label) {
			svg("line", { class: "pan-string", x1: 0, y1: 0, x2: -52, y2: 64 }, g);
			svg("line", { class: "pan-string", x1: 0, y1: 0, x2: 52, y2: 64 }, g);
			var weights = svg("g", {}, g);
			svg("path", { class: "pan-dish", d: "M-64 64 Q0 94 64 64 Z" }, g);
			svg("text", { class: "t-s", y: 116, "text-anchor": "middle" }, g)
				.textContent = label;
			return weights;
		}

		var left = fig.querySelector(".pan--left");
		var right = fig.querySelector(".pan--right");
		var leftWeights = makePan(left, "Open more doors");
		var rightWeights = makePan(right, "Raise the bar");

		function fillWeights(g, n, cls) {
			g.textContent = "";
			for (var i = 0; i < n; i++) {
				var col = i % 3;
				var row = Math.floor(i / 3);
				svg(
					"rect",
					{
						class: cls,
						x: (col - 1) * 21 - 9,
						y: 62 - 16 * (row + 1),
						width: 18,
						height: 14,
						rx: 2,
					},
					g,
				);
			}
		}

		function render(v) {
			var angle = v * 0.28;
			var rad = (angle * Math.PI) / 180;
			var dx = ARM * Math.cos(rad);
			var dy = ARM * Math.sin(rad);
			beam.setAttribute("transform", "rotate(" + angle + " 320 86)");
			left.setAttribute(
				"transform",
				"translate(" + (PIVOT[0] - dx) + " " + (PIVOT[1] - dy) + ")",
			);
			right.setAttribute(
				"transform",
				"translate(" + (PIVOT[0] + dx) + " " + (PIVOT[1] + dy) + ")",
			);
			var shift = Math.round(v / 17);
			fillWeights(leftWeights, clamp(3 - shift, 1, 6), "weight--open");
			fillWeights(rightWeights, clamp(3 + shift, 1, 6), "weight--bar");

			if (v < -18) {
				verdict.textContent = "Seats get filled, but the work does not get done.";
				verdict.className = "viz__verdict is-rose";
			} else if (v > 18) {
				verdict.textContent = "The bar is high, but the doors stay shut and people stay outside.";
				verdict.className = "viz__verdict is-rose";
			} else {
				verdict.textContent = "Open the doors, and prepare people to walk through them.";
				verdict.className = "viz__verdict is-green";
			}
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

		render(0);

		return {
			first: function () {
				if (reduced() || touched) return;
				cancel = tween(0, -42, 1.3, set, function () {
					if (touched) return;
					cancel = tween(-42, 42, 1.9, set, function () {
						if (touched) return;
						cancel = tween(42, 0, 1.3, set);
					});
				});
			},
		};
	}

	/* Boot ---------------------------------------------------------- */
	var builders = {
		loop: initLoop,
		degree: initDegree,
		wait: initWait,
		ready: initReady,
		match: initMatch,
		race: initRace,
		ladder: initLadder,
		tenure: initTenure,
		scale: initScale,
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
