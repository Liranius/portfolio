import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./style.css";

const container = document.getElementById("root");
if (!container) throw new Error("找不到首页根元素。");

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
