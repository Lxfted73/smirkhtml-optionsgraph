import { createRouter } from "@tanstack/react-router";
import { AppErrorComponent } from "@/lib/error-component";
import { previewPathRewrite } from "@/lib/preview-path-prefix";
import { routeTree } from "./routeTree.gen";

// "/" on the normal build; "/smirkhtml-optionsgraph" on the GitHub Pages build.
const BASEPATH = import.meta.env.BASE_URL.replace(/\/+$/, "");

export function getRouter() {
  return createRouter({
    routeTree,
    ...(BASEPATH ? { basepath: BASEPATH } : {}),
    rewrite: previewPathRewrite(),
    defaultErrorComponent: AppErrorComponent,
  });
}
