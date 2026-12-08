import { Cormorant_Garamond, Inter, IBM_Plex_Sans_Arabic } from "next/font/google";

const display = Cormorant_Garamond({ weight: "500", subsets: ["latin"], display: "swap", variable: "--font-cormorant" });
const ui = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });
// The --font-ui and --font-display stacks name this variable, so they are invalid without it.
const arabic = IBM_Plex_Sans_Arabic({ weight: ["400", "500", "600"], subsets: ["arabic"], display: "swap", variable: "--font-plex-arabic" });

// Used by both root layouts (visitor and admin).
export const fontVariables = `${display.variable} ${ui.variable} ${arabic.variable}`;
