import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { accountAPI, guestToken, subscribeGuest } from "../accountSession";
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
  function remember(next: string[]) {
    try { localStorage.setItem("bookstayo_saved", JSON.stringify(next)); } catch { /* This visit can still use the list. */ }
    if (guestToken()) accountAPI("/profile", { wishlist: next }, "PUT").catch(() => {});
  }
  function toggle(id: string) {
    setIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      remember(next);
      return next;
    });
  }
  useEffect(() => {
    let gone = false;
    const pull = () => {
      if (!guestToken()) return;
      accountAPI("/profile").then((result) => {
        if (gone) return;
        const remote = Array.isArray(result.profile?.wishlist) ? result.profile.wishlist.filter((id: unknown): id is string => typeof id === "string") : [];
        setIds((current) => {
          const next = [...new Set([...current, ...remote])];
          const same = next.length === current.length && next.every((id, index) => id === current[index]);
          if (!same) {
            try { localStorage.setItem("bookstayo_saved", JSON.stringify(next)); } catch { /* Keep the merged list for this visit. */ }
          }
          if (remote.length !== next.length || remote.some((id: string, index: number) => id !== next[index])) {
            accountAPI("/profile", { wishlist: next }, "PUT").catch(() => {});
          }
          return same ? current : next;
        });
      }).catch(() => {});
    };
    pull();
    const stop = subscribeGuest(pull);
    return () => { gone = true; stop(); };
  }, []);
  return (
    <Context.Provider value={{ ids, toggle }}>{children}</Context.Provider>
  );
}
export const useSavedStays = () => useContext(Context);
