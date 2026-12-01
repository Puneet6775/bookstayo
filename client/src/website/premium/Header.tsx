import { usePremium } from "./CRMContext";
import { useState, useEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Menu,
  X,
  Phone,
  UserRound,
  Ticket,
  Heart,
  BedDouble,
  Compass,
  MapPin,
  House,
  Leaf,
  Info,
  Mail,
  ChevronDown,
  Waves,
  Mountain,
} from "lucide-react";
import { Logo } from "./Logo";
import { useSavedStays } from "./SavedStays";
const navigation = [
  { label: "Home", path: "/", icon: House },
  { label: "Destinations", path: "/destinations", icon: MapPin },
  { label: "Explore Stays", path: "/stays", icon: BedDouble },
  { label: "Experiences", path: "/experiences", icon: Compass },
  { label: "About Us", path: "/about", icon: Info },
  { label: "Contact", path: "/contact", icon: Mail },
];
export function Header() {
  const { site,allDestinations }=usePremium();
  const [open, setOpen] = useState(false);
  const [destinationOpen, setDestinationOpen] = useState(false);
  const destinationTrigger = useRef<HTMLButtonElement>(null);
  const destinationPanel = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(previous => previous ? window.scrollY > 24 : window.scrollY > 64);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  useEffect(() => {
    setDestinationOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!destinationOpen) return;
    const outside = (event: PointerEvent) => {
      if (
        !destinationPanel.current?.contains(event.target as Node) &&
        !destinationTrigger.current?.contains(event.target as Node)
      )
        setDestinationOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDestinationOpen(false);
        destinationTrigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [destinationOpen]);
  const reduced = useReducedMotion();
  const { ids } = useSavedStays();
  return (
    <div
      className={`site-header-shell signature-header-shell glass-header-shell${location.pathname === "/" ? " glass-home" : ""}${scrolled ? " is-scrolled" : ""}`}
    >
      <div className="header-intro">
        <div>
          <Link to="/contact">A little help planning?</Link>
          <a href={`tel:${site.phone}`}>
            <Phone size={13} />
            {site.phone}
          </a>
        </div>
      </div>
      <header className="premium-header signature-header">
        <div className="signature-brand">
          <Logo />
          <span>{site.tagline}</span>
        </div>
        <nav aria-label="Main navigation">
          {navigation.map(({ label, path }) =>
            path === "/destinations" ? (
              <div
                className="destination-navigation"
                key={path}
                onBlur={(event) => {
                  if (
                    !event.currentTarget.contains(event.relatedTarget as Node)
                  )
                    setDestinationOpen(false);
                }}
              >
                <button
                  ref={destinationTrigger}
                  className={`nav-item destination-trigger${location.pathname.startsWith("/destinations") ? " active" : ""}`}
                  aria-expanded={destinationOpen}
                  aria-controls="destination-explorer"
                  onClick={() => setDestinationOpen((value) => !value)}
                >
                  Destinations
                  <ChevronDown
                    size={14}
                    className={destinationOpen ? "rotated" : ""}
                  />
                </button>
                <AnimatePresence>
                  {destinationOpen && (
                    <motion.div
                      ref={destinationPanel}
                      id="destination-explorer"
                      className="destination-explorer"
                      role="region"
                      aria-label="Destination suggestions"
                      initial={reduced ? false : { opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="destination-explorer-heading">
                        <div>
                          <p>WHERE WILL YOU GO NEXT?</p>
                          <h2>A change of scenery. A world of possibility.</h2>
                        </div>
                        <Link
                          to="/destinations"
                          onClick={() => setDestinationOpen(false)}
                        >
                          <Compass size={17} />
                          Explore all destinations
                        </Link>
                      </div>
                      <div className="destination-explorer-grid">
                        {[
                          {
                            title: "Into the hills",
                            icon: Mountain,
                            places: [
                              ...allDestinations.filter((d:string)=>!["Goa","Udaipur","Alleppey","Kochi","Jim Corbett","Munnar","Vagamon","Binsar"].includes(d)),
                            ],
                          },
                          {
                            title: "By the water",
                            icon: Waves,
                            places: ["Goa", "Udaipur", "Alleppey", "Kochi"],
                          },
                          {
                            title: "Closer to nature",
                            icon: Leaf,
                            places: [
                              "Jim Corbett",
                              "Munnar",
                              "Vagamon",
                              "Binsar",
                            ],
                          },
                        ].map(({ title, icon: Icon, places }) => (
                          <div className="destination-menu-group" key={title}>
                            <h3>
                              <Icon size={18} />
                              {title}
                            </h3>
                            {places.map((place) => (
                              <Link
                                key={place}
                                to={
                                  "/destinations/" + encodeURIComponent(place)
                                }
                                onClick={() => setDestinationOpen(false)}
                              >
                                {place}
                              </Link>
                            ))}
                          </div>
                        ))}
                        <Link
                          to="/stays"
                          className="destination-menu-feature"
                          onClick={() => setDestinationOpen(false)}
                        >
                          <img
                            src="/media/stay-villa.jpg"
                            alt="Illustrative villa inspiration"
                          />
                          <div>
                            <span>A LITTLE ROOM TO DAYDREAM</span>
                            <strong>Find your kind of stay.</strong>
                          </div>
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <NavLink
                className="nav-item"
                key={path}
                to={path}
                end={path === "/"}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        className="nav-active"
                        layoutId="navigation-pill"
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 380, damping: 32 }
                        }
                      />
                    )}
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ),
          )}
        </nav>
        <div className="header-actions">
          <Link
            className="header-icon saved-link"
            to="/saved"
            aria-label={`Saved stays, ${ids.length} saved`}
          >
            <Heart size={19} />
            {ids.length > 0 && <span>{ids.length}</span>}
          </Link>
          <Link className="header-icon" to="/bookings" aria-label="My Bookings">
            <Ticket size={19} />
          </Link>
          <Link className="account-entry" to="/account">
            <UserRound size={18} />
            <span>Sign in</span>
          </Link>
        </div>
        <Link className="button compact header-book" to="/stays">
          <span>Book a stay</span>
          <span className="booking-compass">
            <Compass size={18} />
          </span>
        </Link>
        <Dialog.Root
          open={open}
          onOpenChange={(value) => {
            setOpen(value);
            setDestinationOpen(false);
          }}
        >
          <Dialog.Trigger className="menu-button" aria-label="Open navigation">
            <Menu size={22} />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="overlay navigation-overlay" />
            <Dialog.Content className="drawer premium-drawer">
              <Logo />
              <Dialog.Title>Your next chapter awaits.</Dialog.Title>
              <Dialog.Description>
                A beautiful stay is just the beginning.
              </Dialog.Description>
              <Dialog.Close className="close" aria-label="Close navigation">
                <X />
              </Dialog.Close>
              <div className="drawer-navigation">
                {navigation.map(({ label, path, icon: Icon }, index) => (
                  <motion.div
                    key={path}
                    initial={reduced ? false : { x: 12, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: index * 0.035, duration: 0.2 }}
                  >
                    <NavLink
                      to={path}
                      end={path === "/"}
                      onClick={() => setOpen(false)}
                    >
                      <Icon size={19} />
                      {label}
                    </NavLink>
                  </motion.div>
                ))}
              </div>
              <div className="drawer-account">
                {[
                  { label: "Saved stays", path: "/saved", icon: Heart },
                  { label: "My Bookings", path: "/bookings", icon: Ticket },
                  {
                    label: "Login / Register",
                    path: "/account",
                    icon: UserRound,
                  },
                ].map(({ label, path, icon: Icon }) => (
                  <Link key={path} to={path} onClick={() => setOpen(false)}>
                    <Icon size={18} />
                    {label}
                  </Link>
                ))}
              </div>
              <a className="drawer-support" href={`tel:${site.phone}`}>
                <Phone size={18} />
                <span>
                  Let’s plan your escape<small>{site.phone}</small>
                </span>
              </a>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </header>
    </div>
  );
}
