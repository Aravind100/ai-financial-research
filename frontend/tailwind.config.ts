import type { Config } from "tailwindcss";
const config: Config = { content: ["./app/**/*.{js,ts,jsx,tsx}"], theme: { extend: { colors: { ink: "#102A43", mint: "#0E9F6E" } } }, plugins: [] };
export default config;
