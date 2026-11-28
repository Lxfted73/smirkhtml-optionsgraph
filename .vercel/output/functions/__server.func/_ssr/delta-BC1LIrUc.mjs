import { S as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as SliderField, c as pct, l as useDeskModel, n as PageShell, s as num, t as DeltaChart, u as useDeskStore } from "./desk-ui-D-1fjcuX.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/delta-BC1LIrUc.js
var import_jsx_runtime = require_jsx_runtime();
function DeltaPage() {
	const model = useDeskModel();
	const days = useDeskStore((s) => s.days);
	const atmPct = useDeskStore((s) => s.atmPct);
	const slope = useDeskStore((s) => s.slope);
	const setDays = useDeskStore((s) => s.setDays);
	const setAtmPct = useDeskStore((s) => s.setAtmPct);
	const setSlope = useDeskStore((s) => s.setSlope);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(PageShell, {
		kicker: "Forward delta",
		title: "Delta",
		formula: "Call Δ = N(d1) · Put Δ = −N(−d1)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeltaChart, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-2 text-sm text-muted",
				children: [
					"25Δ put ",
					num(model.marks.putStrike),
					" · 25Δ call ",
					num(model.marks.callStrike)
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderField, {
						label: "Days",
						hint: "Shorter expiry steepens delta.",
						value: days,
						min: 1,
						max: 365,
						step: 1,
						display: `${days}d`,
						onChange: setDays
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderField, {
						label: "ATM vol",
						value: atmPct,
						min: 5,
						max: 80,
						step: .5,
						display: pct(atmPct / 100),
						onChange: setAtmPct
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderField, {
						label: "Slope α",
						hint: "Skew moves the 25Δ strikes.",
						value: slope,
						min: -1.2,
						max: .6,
						step: .01,
						display: slope.toFixed(2),
						onChange: setSlope
					})
				]
			})
		]
	});
}
//#endregion
export { DeltaPage as component };
