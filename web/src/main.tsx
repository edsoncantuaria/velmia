import { render } from "solid-js/web";
import "@fontsource-variable/outfit";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import "@fontsource/dm-mono/400.css";
import "@fontsource/dm-mono/500.css";
import App from "./App";
import { TooltipHost } from "./tooltip";
import { enableMotion } from "./landing-motion";
import "./base.css";
import "./shell.css";
import "./views.css";
import "./agenda.css";
import "./landing.css";
import "./feedback.css";

enableMotion();
render(
  () => (
    <>
      <App />
      <TooltipHost />
    </>
  ),
  document.getElementById("root")!,
);
