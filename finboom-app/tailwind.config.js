/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Liquid Glass surface + ink tokens (parity with web app)
        canvas: { light: "#f5f5f7", dark: "#000000" },
        ink: { DEFAULT: "#1d1d1f", dark: "#f5f5f7" },
        muted: { light: "#6e6e73", dark: "#98989d" },
        positive: "#34c759",
        negative: "#ff3b30",
        accent: "#0a84ff",
      },
      fontFamily: {
        sans: ["Inter_400Regular"],
        medium: ["Inter_500Medium"],
        semibold: ["Inter_600SemiBold"],
        bold: ["Inter_700Bold"],
        serif: ["SourceSerif4_600SemiBold"],
        mono: ["JetBrainsMono_500Medium"],
      },
    },
  },
  plugins: [],
};
