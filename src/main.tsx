import "./pages/store.css";
import "@fontsource/instrument-serif/latin-400.css";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
import "./glass.css";
import "./portfolio.css";
import "./direction.css";
import "./pwa-adm.css";
import "./booking.css";
import "./pages/filter-bench.css";
import "./pages/study.css";
import "./service-menu.css";
import "./discovery.css";
import "./pages/lesson.css";
import "./pages/glossary.css";
import "./pages/my-learning.css";
import "./pages/labs.css";

const root = document.getElementById("root")!;
const app = (
  <BrowserRouter useTransitions={false}>
    <App />
  </BrowserRouter>
);
if (root.dataset.path === location.pathname && !location.search)
  hydrateRoot(root, app);
else createRoot(root).render(app);
