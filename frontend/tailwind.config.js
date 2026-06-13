/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      boxShadow: {
        panel: "0 18px 50px rgba(15, 23, 42, 0.08)"
      },
      colors: {
        ink: "#121826",
        muted: "#667085",
        paper: "#f7f8fb"
      }
    }
  },
  plugins: []
};

