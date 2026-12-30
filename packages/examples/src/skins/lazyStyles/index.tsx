import React from "react";

const ImportUi = React.lazy(() => import("./ui"));
const ImportAntd = React.lazy(() => import("./antd"));
const ImportMui = React.lazy(() => import("./mui"));
const ImportBootstrap = React.lazy(() => import("./bootstrap"));
const ImportFluent = React.lazy(() => import("./fluent"));

export const skinToImport: Record<string, React.LazyExoticComponent<React.ComponentType<any>>> = {
  vanilla: ImportUi,
  mui: ImportMui,
  antd: ImportAntd,
  bootstrap: ImportBootstrap,
  fluent: ImportFluent
};
