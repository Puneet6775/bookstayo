export const photo = (id: string, w = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=85`;
export const images = {
  hero: "/media/stay-resort.jpg",
  mountain: "/media/destination-mountain.jpg",
  beach: "/media/destination-beach.jpg",
  forest: "/media/destination-forest.jpg",
  lake: "/media/destination-lake.jpg",
  room: "/media/stay-suite.jpg",
  pool: "/media/stay-pool.jpg",
};
export type Property = {
  id: string;
  slug: string;
  hotelId: number;
  gallery: string[];
  galleryCategories?: {name:string;images:string[]}[];
  videos?: string[];
  address: string;
  policies: string;
  taxRate: number;
  checkInTime: string;
  checkOutTime: string;
  available: boolean;
  payAtProperty: boolean;
  featured?: boolean;
  roomTypes: {id:number;name:string;discountPercent?:number;nightlyBeforeDiscount?:number;nightly:number|null;staySubtotal:number;available:number;maxOcc:number|null;images:string[];bookingEnabled:boolean;capacityVerified:boolean}[];
  name: string;
  destination: string;
  type: string;
  price: number|null;
  image: string;
  amenities: string[];
  description: string;
};
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
