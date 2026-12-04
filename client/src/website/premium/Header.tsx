import { usePremium } from "./CRMContext";
import { useState, useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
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
import { Photo } from "./Photo";
import { useSavedStays } from "./SavedStays";
import { accountAPI, guestSession, openAccount, subscribeGuest } from "../accountSession";
import { destinationImage } from "../../../../shared/destinationImages.mjs";
import { normalizePlace } from "../../../../shared/catalogue.mjs";
const navigation = [
  { label: "Home", path: "/", icon: House },
  { label: "Destinations", path: "/destinations", icon: MapPin },
  { label: "Explore Stays", path: "/stays", icon: BedDouble },
  { label: "Experiences", path: "/experiences", icon: Compass },
  { label: "About Us", path: "/about", icon: Info },
  { label: "Contact Us", path: "/contact", icon: Mail },
];
export function Header() {
  const { site,allDestinations,destinations }=usePremium();
  const session = useSyncExternalStore(subscribeGuest, guestSession, () => null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const accountMenu = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [destinationOpen, setDestinationOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const contactNavigation = useRef<HTMLDivElement>(null);
  const contactTrigger = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState("");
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
    setContactOpen(false);
    setAccountOpen(false);
    setPreview("");
  }, [location.pathname, location.hash]);
  useEffect(() => {
    if (!accountOpen) return;
    let gone = false;
    accountAPI('/profile').then(result => { if (!gone) setAccountEmail(result.profile?.email || result.profile?.phone || ''); }).catch(() => {});
    const outside = (event: PointerEvent) => {
      if (accountMenu.current && !accountMenu.current.contains(event.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => { gone = true; document.removeEventListener('pointerdown', outside); };
  }, [accountOpen]);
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
  useEffect(() => {
    if (!contactOpen) return;
    const outside = (event: PointerEvent) => {
      if (!contactNavigation.current?.contains(event.target as Node)) setContactOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setContactOpen(false); contactTrigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [contactOpen]);
  const reduced = useReducedMotion();
  const { ids } = useSavedStays();
  const waterPlaces = ["Goa", "Udaipur", "Alleppey", "Kochi"];
  const naturePlaces = ["Jim Corbett", "Munnar", "Vagamon", "Binsar"];
  const grouped = new Set([...waterPlaces, ...naturePlaces].map(name => normalizePlace(name)));
  const hillPlaces = allDestinations.filter((name: string) => !grouped.has(normalizePlace(name)));
  const nainitalAt = hillPlaces.findIndex((name: string) => normalizePlace(name) === "nainital");
  const destinationRows = nainitalAt >= 0 ? nainitalAt + 1 : 5;
  const destinationGroups = [
    { title: "Into the hills", icon: Mountain, places: hillPlaces },
    { title: "By the water", icon: Waves, places: waterPlaces },
    { title: "Closer to nature", icon: Leaf, places: naturePlaces },
  ];
  const previewMatch = destinations.find((item: { name: string; image?: string }) => normalizePlace(item.name) === normalizePlace(preview));
  const previewPhoto = preview ? (previewMatch?.image || destinationImage(preview)) : "/media/stay-villa.jpg";
  return (
    <div
      className={`site-header-shell signature-header-shell glass-header-shell${location.pathname === "/" ? " glass-home" : ""}${scrolled ? " is-scrolled" : ""}`}
    >
      <div className="header-intro font-extrabold backdrop-blur">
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
                  onClick={() => { setDestinationOpen((value) => !value); setContactOpen(false); }}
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
                      <div className="destination-explorer-grid" style={{ "--destination-rows": destinationRows } as CSSProperties}>
                        {destinationGroups.map(({ title, icon: Icon, places }) => (
                          <div className="destination-menu-group" key={title}>
                            <h3>
                              <Icon size={18} />
                              {title}
                            </h3>
                            <div className="destination-menu-columns">
                              {places.map((place: string) => (
                                <Link
                                  key={place}
                                  to={"/destinations/" + encodeURIComponent(place)}
                                  onMouseEnter={() => setPreview(place)}
                                  onFocus={() => setPreview(place)}
                                  onClick={() => setDestinationOpen(false)}
                                >
                                  {place}
                                </Link>
                              ))}
                            </div>
                          </div>
                        ))}
                        <Link
                          to={preview ? "/destinations/" + encodeURIComponent(preview) : "/stays"}
                          className="destination-menu-feature"
                          onClick={() => setDestinationOpen(false)}
                        >
                          <Photo
                            src={previewPhoto}
                            fallbackSrc="/media/destination-mountain.jpg"
                            alt={preview ? `${preview} travel inspiration` : "Illustrative villa inspiration"}
                          />
                          <div>
                            <span>{preview ? preview : "A LITTLE ROOM TO DAYDREAM"}</span>
                            <strong>{preview ? `Explore ${preview}` : "Find your kind of stay."}</strong>
                          </div>
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : path === "/contact" ? (
              <div key={path} ref={contactNavigation} className="contact-navigation" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setContactOpen(false); }}>
                <button ref={contactTrigger} type="button" className={`nav-item destination-trigger${location.pathname.startsWith('/contact') ? ' active' : ''}`} aria-expanded={contactOpen} aria-controls="contact-options" onClick={() => { setContactOpen(value => !value); setDestinationOpen(false); }}>
                  Contact Us <ChevronDown size={14} className={contactOpen ? 'rotated' : ''}/>
                </button>
                {contactOpen && <div id="contact-options" className="contact-menu">
                  <Link to="/contact/inquiry" onClick={() => setContactOpen(false)}>Inquiry Now</Link>
                  <Link to="/contact/partner-registration" onClick={() => setContactOpen(false)}>Partner Registration</Link>
                </div>}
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
          {session ? (
            <Link className="header-icon" to="/account#trips" aria-label="My Trips">
              <Ticket size={19} />
            </Link>
          ) : (
            <button className="header-icon" type="button" aria-label="My Bookings" onClick={() => openAccount("signin")}>
              <Ticket size={19} />
            </button>
          )}
          <div className="account-menu-anchor" ref={accountMenu}>
            <button className="account-entry" type="button" aria-expanded={accountOpen} onClick={() => session ? setAccountOpen(value => !value) : openAccount("signin")}>
              <UserRound size={18} />
              <span>{session ? session.name.split(" ")[0] : "Sign in"}</span>
            </button>
            {session && accountOpen && (
              <div className="account-menu" role="menu">
                <p>You are viewing your personal profile</p>
                <strong>{accountEmail || session.name}</strong>
                <Link to="/account#profile" role="menuitem"><UserRound size={22} /><span><b>My Profile</b><small>Manage your profile, traveller details, login details and password</small></span></Link>
                <Link to="/account#wishlist" role="menuitem"><Heart size={22} /><span><b>Wishlist</b><small>Save your favorite hotels and homestays. Share with loved ones and plan your trip together.</small></span></Link>
                <Link to="/account#trips" role="menuitem"><Ticket size={22} /><span><b>My Trips</b><small>See booking details, Print e-ticket, Cancel Booking, Modify Booking, Check Refund Status & more.</small></span></Link>
              </div>
            )}
          </div>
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
                    {path === "/contact" && <div className="drawer-contact-options">
                      <NavLink to="/contact/inquiry" onClick={() => setOpen(false)}>Inquiry Now</NavLink>
                      <NavLink to="/contact/partner-registration" onClick={() => setOpen(false)}>Partner Registration</NavLink>
                    </div>}
                  </motion.div>
                ))}
              </div>
              <div className="drawer-account">
                <Link to="/saved" onClick={() => setOpen(false)}>
                  <Heart size={18} />
                  Saved stays
                </Link>
                {session ? (
                  <Link to="/account#trips" onClick={() => setOpen(false)}>
                    <Ticket size={18} />
                    My Trips
                  </Link>
                ) : (
                  <button type="button" onClick={() => { setOpen(false); openAccount("signin"); }}>
                    <Ticket size={18} />
                    My Bookings
                  </button>
                )}
                {session ? (
                  <Link to="/account#profile" onClick={() => setOpen(false)}>
                    <UserRound size={18} />
                    My Profile
                  </Link>
                ) : (
                  <>
                    <button type="button" onClick={() => { setOpen(false); openAccount("signin"); }}>
                      <UserRound size={18} />
                      Sign in
                    </button>
                    <button type="button" onClick={() => { setOpen(false); openAccount("register"); }}>
                      <UserRound size={18} />
                      Create an account
                    </button>
                  </>
                )}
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
