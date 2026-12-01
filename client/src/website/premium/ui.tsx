import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  BedDouble,
  CalendarDays,
  Check,
  ParkingCircle,
  Utensils,
  Wifi,
  Waves,
  MapPin,
  type LucideIcon,
} from "lucide-react";
export function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { y: 28, opacity: 0.75 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
const amenityIcons: Record<string, LucideIcon> = {
  "Wi-Fi": Wifi,
  Pool: Waves,
  Restaurant: Utensils,
  Parking: ParkingCircle,
};
export function AmenityIcon({
  name,
  size = 16,
}: {
  name: string;
  size?: number;
}) {
  const Icon = amenityIcons[name] || Check;
  return <Icon size={size} aria-hidden="true" />;
}
export function JourneySteps({ current = 1 }: { current?: number }) {
  return (
    <ol className="journey-steps" aria-label="Booking steps">
      {[
        { label: "Find your stay", icon: MapPin },
        { label: "Choose your room", icon: BedDouble },
        { label: "Review your stay", icon: CalendarDays },
      ].map(({ label, icon: Icon }, index) => (
        <li
          key={label}
          className={
            index === current ? "current" : index < current ? "done" : ""
          }
          aria-current={index === current ? "step" : undefined}
        >
          <span>
            {index < current ? <Check size={16} /> : <Icon size={16} />}
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}
