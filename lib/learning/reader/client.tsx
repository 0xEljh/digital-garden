import { hydrateRoot } from "react-dom/client";
import { Reader, type Page } from "./page";

const page: Page = JSON.parse(document.getElementById("learning-data")!.textContent!);

if (location.protocol !== "file:") {
  window.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      location.assign("/#search");
    }
  });
}

// Fragments pass the filter between documents without sending it to the server.
// Move it to this history entry so reload keeps it and copying the URL doesn't.
const filter = new URLSearchParams(location.hash.slice(1)).get("filter");
if (filter !== null && location.protocol !== "file:") {
  history.replaceState({ filter }, "", location.pathname + location.search);
}

// Skip to content creates a new history entry. Carry the filter over during
// navigation; hashchange runs later and can lose a race with reload.
const saved = history.state?.filter;
if (saved) {
  window.addEventListener("popstate", () => {
    if (location.hash === "#main") history.replaceState({ filter: saved }, "");
  });
}

hydrateRoot(document.getElementById("learning")!, <Reader {...page} />);
