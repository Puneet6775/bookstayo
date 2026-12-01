import { HotelResults } from "./HotelResults";
import {destinationImage} from '../../../../shared/destinationImages.mjs';
import { PropertyInformation, RoomMore } from "./PropertyInformation";
import { Instagram, Facebook } from "./SocialIcons";
import { PremiumProvider, usePremium } from "./CRMContext";
import { PremiumCheckout, FindBooking, EnquiryForm, Trips, TripDetail, ContentPage } from "./Commerce";
import {
  OurHotels,
  HotelFacilities,
  GuestStories,
  OurGallery,
} from "./HospitalitySections";
import { MotionExperience } from "./MotionExperience";
import { Header } from "./Header";
import { Logo } from "./Logo";
import { SavedStaysProvider, useSavedStays } from "./SavedStays";
import { Reveal, AmenityIcon, JourneySteps } from "./ui";
import { HotelReels } from "./HotelReels";
import { PropertyGallery } from "./PropertyGallery";
import { matchesPlace, normalizePlace, normalizeAmenity } from "../../../../shared/catalogue.mjs";
import "./catalogue.css";
import { BookingPanel } from "./BookingPanel";
import {CompanyDetails} from "./CompanyDetails";
import { Photo } from "./Photo";
import { SearchForm } from "./SearchForm";
import React, { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useSearchParams,
  useParams,
  useLocation,
  Navigate,
} from "react-router-dom";
import { motion, useReducedMotion, useScroll, useTransform, useSpring } from "motion/react";
import {
  X,
  MapPin,
  Search,
  Leaf,
  Heart,
  ShieldCheck,
  Phone,
  Mail,
  SlidersHorizontal,
  Compass,
  BedDouble,
  ChevronDown,
  CircleHelp,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  Clock3,
  Ticket,
  UserRound,
  LayoutGrid,
  List,
  RotateCcw,
  Bookmark,
} from "lucide-react";
import {
  images,
  money,
  type Property,
} from "./data";
import "./style.css";
import "./frontend.css";
import "./animations.css";
import "./integration.css";
import "./mobile.css";
import {MobileNavigation,MobileBookingShortcut} from "./MobileNavigation";
const InfoIcon = () => <CircleHelp size={17} aria-hidden="true" />;
function App() {
  const location = useLocation();
  const {site}=usePremium();
  useEffect(() => {
    document.title=`${site.brand} — ${site.tagline}`;
  }, [site.brand,site.tagline]);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <MotionExperience routeKey={location.pathname}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/stays" element={<Results />} />
            <Route path="/destinations" element={<Destinations />} />
            <Route path="/destinations/:destination" element={<Results />} />
            <Route path="/stays/:id" element={<Detail />} />
            <Route path="/hotels" element={<CatalogueRedirect />} />
            <Route path="/hotels/:id" element={<CatalogueRedirect />} />
            <Route path="/checkout/:id" element={<PremiumCheckout />} />
            <Route path="/booking" element={<FindBooking />} />
            <Route path="/page/:slug" element={<ContentPage />} />
            <Route path="/trips" element={<Trips />} />
            <Route path="/trips/:slug" element={<TripDetail />} />
            <Route path="/experiences" element={<Experiences />} />
            <Route path="/about" element={<Info kind="about" />} />
            <Route path="/contact" element={<Info kind="contact" />} />
            <Route path="/account" element={<Info kind="account" />} />
            <Route path="/bookings" element={<FindBooking />} />
            <Route path="/saved" element={<Saved />} />
            <Route path="*" element={<Info kind="missing" />} />
          </Routes>
        </MotionExperience>
      </main>
      <Footer />
      <ContactFloat />
      <MobileNavigation />
    </>
  );
}
function ContactFloat() {
  const { site } = usePremium();
  const digits = String(site.phone || "").replace(/\D/g, "");
  if (!digits) return null;
  return (
    <div className="contact-float">
      <a className="contact-float-call" href={`tel:+${digits}`} aria-label={`Call ${site.phone}`}>
        <Phone size={22} />
      </a>
      <a className="contact-float-whatsapp" href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${site.phone}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.3-1.65a11.86 11.86 0 0 0 5.76 1.47h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.44Zm-8.45 17.67h-.01a9.86 9.86 0 0 1-5.02-1.38l-.36-.21-3.74.98 1-3.64-.24-.37a9.84 9.84 0 0 1-1.51-5.26c0-5.45 4.43-9.88 9.88-9.88 2.64 0 5.12 1.03 6.98 2.9a9.82 9.82 0 0 1 2.89 6.98c0 5.45-4.43 9.88-9.87 9.88Zm5.41-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.04-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.5 0 1.47 1.07 2.89 1.22 3.09.15.2 2.11 3.22 5.11 4.52.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.58-.08 1.76-.72 2.01-1.42.25-.69.25-1.28.17-1.41-.07-.12-.27-.2-.57-.35Z" />
        </svg>
      </a>
    </div>
  );
}
const nav = [
  ["Home", "/"],
  ["Destinations", "/destinations"],
  ["Explore Stays", "/stays"],
  ["Experiences", "/experiences"],
  ["About Us", "/about"],
  ["Contact", "/contact"],
];
function CatalogueRedirect(){const {id}=useParams(),location=useLocation();return <Navigate replace to={`${id?`/stays/${encodeURIComponent(id)}`:'/stays'}${location.search}`}/>;}
function SectionHead({
  eyebrow,
  title,
  text,
  link,
  label,
}: {
  eyebrow: string;
  title: string;
  text?: string;
  link?: string;
  label?: string;
}) {
  return (
    <Reveal className="section-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {text && <p className="muted">{text}</p>}
      </div>
      {link && (
        <Link className="text-link" to={link}>
          {label || "Explore more"} <Compass size={17} />
        </Link>
      )}
    </Reveal>
  );
}
function Home() {
  const { site }=usePremium();
  const reduced=useReducedMotion();
  const {scrollY}=useScroll();
  const softenedScroll=useSpring(scrollY,{stiffness:90,damping:30});
  const heroY=useTransform(softenedScroll,[0,700],[0,70]);
  return (
    <>
      <section
        className="hero"
        style={{
          backgroundImage: `url(${site.heroImage})`,
        }}
      >
        <HotelReels />
        <motion.div
          style={reduced?{}:{y:heroY}}
          initial={reduced?false:{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7 }}
          className="hero-copy"
        >
          <p className="eyebrow light">
            {site.heroEyebrow}
          </p>
          <h1>
            {site.heroTitle}
            <br />
            {site.heroTitleLine2} <em>{site.heroTitleAccent}</em>
          </h1>
          <p style={{whiteSpace:"pre-line"}}>{site.heroDescription}</p>
          <a href="#destinations" className="hero-link">
            A world of discovery awaits <Compass size={19} />
          </a>
        </motion.div>
        <div className="hero-caption">
          <span>YOUR NEXT CHAPTER STARTS HERE</span>
        </div>
      </section>
      <div className="search-wrap">
        <SearchForm />
        <p className="search-note">
          <Leaf size={14} /> A quieter corner of the world is waiting.{" "}
          <span>Handpicked stays · Direct reservations</span>
        </p>
      </div>
      <section className="intro-strip">
        <span>NOT JUST A PLACE TO STAY.</span>
        <p>
          A place to <em>feel somewhere.</em>
        </p>
        <span>Handpicked inspiration for your next escape.</span>
      </section>
      <section className="section" id="destinations">
        <SectionHead
          eyebrow="FIND YOUR SOMEWHERE"
          title={site.destinationsTitle}
          text={site.destinationsDescription}
          link="/destinations"
          label="All destinations"
        />
        <DestinationGrid />
      </section>
      <OurHotels />
      <HotelFacilities />
      <section className="editorial">
        <Photo
          src={site.editorialImage}
          alt="Sunlight finding its way through a green forest"
          loading="lazy"
        />
        <div>
          <p className="eyebrow">{site.editorialEyebrow}</p>
          <h2>
            <span style={{whiteSpace:"pre-line"}}>{site.editorialTitle}</span> <em>{site.editorialAccent}</em>
          </h2>
          <p>
            {site.editorialBody}
          </p>
          <p>Make room for the moments that matter.</p>
          <Link className="button" to="/experiences">
            Find your inspiration
          </Link>
          <small>Illustrative destination photography</small>
        </div>
      </section>
      <GuestStories />
      <OurGallery />
      <section className="section">
        <SectionHead
          eyebrow="THE BOOKSTAYO WAY"
          title={site.whyTitle}
        />
        <div className="benefits">
          {site.features.map((feature:any,index:number) => {
            const title=feature.title, text=feature.text, Icon=[Leaf,Heart,ShieldCheck][index%3];
            const I = Icon as typeof Leaf;
            return (
              <Reveal key={String(title)} className="benefit-card">
                <I size={30} />
                <h3>{String(title)}</h3>
                <p>{String(text)}</p>
              </Reveal>
            );
          })}
        </div>
      </section>
      <Questions />
      <section className="contact-banner">
        <div>
          <p className="eyebrow">LET’S PLAN SOMETHING LOVELY</p>
          <h2>Your next escape starts with a hello.</h2>
        </div>
        <Link className="button gold" to="/contact">
          Talk to our team
        </Link>
      </section>
    </>
  );
}
function DestinationGrid() {
  const { destinations }=usePremium();
  return (
    <div className="destination-grid">
      {destinations.map((d) => (
        <motion.div
          className="destination-wrap"
          key={d.name}
          whileHover={{ y: -6 }}
          transition={{ duration: 0.25 }}
        >
          <Link
            to={"/destinations/" + encodeURIComponent(d.name)}
            key={d.name}
            className="destination-card"
          >
            <Photo
              src={d.image}
              fallbackSrc={destinationImage(d.name)}
              alt={`${d.name} travel inspiration — illustrative photograph`}
              loading="lazy"
            />
            <div>
              <p>{d.tag}</p>
              <h3>{d.name}</h3>
              <span>
                <MapPin size={14} /> Explore destination
              </span>
            </div>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}
function PropertyCard({ p }: { p: Property }) {
  const reduced=useReducedMotion();
  const [searchParams] = useSearchParams();
  const { ids, toggle } = useSavedStays();
  const saved = ids.includes(p.id);
  return (
    <motion.article
      className="property-card"
      layout="position"
      whileHover={reduced?undefined:{ y: -5 }}
      transition={{ duration: reduced?0:0.25 }}
    >
      <Link to={"/stays/" + p.id + "?" + searchParams.toString()}>
        <div className="property-photo">
          <Photo
            src={p.image}
            alt={`${p.name} — property photograph`}
            loading="lazy"
          />
          <span className="pill">
            <BedDouble size={13} />
            {p.type}
          </span>
          <span className="demo-photo-badge">BookStayo stay</span>
        </div>
        <div className="property-body">
          <p className="location">
            <MapPin size={14} />
            {p.destination || "Explore this stay"}{p.destination ? ", India" : ""}
          </p>
          <h3>{p.name}</h3>
          <div className="card-amenities">
            {p.amenities.slice(0,4).map((a) => (
              <span key={a}>
                <AmenityIcon name={a} />
                {a}
              </span>
            ))}
          </div>
          <div className="price-row">
            <div>
              <small>Starting nightly rate</small>
              <strong>{p.price ? money(p.price) : "Price on request"}</strong>
              <span>{p.price ? "per room / night" : "Contact our team for a quote"}</span>
            </div>
            <span className="card-detail-link">
              View stay <BedDouble size={16} />
            </span>
          </div>
        </div>
      </Link>
      <motion.button
        whileTap={reduced?undefined:{ scale: 0.9 }}
        className={`save-stay${saved ? " saved" : ""}`}
        aria-label={`${saved ? "Unsave" : "Save"} ${p.name}`}
        aria-pressed={saved}
        onClick={() => toggle(p.id)}
      >
        <Heart size={19} fill={saved ? "currentColor" : "none"} />
      </motion.button>
    </motion.article>
  );
}
function Saved() {
  const { properties }=usePremium();
  const { ids } = useSavedStays();
  const selected = properties.filter((p) => ids.includes(p.id));
  return (
    <section className="section page saved-page">
      <SectionHead
        eyebrow="KEEP A LITTLE INSPIRATION"
        title="Your someday stays."
        text="A collection of places you’d love to escape to. Saved on this browser."
      />
      <div className="notice">
        <Bookmark size={17} /> Saved stays are kept on this browser; saving
        does not reserve a room.
      </div>
      {selected.length ? (
        <div className="property-grid">
          {selected.map((p) => (
            <PropertyCard key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <Heart size={34} />
          <h2>A little room for daydreams.</h2>
          <p>Tap the heart on a stay to keep it here for later.</p>
          <Link className="button" to="/stays">
            <Compass size={17} />
            Discover stays
          </Link>
        </div>
      )}
    </section>
  );
}
function Destinations() {
  const { allDestinations }=usePremium();
  const [destinationQuery, setDestinationQuery] = useState("");
  const filteredDestinations = allDestinations.filter((d) =>
    d.toLowerCase().includes(destinationQuery.toLowerCase()),
  );
  return (
    <section className="section page">
      <SectionHead
        eyebrow="NEAR OR FAR. FIND YOUR ESCAPE."
        title="Somewhere for every version of you."
        text="Destinations listed on BookStayo. Photography is illustrative."
      />
      <DestinationGrid />
      <div className="destination-directory">
        <div>
          <p className="eyebrow">YOUR NEXT CHAPTER</p>
          <h2>Where would you like to wake up?</h2>
        </div>
        <label className="directory-search">
          <Search size={19} />
          <input
            aria-label="Search destinations"
            placeholder="Find a destination…"
            value={destinationQuery}
            onChange={(e) => setDestinationQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="destination-links">
        {filteredDestinations.map((d) => (
          <Link key={d} to={"/destinations/" + encodeURIComponent(d)}>
            <MapPin size={16} />
            {d}
          </Link>
        ))}
      </div>
      {!filteredDestinations.length && (
        <p role="status" className="directory-empty">
          No destinations match your search. Try another name.
        </p>
      )}
    </section>
  );
}
const Results = HotelResults;
function Detail() {
  const { properties, isPending, isError, refetch }=usePremium();
  const { id } = useParams();
  const p = properties.find((x) => x.id === id);
  const [room, setRoom] = useState("");
  useEffect(()=>setRoom(""),[id]);
  if(isPending)return <section className="section page empty" role="status">Finding your stay…</section>;
  if(isError)return <section className="section page empty" role="alert">We couldn’t load this stay. <button className="button" onClick={()=>refetch()}>Try again</button></section>;
  if (!p) return <Info kind="missing" />;
  return (
    <section className="section page detail hotel-detail-page">
      <Link className="text-link" to="/stays">
        Explore stays / {p.destination}
      </Link>
      <JourneySteps current={1} />
      <p className="eyebrow">
        <BedDouble size={15} />
        {p.type}
      </p>
      <h1>{p.name}</h1>
      <p className="location">
        <MapPin size={17} />
        {p.address || p.destination || "Ask us about this location"}
      </p>
      <PropertyGallery key={p.id} property={p} />
      <div className="notice">
        Choose your dates to check availability. Review the final price and property terms before reserving.
      </div>
      <nav className="property-tabs" aria-label="Property sections">
        <a href="#overview">
          <InfoIcon />
          Overview
        </a>
        <a href="#rooms">
          <BedDouble size={17} />
          Rooms
        </a>
        <a href="#amenities">
          <Sparkles size={17} />
          Amenities
        </a>
        <a href="#policies">
          <Clock3 size={17} />
          Policies
        </a>
      </nav>
      <MobileBookingShortcut/>
      <div className="detail-layout">
        <div>
          <PropertyInformation key={p.id} property={p}/>
          {(p.videos||[]).length>0&&<section className="hotel-detail-card"><h2>A glimpse of your stay</h2>{p.videos?.map(src=><video key={src} src={src} controls preload="metadata" style={{width:"100%",borderRadius:12,margin:"20px 0"}}/>)}</section>}
          <section className="hotel-detail-card hotel-room-section">
          <h2 id="rooms">Room to unwind.</h2>
          {!p.roomTypes.length&&<div className="room-enquiry"><h3>Your stay, arranged with the team.</h3><p>Contact us for accommodation options, the latest rates and availability.</p><Link className="text-link" to={`/contact?property=${p.slug}&propertyName=${encodeURIComponent(p.name)}`}>Enquire about this property</Link></div>}
          {p.roomTypes.map((type) => { const r = type.name; return (
            <div className="hotel-room-card" key={r}><label className="room-option">
              <input
                type="radio"
                name="room"
                checked={(room || p.roomTypes[0]?.name) === r}
                onChange={() => setRoom(r)}
              />
              {type.images[0] ? <Photo className="room-thumbnail" src={type.images[0]} alt={r} loading="lazy"/> : <span className="room-icon"><BedDouble size={24}/></span>}
              <span>
                <strong>{r}</strong>
                <small>{type.maxOcc ? `Up to ${type.maxOcc} guests · ` : ""}{type.available > 0 ? `${type.available} available for your dates` : "Not available for these dates"}</small>
              </span>
              <strong>{!!type.discountPercent&&<small className="text-emerald-700">{type.discountPercent}% off · <s>{money(type.nightlyBeforeDiscount||0)}</s></small>}{type.nightly ? money(type.nightly) : "On request"}<small>per night</small></strong>
            </label><RoomMore room={type}/></div>
          ); })}</section>
        </div>
        <div id="stay-booking" className="booking-panel-anchor"><BookingPanel key={p.id} property={p} room={room || p.roomTypes[0]?.name || ""} /></div>
      </div>
      {!!p.destination&&<section className="related-stays" aria-labelledby="related-stays-title"><div className="section-head"><div><p className="eyebrow">STAY A LITTLE CLOSER</p><h2 id="related-stays-title">More stays in {p.destination}</h2><p>Explore other BookStayo properties in the same destination.</p></div><Link className="text-link" to={`/destinations/${encodeURIComponent(p.destination)}`}>Explore {p.destination}</Link></div>{properties.some(x=>x.id!==p.id&&normalizePlace(x.destination)===normalizePlace(p.destination)) ? <div className="property-grid">{properties.filter(x=>x.id!==p.id&&normalizePlace(x.destination)===normalizePlace(p.destination)).slice(0,3).map(x=><PropertyCard key={x.id} p={x}/>)}</div> : <p>Looking for another option nearby? <Link className="text-link" to={`/contact?propertyName=${encodeURIComponent(`stays near ${p.name}`)}`}>Ask our local team</Link></p>}</section>}
    </section>
  );
}
function Experiences() {
  const { site }=usePremium();
  return (
    <section className="section page">
      <SectionHead
        eyebrow="COLLECT MOMENTS"
        title="Leave a little space for wonder."
        text="Travel inspiration, not bookable activities. Local offerings must be confirmed with the team."
      />
      <Trips embedded />
      <div className="property-grid">
        {[
          [
            images.forest,
            "Into the green",
            "Make time for quiet mornings and nature-inspired escapes.",
          ],
          [
            images.beach,
            "Life by the water",
            "Let the coast set the pace for your next getaway.",
          ],
          [
            images.mountain,
            "Above the everyday",
            "Find a fresh perspective in the hills.",
          ],
        ].map(([image, title, text]) => (
          <motion.article
            whileHover={{ y: -6 }}
            transition={{ duration: 0.25 }}
            className="experience"
            key={title}
          >
            <Photo
              src={image}
              alt={`${title} — illustrative travel photograph`}
            />
            <h2>{title}</h2>
            <p>{text}</p>
            <Link to="/destinations" className="text-link">
              Explore destinations
            </Link>
          </motion.article>
        ))}
      </div>
    </section>
  );
}
function Questions() {
  const { site }=usePremium();
  return (
    <section className="section questions">
      <div>
        <p className="eyebrow">
          <CircleHelp size={15} />A LITTLE CLARITY
        </p>
        <h2>
          <span style={{whiteSpace:"pre-line"}}>{site.faqTitle}</span>
        </h2>
        <p>
          Need a little guidance? We’re here to help you find your next escape.
        </p>
        <Link className="text-link" to="/contact">
          <MessageCircle size={17} />
          Talk to the team
        </Link>
      </div>
      <div className="question-list">
        {site.faqs.map(({question:q,answer:a}:any) => (
          <details key={q}>
            <summary>
              {q}
              <ChevronDown size={18} />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
function Info({ kind }: { kind: string }) {
  const { site }=usePremium();
  if (kind === "about")
    return (
      <>
        <section className="section page about-page">
          <Reveal className="about-intro">
            <div>
              <p className="eyebrow">
                <Leaf size={16} />
                THE SPIRIT OF BOOKSTAYO
              </p>
              <h1>
                {site.aboutTitle}<br/><em>{site.aboutTitleAccent}</em>
              </h1>
              <p>
                For the places that make you pause. And the moments you take
                home.
              </p>
              <p>
                {site.aboutBody}
              </p>
              <Link className="button" to="/destinations">
                <Compass size={18} />
                Find your somewhere
              </Link>
            </div>
            <div className="about-image">
              <Photo
                src="/media/stay-lobby.jpg"
                alt="Illustrative boutique resort"
              />
              <span>Beautiful spaces. Thoughtful escapes.</span>
            </div>
          </Reveal>
          <div className="about-values">
            {[
              [
                Leaf,
                "Closer to nature",
                "From green hills to coastal getaways, find inspiration in the places around you.",
              ],
              [
                BedDouble,
                "A sense of place",
                "Explore a brand inspired by boutique character and heritage hospitality.",
              ],
              [
                MessageCircle,
                "A personal conversation",
                "Ask our team for current property information to help plan your stay.",
              ],
            ].map(([Icon, title, text]) => {
              const I = Icon as typeof Leaf;
              return (
                <Reveal key={String(title)}>
                  <I size={26} />
                  <h2>{String(title)}</h2>
                  <p>{String(text)}</p>
                </Reveal>
              );
            })}
          </div>
        </section>
        <Questions />
      </>
    );
  if (kind === "contact")
    return (
      <>
        <section className="section page contact-page">
          <SectionHead
            eyebrow="GOOD JOURNEYS START WITH A CONVERSATION"
            title={site.contactTitle}
            text={site.contactDescription}
          />
          <EnquiryForm />
          <div className="contact-page-layout">
            <div className="contact-methods">
              {[
                {
                  icon: Phone,
                  title: "Give us a call",
                  text: "Speak with the BookStayo team.",
                  label: site.phone,
                  href: `tel:${site.phone}`,
                },
                {
                  icon: MessageCircle,
                  title: "A message away",
                  text: "Start a conversation on WhatsApp.",
                  label: site.whatsapp,
                  href: `https://wa.me/${site.whatsapp.replace(/\D/g, "")}`,
                },
                {
                  icon: Mail,
                  title: "Write to us",
                  text: "Share your travel plans by email.",
                  label: site.email,
                  href: `mailto:${site.email}`,
                },
              ].map(({ icon: Icon, title, text, label, href }) => (
                <motion.a
                  whileHover={{ x: 5 }}
                  className="contact-method"
                  href={href}
                  key={title}
                >
                  <span className="method-icon">
                    <Icon size={23} />
                  </span>
                  <div>
                    <h2>{title}</h2>
                    <p>{text}</p>
                    <strong>{label}</strong>
                  </div>
                </motion.a>
              ))}
            </div>
            <div className="contact-location">
              <Photo
                src="/media/stay-villa.jpg"
                alt="Illustrative stay inspiration"
              />
              <div>
                <p className="eyebrow">
                  <MapPin size={16} />
                  OUR OFFICE
                </p>
                <h2>A hello from Mussoorie.</h2>
                <p>
                  {site.officeAddress}
                </p>
                <small>
                  Photo is illustrative and does not depict the office.
                </small>
              </div>
            </div>
          </div>
        </section>
        <Questions />
      </>
    );
  const content: Record<
    string,
    { icon: typeof Heart; eyebrow: string; title: string; text: string }
  > = {
    account: {
      icon: UserRound,
      eyebrow: "A LITTLE MORE PERSONAL",
      title: "Your next chapter is coming.",
      text: "Secure accounts are coming to BookStayo. For now, explore stays, save your favourites on this browser, or speak with the team about your travel plans.",
    },
    bookings: {
      icon: Ticket,
      eyebrow: "YOUR TRAVEL JOURNAL",
      title: "A home for your travel memories.",
      text: "Your booking history will appear here when accounts and reservations are available. Use your reservation reference and email to find your booking.",
    },
    missing: {
      icon: Compass,
      eyebrow: "A NEW DIRECTION",
      title: "A little off the beaten path.",
      text: "We could not find this page. There are still plenty of beautiful places to discover.",
    },
  };
  const c = content[kind] || content.missing;
  const Icon = c.icon;
  return (
    <section className="section page account-page">
      <Reveal className="account-panel">
        <div className="account-art">
          <Photo src="/media/stay-suite.jpg" alt="Illustrative boutique room" />
          <div>
            <p className="eyebrow">STAYS WITH A SOUL</p>
            <h2>
              Some places
              <br />
              stay with you.
            </h2>
          </div>
        </div>
        <div className="account-content">
          <span className="account-symbol">
            <Icon size={28} />
          </span>
          <p className="eyebrow">{c.eyebrow}</p>
          <h1>{c.title}</h1>
          <p>{c.text}</p>
          <div className="account-ctas">
            <Link className="button" to="/stays">
              <Compass size={17} />
              Explore stays
            </Link>
            <Link className="text-link" to="/saved">
              <Heart size={17} />
              Your saved stays
            </Link>
          </div>
          <div className="account-note">
            <ShieldCheck size={17} />
            No account or payment details are collected here.
          </div>
        </div>
      </Reveal>
    </section>
  );
}
function Footer() {
  const { site, destinations }=usePremium();
  return (
    <footer>
      <div className="footer-heading">
        <div>
          <p className="eyebrow">MAKE SPACE FOR SOMETHING MEMORABLE</p>
          <h2>
            {site.footerHeading}<br/><em>{site.footerAccent}</em>
          </h2>
        </div>
        <Link to="/destinations" className="footer-discover">
          <Compass size={25} />
          <span>
            Find your next escape<small>Explore our destinations</small>
          </span>
        </Link>
      </div>
      <div className="footer-grid">
        <div>
          <Logo />
          <p>
            {site.footerText}
          </p>
          <small>
            Handpicked stays. Direct reservations.
          </small>
        </div>
        <div>
          <h3>Explore</h3>
          {nav.slice(1).map(([n, p]) => (
            <Link key={p} to={p}>
              {n}
            </Link>
          ))}
        </div>
        <div className="footer-destinations">
          <h3>Your next destination</h3>
          <div className="footer-destination-list">
            {destinations.map((d) => (
              <Link
                key={d.name}
                to={"/destinations/" + encodeURIComponent(d.name)}
              >
                {d.name}
              </Link>
            ))}
          </div>
        </div>
        <div>
          <h3>Let’s stay connected</h3>
          <a href={`tel:${site.phone}`}>
            <Phone size={15} />
            {site.phone}
          </a>
          <a href={`mailto:${site.email}`}>
            <Mail size={15} />
            {site.email}
          </a>
          <a href={site.instagram}>
            <Instagram size={15} />
            Instagram
          </a>
          <a href={site.facebook}>
            <Facebook size={15} />
            Facebook
          </a>
        </div>
      </div>
      <CompanyDetails/>
      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} BookStayo · Any Hotel Booking Private
          Limited
        </span>
        <div>
          {site.pages.map((page:any)=><Link key={page.slug} to={`/page/${page.slug}`}>{page.title}</Link>)}
          <a href="/crm">Staff access</a>
        </div>
      </div>
    </footer>
  );
}
export default function PremiumWebsite(){
  return <BrowserRouter><PremiumProvider><SavedStaysProvider><App/></SavedStaysProvider></PremiumProvider></BrowserRouter>;
}
