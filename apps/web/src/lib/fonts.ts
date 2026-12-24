import { Alexandria, Baloo_Bhaijaan_2, El_Messiri, Fredoka, Heebo, Lalezar, Rubik, Secular_One, Varela_Round } from "next/font/google";

/*
 * The theme presets choose one of four font sets (packages/shared/src/themes.ts FONT_SETS). Each
 * set pairs an Arabic+Latin face with a Hebrew+Latin face; the browser takes each letter from the
 * first face that has it. Self-hosted at build time; a browser downloads only the faces a page uses.
 */
const baloo = Baloo_Bhaijaan_2({ display: "swap", subsets: ["arabic", "latin"], variable: "--font-baloo", preload: false });
const fredoka = Fredoka({ display: "swap", subsets: ["hebrew", "latin"], variable: "--font-fredoka", preload: false });
const rubik = Rubik({ display: "swap", subsets: ["arabic", "hebrew", "latin"], variable: "--font-rubik", preload: false });
const lalezar = Lalezar({ display: "swap", weight: "400", subsets: ["arabic", "latin"], variable: "--font-lalezar", preload: false });
const secular = Secular_One({ display: "swap", weight: "400", subsets: ["hebrew", "latin"], variable: "--font-secular", preload: false });
const alexandria = Alexandria({ display: "swap", subsets: ["arabic", "latin"], variable: "--font-alexandria", preload: false });
const heebo = Heebo({ display: "swap", subsets: ["hebrew", "latin"], variable: "--font-heebo", preload: false });
const messiri = El_Messiri({ display: "swap", subsets: ["arabic", "latin"], variable: "--font-messiri", preload: false });
const varela = Varela_Round({ display: "swap", weight: "400", subsets: ["hebrew", "latin"], variable: "--font-varela", preload: false });

export const fontVariables = [baloo, fredoka, rubik, lalezar, secular, alexandria, heebo, messiri, varela].map((f) => f.variable).join(" ");
