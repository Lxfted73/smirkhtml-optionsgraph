import { S as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as SliderField, c as pct, l as useDeskModel, n as PageShell, o as SmileChart, r as PresetRow, u as useDeskStore } from "./desk-ui-D-1fjcuX.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-BoAFB61o.js
var import_jsx_runtime = require_jsx_runtime();
function SmilePage() {
	const model = useDeskModel();
	const atmPct = useDeskStore((s) => s.atmPct);
	const slope = useDeskStore((s) => s.slope);
	const convexity = useDeskStore((s) => s.convexity);
	const setAtmPct = useDeskStore((s) => s.setAtmPct);
	const setSlope = useDeskStore((s) => s.setSlope);
	const setConvexity = useDeskStore((s) => s.setConvexity);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(PageShell, {
		kicker: "Smile Lab",
		title: "Implied vol",
		formula: "σ(k) = σATM + α·k + β·k²",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SmileChart, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-2 text-sm text-muted",
				children: [
					"90% skew ",
					pct(model.skew90),
					" · 25Δ risk reversal ",
					pct(model.riskReversal)
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PresetRow, {}),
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
						hint: "Negative lifts the put wing.",
						value: slope,
						min: -1.2,
						max: .6,
						step: .01,
						display: slope.toFixed(2),
						onChange: setSlope
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderField, {
						label: "Convexity β",
						hint: "Positive lifts both wings.",
						value: convexity,
						min: 0,
						max: 8,
						step: .05,
						display: convexity.toFixed(2),
						onChange: setConvexity
					})
				]
			})
		]
	});
}
//#endregion
export { SmilePage as component };
