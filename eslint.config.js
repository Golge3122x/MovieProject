import js from "@eslint/js";
import globals from "globals";

export default [
    js.configs.recommended,
    {
        files: ["MovieProject/wwwroot/js/**/*.js"],
        languageOptions: {
            globals: {
                ...globals.browser,
                $: "readonly",
                cinemaMotion: "readonly",
                cinemaSound: "readonly"
            }
        },
        rules: {
            "no-nested-ternary": "error",
            "require-await": "error",
            "no-useless-assignment": "error",
            "no-unneeded-ternary": "error",
            "no-duplicate-imports": "error",
            "no-unused-vars": ["error", { caughtErrors: "none" }]
        }
    },
    {
        files: ["MovieProject/wwwroot/js/{motion,sounds}.js"],
        languageOptions: { sourceType: "script", globals: { cinemaMotion: "off", cinemaSound: "off" } }
    },
    {
        files: ["tests/mvc/*.mjs"],
        languageOptions: { globals: { ...globals.node, ...globals.browser, $: "readonly" } }
    }
];
