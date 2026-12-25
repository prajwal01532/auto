/**
 * Built-in slides for the home page slider.
 * They are shown only while the admin has no active slides; as soon as the admin
 * uploads (and shows) a slide in Admin → Slides, the admin's slides replace these.
 * Images live in /public/slides (original illustrations).
 */
export const DEFAULT_SLIDES = [
  {
    _id: 'default-highway',
    image: { url: '/slides/highway.svg' },
    title: '24/7 rescue on every major highway',
    subtitle: 'Flat tyre on the Prithvi Highway? Verified towing and mechanics reach you fast.',
    ctaLabel: 'Get roadside help',
    ctaLink: '/login',
  },
  {
    _id: 'default-tracking',
    image: { url: '/slides/tracking.svg' },
    title: 'Watch your mechanic arrive live',
    subtitle: 'Compare offers, pick one, and track the ETA. Work starts only with your OTP.',
    ctaLabel: 'How it works',
    ctaLink: '/#how',
  },
  {
    _id: 'default-doorstep',
    image: { url: '/slides/doorstep.svg' },
    title: 'Servicing at your doorstep',
    subtitle: 'Oil change, battery, repairs and pre-trip checks at your home or office.',
    ctaLabel: 'Book a service',
    ctaLink: '/login',
  },
  {
    _id: 'default-garage',
    image: { url: '/slides/garage.svg' },
    title: 'Run a garage? Get verified jobs',
    subtitle: 'KYC once, receive live SOS alerts nearby, send offers and get paid by QR.',
    ctaLabel: 'Register your garage',
    ctaLink: '/login?role=garage',
  },
];
