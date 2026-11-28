import { S as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as SliderField, c as pct, i as PriceChart, l as useDeskModel, n as PageShell, s as num, u as useDeskStore } from "./desk-ui-D-1fjcuX.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/price-CT2ZoTmk.js
var import_jsx_runtime = require_jsx_runtime();
function PricePage() {
	const model = useDeskModel();
	const spot = useDeskStore((s) => s.spot);
	const ratePct = useDeskStore((s) => s.ratePct);
	const divPct = useDeskStore((s) => s.divPct);
	const days = useDeskStore((s) => s.days);
	const atmPct = useDeskStore((s) => s.atmPct);
	const setSpot = useDeskStore((s) => s.setSpot);
	const setRatePct = useDeskStore((s) => s.setRatePct);
	const setDivPct = useDeskStore((s) => s.setDivPct);
	const setDays = useDeskStore((s) => s.setDays);
	const setAtmPct = useDeskStore((s) => s.setAtmPct);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(PageShell, {
		kicker: "Black-76",
		title: "Price",
		formula: "C = e^(−rT) [F N(d1) − K N(d2)]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PriceChart, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-2 text-sm text-muted",
				children: [
					"Forward ",
					num(model.forward),
					" · call at probe ",
					num(model.probe.call, 2),
					" · put ",
					num(model.probe.put, 2)
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderField, {
						label: "Spot",
						value: spot,
						min: 20,
						max: 400,
						step: 1,
						display: num(spot, 0),
						onChange: setSpot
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
						label: "Days",
						value: days,
						min: 1,
						max: 365,
						step: 1,
						display: `${days}d`,
						onChange: setDays
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderField, {
						label: "Rate",
						value: ratePct,
						min: 0,
						max: 10,
						step: .1,
						display: pct(ratePct / 100),
						onChange: setRatePct
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderField, {
						label: "Dividend yield",
						value: divPct,
						min: 0,
						max: 8,
						step: .1,
						display: pct(divPct / 100),
						onChange: setDivPct
					})
				]
			})
		]
	});
}
//#endregion
export { PricePage as component };
