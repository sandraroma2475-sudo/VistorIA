"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "vistoria.theme";

export function useTheme() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // Read state set by the anti-flash inline script
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggle = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.classList.add("dark");
      localStorage.setItem(STORAGE_KEY, "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem(STORAGE_KEY, "light");
    }
  };

  return { isDark, toggle };
}
