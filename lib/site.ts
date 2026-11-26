// Fixed site copy and structure (from content-model.md). Page titles, intros, images and SEO come from
// WordPress through lib/data.ts; these are the structured cards the design renders.

export const SITE = {
  name: 'Geaux AI',
  url: 'https://geauxai.tech',
  location: 'Rayville, Louisiana',
  tagline: 'Practical AI for local business.',
  blurb: 'AI training, safety guidance and hands-on setup for small businesses in Northeast Louisiana.',
};

export const NAV = [
  { href: '/services', label: 'Services' },
  { href: '/examples', label: 'Examples' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/insights', label: 'Insights' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export type Service = {
  id: 'workshop' | 'review' | 'pilot';
  tab: string;
  name: string;
  summary: string;
  detailTitle: string;
  detail: string;
  includes: string[];
  price: string;
};

export const SERVICES: Service[] = [
  {
    id: 'workshop',
    tab: 'Education',
    name: 'AI education',
    summary: 'Practice on a task your team already knows, from drafting an estimate follow-up to turning notes into a checklist.',
    detailTitle: 'Inside the workshop',
    detail: 'In a private 90-minute session, up to five people practice writing a prompt and checking its answer. Your team leaves with a reusable example from its own work.',
    includes: ['90 minutes, up to five people', 'One exercise built from your own work', 'A reusable prompt and review checklist'],
    price: '$350 per team',
  },
  {
    id: 'review',
    tab: 'Safety',
    name: 'AI safety',
    summary: 'Decide what staff can share with an AI tool, who reviews its answers, and when a person needs to take over.',
    detailTitle: 'What the review covers',
    detail: "We review one team's current tools and a sample task together. You receive a one-page safe-use guide and a checklist staff can use before sharing AI-assisted work.",
    includes: ["A walk-through of one team's tools", 'A one-page safe-use guide', 'A checklist for AI-assisted work'],
    price: '$500 per review',
  },
  {
    id: 'pilot',
    tab: 'Implementation',
    name: 'AI implementation',
    summary: 'Test one recurring task in a tool you already use. Compare the result with your current process before deciding whether to expand.',
    detailTitle: 'What the pilot includes',
    detail: 'We set up one workflow, test sample cases, and walk staff through the result. You keep written instructions for running it and checking the output.',
    includes: ['Setup of one workflow in one tool', 'Testing on sample cases', 'A staff walkthrough and written handoff'],
    price: 'From $1,200 per pilot',
  },
];

export type Example = { id: string; title: string; notes: string; draft: string; review: string };

export const EXAMPLES: Example[] = [
  {
    id: 'estimate',
    title: 'Following up on an estimate',
    notes: 'Fence repair estimate sent Monday. The customer asked about next steps. The crew’s schedule still needs checking.',
    draft: 'Thanks for taking a look at the fence repair estimate. If you’d like to move ahead, reply here and I’ll check the next available date.',
    review: 'Check that the estimate is current and confirm availability before promising a date.',
  },
  {
    id: 'handoff',
    title: 'Preparing a shift handoff',
    notes: 'The front display is restocked. Two pickup orders still need packing. The opening lead needs to call the supplier.',
    draft: 'The front display is ready. For the opening shift, pack the two pickup orders. The opening lead will call the supplier.',
    review: 'The outgoing lead checks the order count and confirms who owns the supplier call.',
  },
  {
    id: 'store',
    title: 'Answering a store question',
    notes: 'In this example, the store accepts an unused item with its receipt within 14 days of purchase.',
    draft: 'You can bring the unused item and your receipt back to the store within 14 days of purchase.',
    review: 'Check the current policy, purchase date, and any item-specific exceptions before replying.',
  },
];

export type Price = { id: string; name: string; scope: string; amount: string; unit: string };

export const PRICES: Price[] = [
  { id: 'intro', name: 'Introductory conversation', scope: '20 minutes to discuss one task and decide on a next step.', amount: 'Free', unit: 'per introduction' },
  { id: 'workshop', name: 'Private team workshop', scope: '90 minutes for up to five people, with one tailored exercise.', amount: '$350', unit: 'per team' },
  { id: 'review', name: 'Safe-use review', scope: "A review of one team's tools, a one-page staff guide, and a review checklist.", amount: '$500', unit: 'per review' },
  { id: 'pilot', name: 'One-workflow pilot', scope: 'One task in one tool, with setup, testing, a staff walkthrough, and handoff instructions.', amount: 'From $1,200', unit: 'per pilot' },
];

export const PRICE_TERMS =
  'We agree on scope and price in writing before paid work begins. Software subscriptions, travel, and additional integrations are quoted separately when needed.';

export const STEPS = [
  { title: 'Talk', text: 'A free 20-minute conversation about one task your team does every week.' },
  { title: 'Agree', text: 'Scope and price in writing before any paid work begins.' },
  { title: 'Do the work', text: 'A workshop, review or pilot, with written notes your team keeps.' },
];

export const VALUES = [
  { tab: 'Start small', text: 'One task, one team, one tool you already use. Expand only when the first one works.' },
  { tab: 'People in charge', text: 'Every workflow names who reviews the output and when a person needs to take over.' },
  { tab: 'Plain language', text: 'No jargon and no hype. You get written notes your staff can actually follow.' },
];

export const FAQ = [
  { q: 'Do we need to buy new software?', a: 'Usually not. Pilots start in a tool you already use. If a subscription would help, we’ll say so and quote it separately.' },
  { q: 'Can you come to us?', a: 'Yes. Workshops and reviews can run at your business in Rayville and nearby towns. Travel further out is quoted before work begins.' },
  { q: 'What should we bring to the free conversation?', a: 'One task your team does every week, who does it now, and what a better result would look like. The project-brief worksheet on the contact page helps you write it down.' },
];
