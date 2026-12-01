// The previous website is intentionally disconnected. No credentials or network requests are used.
const disconnected=async()=>{throw Object.assign(new Error('The previous website API has been disconnected. Manage catalogue and reservations in this CRM.'),{statusCode:410});};
export const clearBookstayoCache=()=>{};
export const fetchOrdersPage=disconnected;
export const fetchAllOrders=disconnected;
export const fetchOrder=disconnected;
export const fetchHotels=disconnected;
export const fetchHotel=disconnected;
export const fetchHotelGallery=disconnected;
export const fetchHotelAvailability=disconnected;
