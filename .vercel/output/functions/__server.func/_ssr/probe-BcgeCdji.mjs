import { S as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as SliderField, c as pct, l as useDeskModel, n as PageShell, s as num, u as useDeskStore } from "./desk-ui-D-1fjcuX.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/probe-BcgeCdji.js
var import_jsx_runtime = require_jsx_runtime();
function ProbePage() {
	const model = useDeskModel();
	const probePct = useDeskStore((s) => s.probePct);
	const spot = useDeskStore((s) => s.spot);
	const setProbePct = useDeskStore((s) => s.setProbePct);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(PageShell, {
		kicker: "One strike",
		title: "Probe",
		formula: "C − P = e^(−rT) · (F − K)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderField, {
				label: "Strike, percent of forward",
				value: probePct,
				min: 70,
				max: 130,
				step: .5,
				display: `${probePct.toFixed(1)}% F`,
				onChange: setProbePct
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-sm text-muted",
				children: [
					"K ",
					num(model.probeStrike),
					" · ln(K/F) ",
					num(model.probeK, 3),
					" · K/S ",
					num(model.probeStrike / spot, 3)
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
				className: "mt-4 grid grid-cols-2 gap-x-4 gap-y-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "σ(K)",
						v: pct(model.probe.vol)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "d1",
						v: num(model.probe.d1, 3)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "d2",
						v: num(model.probe.d2, 3)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "Call",
						v: num(model.probe.call, 3)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "Put",
						v: num(model.probe.put, 3)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "C − P",
						v: num(model.parityLeft, 3)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "DF·(F−K)",
						v: num(model.parityRight, 3)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "Parity gap",
						v: num(model.parityLeft - model.parityRight, 4)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "Spot call Δ",
						v: num(model.probe.spotCallDelta, 3)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "Spot put Δ",
						v: num(model.probe.spotPutDelta, 3)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "Fwd call Δ",
						v: num(model.probe.forwardCallDelta, 3)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						k: "Fwd put Δ",
						v: num(model.probe.forwardPutDelta, 3)
					})
				]
			})
		]
	});
}
function Cell({ k, v }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "border-b border-line pb-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
			className: "text-xs text-muted",
			children: k
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
			className: "font-serif text-2xl tabular-nums text-fg",
			children: v
		})]
	});
}
//#endregion
export { ProbePage as component };
