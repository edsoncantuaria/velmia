import { render } from "solid-js/web";
import "@fontsource-variable/outfit";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import App from "./App";
import { enableMotion } from "./landing-motion";
import "./base.css";
import "./shell.css";
import "./views.css";
import "./agenda.css";
import "./landing.css";

enableMotion();
render(() => <App />, document.getElementById("root")!);
