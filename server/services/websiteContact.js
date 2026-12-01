const partnerTypes = ['Property owner', 'Travel agent', 'Corporate partner', 'Other'];

export function partnerRegistration(body) {
  const read = (key, label, max, required = true) => {
    const value = typeof body[key] === 'string' ? body[key].trim() : '';
    if ((required && !value) || value.length > max) {
      const error = new Error(`Enter a valid ${label} (up to ${max} characters).`);
      error.statusCode = 400;
      throw error;
    }
    return value;
  };
  const partnerType = read('partnerType', 'partner type', 50);
  if (!partnerTypes.includes(partnerType)) {
    const error = new Error('Choose a valid partner type.');
    error.statusCode = 400;
    throw error;
  }
  return {
    partnerType,
    companyName: read('companyName', 'business or property name', 200),
    city: read('city', 'city', 150),
    address: read('address', 'business address', 500),
    website: read('website', 'website', 300, false),
    message: read('message', 'message', 5000, false),
  };
}

export function partnerLeadFields(details) {
  return {
    enquiryType: 'Partner Registration',
    partnerDetails: details,
    source: 'Website Partner Registration',
    remarks: [
      `Partner type: ${details.partnerType}`,
      `Business / property: ${details.companyName}`,
      `City: ${details.city}`,
      `Address: ${details.address}`,
      details.website && `Website: ${details.website}`,
      details.message,
    ].filter(Boolean).join('\n'),
  };
}
