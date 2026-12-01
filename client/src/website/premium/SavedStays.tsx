import { createContext, useContext, useState, type ReactNode } from "react";
const Context = createContext<{ ids: string[]; toggle: (id: string) => void }>({
  ids: [],
  toggle: () => {},
});
export function SavedStaysProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(() => {
    try {
      const value = JSON.parse(localStorage.getItem("bookstayo_saved") || "[]");
      return Array.isArray(value)
        ? value.filter((id): id is string => typeof id === "string")
        : [];
    } catch {
      return [];
    }
  });
  function toggle(id: string) {
    setIds((current) => {
      const next = current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
      try {
        localStorage.setItem("bookstayo_saved", JSON.stringify(next));
      } catch {
        /* Saving remains available for this visit if storage is unavailable. */
      }
      return next;
    });
  }
  return (
    <Context.Provider value={{ ids, toggle }}>{children}</Context.Provider>
  );
}
export const useSavedStays = () => useContext(Context);
