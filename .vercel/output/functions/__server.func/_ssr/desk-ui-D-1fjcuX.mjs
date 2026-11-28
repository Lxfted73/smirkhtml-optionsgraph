import { i as __toESM } from "../_runtime.mjs";
import { J as require_react, S as require_jsx_runtime, b as Link, p as useRouterState } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as CartesianGrid, c as Tooltip, i as Line, n as YAxis, o as ReferenceLine, r as XAxis, s as ResponsiveContainer, t as LineChart } from "../_libs/recharts+[...].mjs";
import { t as create } from "../_libs/zustand.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/desk-ui-D-1fjcuX.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
/** European option math used by Smile Lab. Volatilities are decimals. */
function normCdf(x) {
	const a1 = .254829592;
	const a2 = -.284496736;
	const a3 = 1.421413741;
	const a4 = -1.453152027;
	const a5 = 1.061405429;
	const p = .3275911;
	const sign = x < 0 ? -1 : 1;
	const t = 1 / (1 + p * Math.abs(x) / Math.SQRT2);
	return .5 * (1 + sign * (1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x / 2)));
}
function forwardPrice(spot, rate, dividend, time) {
	return spot * Math.exp((rate - dividend) * time);
}
function discount(rate, time) {
	return Math.exp(-rate * time);
}
/** Teaching smile: σ(k) = σATM + α k + β k², k = ln(K/F). */
function smileVol(logMoneyness, atm, slope, convexity) {
	const raw = atm + slope * logMoneyness + convexity * logMoneyness * logMoneyness;
	return Math.max(.01, raw);
}
function d1d2(forward, strike, time, vol) {
	const volTime = vol * Math.sqrt(time);
	const d1 = (Math.log(forward / strike) + .5 * vol * vol * time) / volTime;
	return {
		d1,
		d2: d1 - volTime
	};
}
function quoteAt(forward, strike, time, rate, dividend, vol) {
	const { d1, d2 } = d1d2(forward, strike, time, vol);
	const df = discount(rate, time);
	const nd1 = normCdf(d1);
	const nd2 = normCdf(d2);
	const call = df * (forward * nd1 - strike * nd2);
	const put = df * (strike * normCdf(-d2) - forward * normCdf(-d1));
	const carry = Math.exp(-dividend * time);
	return {
		vol,
		d1,
		d2,
		call,
		put,
		spotCallDelta: carry * nd1,
		spotPutDelta: carry * (nd1 - 1),
		forwardCallDelta: nd1,
		forwardPutDelta: -normCdf(-d1)
	};
}
function strikeForForwardDelta(target, side, forward, time, atm, slope, convexity) {
	let lo = forward * (side === "put" ? .35 : 1.001);
	let hi = forward * (side === "put" ? .999 : 2.2);
	for (let i = 0; i < 48; i++) {
		const mid = (lo + hi) / 2;
		const { d1 } = d1d2(forward, mid, time, smileVol(Math.log(mid / forward), atm, slope, convexity));
		const magnitude = side === "put" ? normCdf(-d1) : normCdf(d1);
		if (side === "put") {
			if (magnitude > target) hi = mid;
			else lo = mid;
		} else if (magnitude > target) lo = mid;
		else hi = mid;
	}
	return (lo + hi) / 2;
}
function deltaStrikes(forward, time, atm, slope, convexity, delta = .25) {
	return {
		putStrike: strikeForForwardDelta(delta, "put", forward, time, atm, slope, convexity),
		callStrike: strikeForForwardDelta(delta, "call", forward, time, atm, slope, convexity)
	};
}
var useDeskStore = create((set) => ({
	spot: 100,
	ratePct: 4,
	divPct: 1.5,
	days: 30,
	atmPct: 22,
	slope: -.45,
	convexity: .35,
	probePct: 90,
	setSpot: (spot) => set({ spot }),
	setRatePct: (ratePct) => set({ ratePct }),
	setDivPct: (divPct) => set({ divPct }),
	setDays: (days) => set({ days }),
	setAtmPct: (atmPct) => set({ atmPct }),
	setSlope: (slope) => set({ slope }),
	setConvexity: (convexity) => set({ convexity }),
	setProbePct: (probePct) => set({ probePct }),
	setSmile: (slope, convexity) => set({
		slope,
		convexity
	})
}));
var PRESETS = [
	{
		id: "flat",
		name: "Flat",
		slope: 0,
		convexity: 0
	},
	{
		id: "smirk",
		name: "Equity smirk",
		slope: -.45,
		convexity: .35
	},
	{
		id: "steep",
		name: "Steep fear",
		slope: -.9,
		convexity: .8
	},
	{
		id: "smile",
		name: "FX smile",
		slope: 0,
		convexity: 3.2
	}
];
var NAV = [
	{
		to: "/",
		label: "Smile"
	},
	{
		to: "/price",
		label: "Price"
	},
	{
		to: "/delta",
		label: "Delta"
	},
	{
		to: "/probe",
		label: "Probe"
	}
];
var AXIS = {
	stroke: "var(--color-muted)",
	fontSize: 12
};
var GRID = { stroke: "var(--color-line)" };
function pct(value, digits = 1) {
	return `${(value * 100).toFixed(digits)}%`;
}
function num(value, digits = 2) {
	return value.toFixed(digits);
}
function useDeskModel() {
	const spot = useDeskStore((s) => s.spot);
	const ratePct = useDeskStore((s) => s.ratePct);
	const divPct = useDeskStore((s) => s.divPct);
	const days = useDeskStore((s) => s.days);
	const atmPct = useDeskStore((s) => s.atmPct);
	const slope = useDeskStore((s) => s.slope);
	const convexity = useDeskStore((s) => s.convexity);
	const probePct = useDeskStore((s) => s.probePct);
	return (0, import_react.useMemo)(() => {
		const rate = ratePct / 100;
		const dividend = divPct / 100;
		const time = Math.max(days, 1) / 365;
		const atm = atmPct / 100;
		const forward = forwardPrice(spot, rate, dividend, time);
		const df = discount(rate, time);
		const probeStrike = probePct / 100 * forward;
		const probeK = Math.log(probeStrike / forward);
		const probe = quoteAt(forward, probeStrike, time, rate, dividend, smileVol(probeK, atm, slope, convexity));
		const parityRight = df * (forward - probeStrike);
		const parityLeft = probe.call - probe.put;
		const marks = deltaStrikes(forward, time, atm, slope, convexity, .25);
		const putVol = smileVol(Math.log(marks.putStrike / forward), atm, slope, convexity);
		const callVol = smileVol(Math.log(marks.callStrike / forward), atm, slope, convexity);
		const vol90 = smileVol(Math.log(.9), atm, slope, convexity);
		const points = [];
		for (let i = 0; i <= 60; i++) {
			const moneyness = .7 + .6 * i / 60;
			const strike = moneyness * forward;
			const vol = smileVol(Math.log(moneyness), atm, slope, convexity);
			const quote = quoteAt(forward, strike, time, rate, dividend, vol);
			points.push({
				strike: Number(strike.toFixed(2)),
				iv: Number((vol * 100).toFixed(2)),
				call: Number(quote.call.toFixed(3)),
				put: Number(quote.put.toFixed(3)),
				callDelta: Number(quote.forwardCallDelta.toFixed(4)),
				putDelta: Number(quote.forwardPutDelta.toFixed(4))
			});
		}
		return {
			spot,
			forward,
			df,
			probeStrike,
			probeK,
			probe,
			parityLeft,
			parityRight,
			marks,
			putVol,
			callVol,
			skew90: vol90 - atm,
			riskReversal: putVol - callVol,
			butterfly: .5 * (putVol + callVol) - atm,
			points
		};
	}, [
		spot,
		ratePct,
		divPct,
		days,
		atmPct,
		slope,
		convexity,
		probePct
	]);
}
function PageShell({ kicker, title, formula, children }) {
	const path = useRouterState({ select: (s) => s.location.pathname });
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto flex min-h-screen max-w-lg flex-col px-4 pt-4 pb-8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
				className: "sticky top-0 z-10 -mx-4 mb-4 grid grid-cols-4 gap-1 border-b border-line bg-bg px-4 py-2",
				children: NAV.map((item) => {
					const active = path === item.to;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: item.to,
						className: "flex min-h-11 items-center justify-center rounded-full text-sm " + (active ? "bg-brass text-bg" : "text-muted"),
						children: item.label
					}, item.to);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "mb-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs tracking-[0.16em] text-brass uppercase",
						children: kicker
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "font-serif text-3xl text-fg",
						children: title
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 font-serif text-base text-muted",
						children: formula
					})
				]
			}),
			children
		]
	});
}
function SliderField({ label, hint, value, min, max, step, display, onChange }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
		className: "block",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "flex items-baseline justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-sm text-fg",
					children: label
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-medium tabular-nums text-brass",
					children: display
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				type: "range",
				min,
				max,
				step,
				value,
				"aria-label": label,
				onChange: (event) => onChange(Number(event.target.value))
			}),
			hint ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "-mt-1 block text-xs text-muted",
				children: hint
			}) : null
		]
	});
}
function ChartFrame({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "h-56 w-full",
		children
	});
}
function SmileChart() {
	const model = useDeskModel();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartFrame, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
		width: "100%",
		height: "100%",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(LineChart, {
			data: model.points,
			margin: {
				top: 8,
				right: 4,
				left: 0,
				bottom: 0
			},
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
					stroke: GRID.stroke,
					vertical: false
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
					dataKey: "strike",
					type: "number",
					domain: ["dataMin", "dataMax"],
					tick: AXIS,
					stroke: AXIS.stroke,
					tickFormatter: (v) => v.toFixed(0)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
					tick: AXIS,
					stroke: AXIS.stroke,
					width: 40,
					unit: "%"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartTip, { suffix: "%" }) }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
					x: model.forward,
					stroke: "var(--color-muted)",
					strokeDasharray: "4 4"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
					x: model.probeStrike,
					stroke: "var(--color-brass)"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
					type: "monotone",
					dataKey: "iv",
					name: "IV",
					stroke: "var(--color-brass)",
					strokeWidth: 2,
					dot: false
				})
			]
		})
	}) });
}
function PriceChart() {
	const model = useDeskModel();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartFrame, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
		width: "100%",
		height: "100%",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(LineChart, {
			data: model.points,
			margin: {
				top: 8,
				right: 4,
				left: 0,
				bottom: 0
			},
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
					stroke: GRID.stroke,
					vertical: false
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
					dataKey: "strike",
					type: "number",
					domain: ["dataMin", "dataMax"],
					tick: AXIS,
					stroke: AXIS.stroke,
					tickFormatter: (v) => v.toFixed(0)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
					tick: AXIS,
					stroke: AXIS.stroke,
					width: 40
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartTip, {}) }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
					x: model.probeStrike,
					stroke: "var(--color-brass)"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
					type: "monotone",
					dataKey: "call",
					name: "Call",
					stroke: "var(--color-brass)",
					strokeWidth: 2,
					dot: false
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
					type: "monotone",
					dataKey: "put",
					name: "Put",
					stroke: "var(--color-fg)",
					strokeWidth: 2,
					dot: false
				})
			]
		})
	}) });
}
function DeltaChart() {
	const model = useDeskModel();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartFrame, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResponsiveContainer, {
		width: "100%",
		height: "100%",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(LineChart, {
			data: model.points,
			margin: {
				top: 8,
				right: 4,
				left: 0,
				bottom: 0
			},
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CartesianGrid, {
					stroke: GRID.stroke,
					vertical: false
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(XAxis, {
					dataKey: "strike",
					type: "number",
					domain: ["dataMin", "dataMax"],
					tick: AXIS,
					stroke: AXIS.stroke,
					tickFormatter: (v) => v.toFixed(0)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YAxis, {
					tick: AXIS,
					stroke: AXIS.stroke,
					width: 40,
					domain: [-1, 1]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tooltip, { content: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartTip, { digits: 3 }) }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
					y: .25,
					stroke: "var(--color-line)"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
					y: -.25,
					stroke: "var(--color-line)"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReferenceLine, {
					y: 0,
					stroke: "var(--color-muted)",
					strokeDasharray: "3 3"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
					type: "monotone",
					dataKey: "callDelta",
					name: "Call Δ",
					stroke: "var(--color-brass)",
					strokeWidth: 2,
					dot: false
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Line, {
					type: "monotone",
					dataKey: "putDelta",
					name: "Put Δ",
					stroke: "var(--color-fg)",
					strokeWidth: 2,
					dot: false
				})
			]
		})
	}) });
}
function PresetRow() {
	const slope = useDeskStore((s) => s.slope);
	const convexity = useDeskStore((s) => s.convexity);
	const setSmile = useDeskStore((s) => s.setSmile);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "mt-2 flex flex-wrap gap-2",
		children: PRESETS.map((preset) => {
			const active = Math.abs(slope - preset.slope) < 1e-9 && Math.abs(convexity - preset.convexity) < 1e-9;
			return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: () => setSmile(preset.slope, preset.convexity),
				className: "min-h-11 rounded-full border px-3 text-sm " + (active ? "border-brass bg-brass text-bg" : "border-line bg-raised text-fg"),
				children: preset.name
			}, preset.id);
		})
	});
}
function ChartTip({ active, payload, label, suffix = "", digits = 2 }) {
	if (!active || !payload?.length) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-md border border-line bg-raised px-3 py-2 text-sm",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "mb-1 text-muted",
			children: ["K ", typeof label === "number" ? label.toFixed(1) : label]
		}), payload.map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "tabular-nums text-fg",
			children: [
				row.name,
				" ",
				typeof row.value === "number" ? row.value.toFixed(digits) : row.value,
				suffix
			]
		}, row.name))]
	});
}
//#endregion
export { SliderField as a, pct as c, PriceChart as i, useDeskModel as l, PageShell as n, SmileChart as o, PresetRow as r, num as s, DeltaChart as t, useDeskStore as u };
