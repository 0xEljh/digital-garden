import { Global } from "@emotion/react";
import { IBM_Plex_Serif } from "next/font/google";

const ibmPlexSerif = IBM_Plex_Serif({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const Fonts = () => (
  <Global
    styles={`
      :root {
        --font-body: ${ibmPlexSerif.style.fontFamily};
      }

      @font-face {
        font-family: 'Aeion Mono';
        font-style: normal;
        font-display: swap;
        src: url('/fonts/AeionMono-VariableVF.woff2') format('woff2');
        font-weight: 1 100;
      }

      @font-face {
        font-family: 'Tickerbit';
        font-style: normal;
        font-display: swap;
        font-weight: 400;
        src: url('/fonts/Tickerbit-regular.woff2') format('woff2');
      }

      @font-face {
        font-family: 'Topoline';
        font-style: normal;
        font-display: swap;
        src: url('/fonts/Topoline-VariableVF.woff2') format('woff2');
        font-weight: 1 100;
      }
    `}
  />
);

export default Fonts;
