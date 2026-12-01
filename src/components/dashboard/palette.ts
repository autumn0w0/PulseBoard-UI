import { createContext, useContext } from "react";

/** The dashboard's colour theme (first colour = main bar/line colour). Undefined → default palette. */
export const ThemeColorsContext = createContext<string[] | undefined>(undefined);
export const useThemeColors = () => useContext(ThemeColorsContext);
