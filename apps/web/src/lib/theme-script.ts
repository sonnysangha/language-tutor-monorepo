export const STORAGE_KEY = "color-scheme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";
export const THEME_COLOR = { light: "#f4f5fb", dark: "#121428" } as const;

// Runs in <head> before first paint so the stored scheme never flashes.
export const themeInitScript = `try{var s=localStorage.getItem("${STORAGE_KEY}");var d=s==="dark"||(s!=="light"&&window.matchMedia("${DARK_QUERY}").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";var t=document.querySelector('meta[name="theme-color"]');if(t)t.content=d?"${THEME_COLOR.dark}":"${THEME_COLOR.light}";if(s==="light"||s==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.content=s}}catch(e){}`;
