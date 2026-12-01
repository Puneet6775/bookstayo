import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";
import { Feather, Leaf, Sparkles } from "lucide-react";

/** Progressive enhancement: content stays visible even before observers run. */
export function MotionExperience({
  children,
  routeKey,
}: {
  children: ReactNode;
  routeKey: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const {scrollYProgress}=useScroll();
  const progress=useSpring(scrollYProgress,{stiffness:120,damping:28});
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const sync = () => setVisible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  const stopped = !!reduced || !visible;
  useEffect(() => {
    const container = root.current;
    if (!container || stopped) return;
    const seen = new WeakSet<Element>();
    const animations = new Set<Animation>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          const siblings = Array.from(
            entry.target.parentElement?.children || [],
          );
          const order = Math.max(0, siblings.indexOf(entry.target)) % 4;
          const animation = entry.target.animate(
            [
              { opacity: 0.5, transform: "translateY(32px) scale(.985)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
            {
              duration: 650,
              delay: order * 75,
              easing: "cubic-bezier(.22,1,.36,1)",
            },
          );
          animations.add(animation);
          animation.onfinish = () => animations.delete(animation);
        });
      },
      { threshold: 0.1 },
    );
    const scan = () =>
      container
        .querySelectorAll(
          ".published-hotel,.collection-gallery-tile,.destination-wrap,.property-card,.experience,.benefit-card,.about-values>div,.contact-method,.question-list details,.destination-links a,.checkout-property,.breakdown,.room-option,.amenity-tags>span,.property-tabs,.related-stays .section-head",
        )
        .forEach((element) => {
          if (!seen.has(element)) {
            seen.add(element);
            observer.observe(element);
          }
        });
    scan();
    const changes = new MutationObserver(scan);
    changes.observe(container, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      changes.disconnect();
      animations.forEach((animation) => animation.cancel());
    };
  }, [routeKey, stopped]);
  return (
    <div
      ref={root}
      className={`motion-experience${stopped ? " effects-paused" : ""}`}
    >
      {!stopped&&<motion.div className="reading-progress" style={{scaleX:progress}} aria-hidden="true"/>}
      <div className="travel-atmosphere" aria-hidden="true">
        <Leaf className="drifting-leaf leaf-one" />
        <Feather className="drifting-leaf leaf-two" />
        <Leaf className="drifting-leaf leaf-three" />
        <Sparkles className="drifting-leaf leaf-four" />
      </div>
      <motion.div key={routeKey} initial={stopped?false:{opacity:.7,y:16}} animate={{opacity:1,y:0}} transition={{duration:stopped?0:.45,ease:[.22,1,.36,1]}}>{children}</motion.div>
    </div>
  );
}
