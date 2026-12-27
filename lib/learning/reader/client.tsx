import { hydrateRoot } from "react-dom/client";
import { Reader, type Page } from "./page";

const page: Page = JSON.parse(document.getElementById("learning-data")!.textContent!);
hydrateRoot(document.getElementById("learning")!, <Reader {...page} />);
