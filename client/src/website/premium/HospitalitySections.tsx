import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  MapPin,
  ExternalLink,
  Compass,
  Car,
  ParkingCircle,
  Wifi,
  BellRing,
  Utensils,
  Dumbbell,
  Waves,
  ShieldCheck,
  Quote,
  MessageCircle,
  Images,
  Expand,
  ChevronLeft,
  ChevronRight,
  X,
  Leaf,
} from "lucide-react";
import { usePremium } from "./CRMContext";
import { Photo } from "./Photo";
import { Reveal } from "./ui";
import "./hospitality.css";

function CollectionHeading({
  eyebrow,
  title,
  text,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <Reveal className="collection-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      {children}
    </Reveal>
  );
}

export function OurHotels() {
  const { collection,site }=usePremium();
  const [filter, setFilter] = useState("All stays");
  const hotels = collection.filter(
    (property) => filter === "All stays" || property.destination === filter,
  );
  return (
    <section className="section original-hotels" id="our-hotels">
      <CollectionHeading
        eyebrow="THE BOOKSTAYO COLLECTION"
        title={
          <>
            Our hotels.
            <br />
            <em>Your kind of escape.</em>
          </>
        }
        text="Beautiful places from our collection. Find the one that feels like you."
      >
        <Link className="collection-cta" to="/contact">
          <MessageCircle size={17} />
          Plan a stay with us
        </Link>
      </CollectionHeading>
      <div className="hotel-collection-tools">
        <div
          className="hotel-location-filters"
          role="group"
          aria-label="Hotel collection locations"
        >
          {["All stays", ...new Set(collection.map((p:any)=>p.destination))].map((place) => (
            <button
              key={place}
              aria-pressed={filter === place}
              onClick={() => setFilter(place)}
            >
              {place === "All stays" ? (
                <Compass size={15} />
              ) : (
                <MapPin size={14} />
              )}{" "}
              {place}
            </button>
          ))}
        </div>
        <span>{hotels.length} properties to discover</span>
      </div>
      <div className="published-hotels-grid">
        {hotels.map((property) => (
          <motion.article
            layout="position"
            initial={{ opacity: 0.75, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            key={property.id}
            className="published-hotel"
          >
            <a
              href={property.href}
              rel="noopener noreferrer"
              aria-label={`View ${property.name} on BookStayo`}
            >
              <div className="published-hotel-image">
                <Photo
                  src={property.image}
                  alt={property.name}
                  loading="lazy"
                />
                <span>
                  <MapPin size={13} />
                  {property.destination}
                </span>
                <span className="published-hotel-view">
                  <ExternalLink size={18} />
                </span>
              </div>
              <div className="published-hotel-copy">
                <h3>{property.name}</h3>
                <div>
                  <p>{property.price ? `From ₹${property.price.toLocaleString("en-IN")} / night` : "Enquire for current rates"}</p>
                  <span>
                    View property
                    <ExternalLink size={13} />
                  </span>
                </div>
              </div>
            </a>
          </motion.article>
        ))}
      </div>
      <p className="collection-source-note">
        <Leaf size={14} />
        Explore a property to book available rooms, or enquire with our team for current details.
      </p>
    </section>
  );
}

const facilities = [
  {
    icon: Car,
    name: "Pickup & drop",
    text: "A smoother arrival, from the very start.",
  },
  {
    icon: ParkingCircle,
    name: "Parking space",
    text: "Make room for an unhurried road trip.",
  },
  { icon: Wifi, name: "Wi-Fi", text: "Stay connected, when you want to." },
  {
    icon: BellRing,
    name: "Room service",
    text: "A little comfort, brought to your door.",
  },
  {
    icon: Utensils,
    name: "Restaurant",
    text: "Good food. Even better company.",
  },
  {
    icon: Dumbbell,
    name: "Fitness centre",
    text: "Keep a little space for your routine.",
  },
  {
    icon: Waves,
    name: "Swimming pool",
    text: "Slow afternoons, a little poolside.",
  },
  {
    icon: ShieldCheck,
    name: "Security",
    text: "Ask about the arrangements for your stay.",
  },
];
export function HotelFacilities() {
  const {site}=usePremium();
  return (
    <section className="hotel-facilities" id="hotel-facilities">
      <div className="facilities-inner">
        <CollectionHeading
          eyebrow="THE LITTLE THINGS, THOUGHTFULLY CONSIDERED"
          title={
            <>
              Hotel facilities.
              <br />
              <em>Comfort in every detail.</em>
            </>
          }
          text="Explore the comforts highlighted by BookStayo. Facilities vary by property—please confirm the details before booking."
        />
        <div className="facility-collection-grid">
          {site.facilities.map(({name,text}:any) => { const Icon=facilities.find(f=>f.name===name)?.icon || Leaf; return (
            <Reveal className="facility-collection-card" key={name}>
              <span>
                <Icon size={25} strokeWidth={1.4} />
              </span>
              <h3>{name}</h3>
              <p>{text}</p>
            </Reveal>
          ); })}
        </div>
      </div>
    </section>
  );
}

export function GuestStories() {
  const {site}=usePremium();
  if(!site.testimonialQuote)return null;
  return (
    <section className="section guest-stories" id="guest-stories">
      <CollectionHeading
        eyebrow="THE MEMORIES THAT MATTER"
        title={<>What our guests say.</>}
        text="A small glimpse of the moments that stay with our guests."
      />
      <div className="guest-story-layout">
        <div className="guest-story-photo">
          <Photo
            src={site.testimonialImage}
            alt="A stay in the BookStayo collection"
            loading="lazy"
          />
          <span>
            Some places feel like
            <br />
            <em>a memory in the making.</em>
          </span>
        </div>
        <Reveal className="guest-quote-card">
          <Quote size={48} strokeWidth={1} />
          <p className="guest-quote-kicker">A STAY TO REMEMBER</p>
          <blockquote>
            “{site.testimonialQuote}”
          </blockquote>
          <div className="guest-attribution">
            <span className="guest-initial" aria-hidden="true">
              S
            </span>
            <div>
              <cite>{site.testimonialName}</cite>
              <p>{site.testimonialNote}</p>
            </div>
          </div>
          <p className="guest-review-note">
            Review excerpt published on BookStayo. Property not specified.
          </p>
          <a
            href="/contact"
            target="_blank"
            rel="noopener noreferrer"
            className="guest-source-link"
          >
            Read on BookStayo
            <ExternalLink size={13} />
          </a>
        </Reveal>
      </div>
    </section>
  );
}

export function OurGallery() {
  const { collection }=usePremium();
  const [selected, setSelected] = useState(0);
  const galleryTrigger = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const property = collection[selected] || collection[0];
  function move(direction: number) {
    setSelected(
      (index) => (index + direction + collection.length) % collection.length,
    );
  }
  if(!property)return null;
  return (
    <section className="section collection-gallery" id="our-gallery">
      <CollectionHeading
        eyebrow="A CLOSER LOOK AT YOUR NEXT ESCAPE"
        title={
          <>
            Our gallery.
            <br />
            <em>Picture yourself here.</em>
          </>
        }
        text="Quiet corners, beautiful spaces and a little inspiration. Photographs from the BookStayo collection."
      >
        <span className="gallery-count">
          <Images size={18} />
          The collection in pictures
        </span>
      </CollectionHeading>
      <div className="collection-gallery-grid">
        {collection.map((property, index) => (
          <button
            key={property.id}
            className="collection-gallery-tile"
            onClick={(event) => {
              galleryTrigger.current = event.currentTarget;
              setSelected(index);
              setOpen(true);
            }}
            aria-label={`Open photo of ${property.name}`}
          >
            <Photo src={property.image} alt={property.name} loading="lazy" />
            <span className="gallery-expand">
              <Expand size={18} />
            </span>
            <span className="gallery-tile-caption">
              <small>{property.destination}</small>
              <strong>{property.name}</strong>
            </span>
          </button>
        ))}
      </div>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay collection-gallery-overlay" />
          <Dialog.Content
            className="collection-gallery-viewer"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              galleryTrigger.current?.focus();
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                event.preventDefault();
                move(1);
              }
              if (event.key === "ArrowLeft") {
                event.preventDefault();
                move(-1);
              }
            }}
          >
            <div className="collection-viewer-heading">
              <div>
                <Dialog.Title>{property.name}</Dialog.Title>
                <Dialog.Description>
                  {property.destination} · Photo from the BookStayo collection
                </Dialog.Description>
              </div>
              <Dialog.Close
                className="collection-viewer-close"
                aria-label="Close property gallery"
              >
                <X size={23} />
              </Dialog.Close>
            </div>
            <motion.img
              key={property.id}
              initial={reduced ? false : { opacity: 0.45 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="collection-viewer-photo"
              src={property.image}
              alt={property.name}
            />
            <div className="collection-viewer-controls">
              <button
                aria-label="Previous property photo"
                onClick={() => move(-1)}
              >
                <ChevronLeft size={20} />
              </button>
              <span aria-live="polite">
                {selected + 1} / {collection.length}
              </span>
              <button aria-label="Next property photo" onClick={() => move(1)}>
                <ChevronRight size={20} />
              </button>
              <a href={property.href} rel="noopener noreferrer">
                View property
                <ExternalLink size={14} />
              </a>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
