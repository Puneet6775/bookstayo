import {usePremium} from "./CRMContext";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const columns = [
  [
    { image: "suite", name: "Room to unwind" },
    { image: "pool", name: "Days by the pool" },
    { image: "villa", name: "Space of your own" },
  ],
  [
    { image: "lobby", name: "Somewhere extraordinary" },
    { image: "room", name: "Wake up somewhere new" },
    { image: "resort", name: "Check in. Switch off." },
  ],
  [
    { image: "pool", name: "A slower kind of afternoon" },
    { image: "villa", name: "Your next little escape" },
    { image: "suite", name: "Stay a little longer" },
  ],
];

export function HotelReels() {
  const {site}=usePremium();
  const configured=site.heroReels;
  const displayColumns=configured?Array.from({length:3},(_,column)=>configured.slice(column*3,column*3+3).concat(configured.slice(9).filter((_:any,i:number)=>i%3===column))):columns;
  const container = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [visible, setVisible] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(preference.matches);
    const syncTab = () => setTabVisible(!document.hidden);
    sync();
    syncTab();
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", syncTab);
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    if (container.current) observer.observe(container.current);
    return () => {
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", syncTab);
      observer.disconnect();
    };
  }, []);
  const stopped = paused || reduced || !visible || !tabVisible;
  return (
    <>
      <div
        ref={container}
        className={`hotel-reels${stopped ? " is-paused" : ""}`}
        aria-hidden="true"
      >
        <div className="reels-perspective">
          {displayColumns.map((items, column) => (
            <div className="reel-column" key={column}>
              <div className="reel-track">
                {[0, 1].map((copy) => (
                  <div className="reel-set" key={copy}>
                    {items.map((item, index) => (
                      <div className="reel-card" key={index}>
                        <img
                          src={item.image.startsWith("/")||item.image.startsWith("https:")||item.image.startsWith("data:")?item.image:`/media/stay-${item.image}.jpg`}
                          alt=""
                          decoding="async"
                        />
                        <span>{item.name}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {!reduced && (
        <button
          className="reels-toggle"
          aria-label={
            paused ? "Play hotel photo reels" : "Pause hotel photo reels"
          }
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
          {paused ? "Play gallery" : "Pause gallery"}
        </button>
      )}
    </>
  );
}
