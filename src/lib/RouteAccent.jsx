import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { moduleFromPath } from "./theme";

/** Marca no documento o módulo aberto (data-module). O acento é o mesmo em toda a app. */
export default function RouteAccent() {
  var loc = useLocation();
  useEffect(function() {
    document.documentElement.dataset.module = moduleFromPath(loc.pathname);
    return function() { delete document.documentElement.dataset.module; };
  }, [loc.pathname]);
  return null;
}
