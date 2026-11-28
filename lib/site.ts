// Fixed site copy and structure (from content-model.md). Page titles, intros, images and SEO come from
// WordPress through lib/data.ts; these are the structured cards the design renders.

export const SITE = {
  name: 'Geaux AI',
  url: 'https://geauxai.tech',
  location: 'Northeast Louisiana',
  tagline: 'Practical AI for local business.',
  blurb: 'AI training, safety guidance and hands-on setup for small businesses in Northeast Louisiana.',
};

// Google tag (Google Ads / Analytics), e.g. 'AW-123456789'. Empty means no tag and no tracking cookies.
export const GOOGLE_TAG_ID = '';

export const NAV = [
  { href: '/services', label: 'Services' },
  { href: '/examples', label: 'Examples' },
  { href: '/insights', label: 'Insights' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

// Nav with the Academy entry placed right after Services. Callers pass a server-computed boolean
// (app/layout.tsx reads LEARN_PUBLIC), so Header and Footer stay free of auth and database imports.
export function navItems(showCourses: boolean) {
  if (!showCourses) return NAV;
  const at = NAV.findIndex((item) => item.href === '/services') + 1;
  return [...NAV.slice(0, at), { href: '/learn', label: 'Courses' }, ...NAV.slice(at)];
}

export type Service = {
  id: 'workshop' | 'review' | 'pilot';
  tab: string;
  name: string;
  summary: string;
  detailTitle: string;
  detail: string;
  includes: string[];
};

export const SERVICES: Service[] = [
  {
    id: 'workshop',
    tab: 'Education',
    name: 'AI education',
    summary: 'Hands-on workshops for every stage, from a first look at AI to connecting it to the tools you already use.',
    detailTitle: 'Inside every workshop',
    detail: 'Pick a topic from 16 workshops. Each is a private 90-minute session where up to five people practice on tasks from your own business, and your team leaves with something it can use the next day.',
    includes: ['90 minutes, up to five people', '16 topics, from first steps to AI integration', 'Exercises built from your own work'],
  },
  {
    id: 'review',
    tab: 'Safety',
    name: 'AI safety',
    summary: 'Decide what staff can share with an AI tool, who reviews its answers, and when a person needs to take over.',
    detailTitle: 'What the review covers',
    detail: "We review one team's current tools and a sample task together. You receive a one-page safe-use guide and a checklist staff can use before sharing AI-assisted work.",
    includes: ["A walk-through of one team's tools", 'A one-page safe-use guide', 'A checklist for AI-assisted work'],
  },
  {
    id: 'pilot',
    tab: 'Implementation',
    name: 'AI implementation',
    summary: 'Test one recurring task in a tool you already use. Compare the result with your current process before deciding whether to expand.',
    detailTitle: 'What the pilot includes',
    detail: 'We set up one workflow, test sample cases, and walk staff through the result. You keep written instructions for running it and checking the output.',
    includes: ['Setup of one workflow in one tool', 'Testing on sample cases', 'A staff walkthrough and written handoff'],
  },
];

// The 90-minute workshop menu shown on the Services page. Every workshop is private, for up to five people.
export const WORKSHOP_GROUPS = [
  { id: 'basics', name: 'Getting started' },
  { id: 'daily', name: 'Everyday work' },
  { id: 'setup', name: 'Safety & setup' },
  { id: 'industry', name: 'Industry & team' },
] as const;

export type WorkshopGroup = (typeof WORKSHOP_GROUPS)[number]['id'];
export type Workshop = { id: string; group: WorkshopGroup; name: string; summary: string; leaveWith: string };

export const WORKSHOPS: Workshop[] = [
  { id: 'intro-to-ai', group: 'basics', name: 'Intro to AI', summary: 'What AI tools are, what they do well and badly, and a first hands-on try. Made for teams that have never used AI.', leaveWith: 'A plain-language AI cheat sheet' },
  { id: 'ai-in-your-business', group: 'basics', name: 'AI in Your Business', summary: 'Map your weekly tasks and pick the two or three where AI saves real time, and the ones where it shouldn’t be used.', leaveWith: 'A ranked list of tasks to try first' },
  { id: 'writing-prompts', group: 'basics', name: 'Writing Prompts That Work', summary: 'Practice clear prompts on your own tasks: give context, set the format, and refine the answer.', leaveWith: 'Reusable prompt templates' },
  { id: 'checking-answers', group: 'basics', name: 'Checking AI’s Answers', summary: 'Spot made-up facts, wrong numbers and off-tone replies before they reach a customer.', leaveWith: 'A review checklist for staff' },
  { id: 'customer-communication', group: 'daily', name: 'Customer Communication', summary: 'Draft estimate follow-ups, review replies, FAQ answers and emails that still sound like you.', leaveWith: 'Tested templates for your common messages' },
  { id: 'marketing-social', group: 'daily', name: 'Marketing & Social Posts', summary: 'Plan a month of posts and write service descriptions and local ads that don’t sound generic.', leaveWith: 'A content calendar and post drafts' },
  { id: 'office-admin', group: 'daily', name: 'Office Admin & Documents', summary: 'Turn meeting notes, shift handoffs and how-to steps into clean checklists and written procedures.', leaveWith: 'One finished procedure from your own work' },
  { id: 'spreadsheets', group: 'daily', name: 'Spreadsheets & Numbers', summary: 'Use AI to build formulas, clean up lists and summarize sales or inventory, and double-check the math.', leaveWith: 'A working sheet built from your data' },
  { id: 'safe-use', group: 'setup', name: 'Safe & Responsible AI Use', summary: 'What staff should never paste into an AI tool, privacy basics, and when a person needs to take over.', leaveWith: 'A one-page safe-use guide' },
  { id: 'ai-policy', group: 'setup', name: 'AI Policy for Owners', summary: 'For owners and managers: set your team’s AI rules, approved tools and who reviews what.', leaveWith: 'A draft AI policy for your business' },
  { id: 'ai-integration', group: 'setup', name: 'AI Integration', summary: 'Connect AI to tools you already use, like email, Google or Microsoft 365, forms and scheduling, to cut repeat steps.', leaveWith: 'One working automation, mapped out' },
  { id: 'custom-assistant', group: 'setup', name: 'Build Your Own Assistant', summary: 'Set up an AI assistant that knows your price sheet, policies and FAQs, so staff get consistent answers.', leaveWith: 'A working assistant and its instructions' },
  { id: 'trades-field', group: 'industry', name: 'AI for Trades & Field Work', summary: 'For contractors, farms and repair shops: estimates, job notes from voice memos and scheduling messages.', leaveWith: 'Templates built from your own jobs' },
  { id: 'retail-restaurants', group: 'industry', name: 'AI for Retail & Restaurants', summary: 'Menus and product descriptions, staff schedules, supplier emails, specials and signage.', leaveWith: 'Ready-to-use drafts for your shop' },
  { id: 'hiring-training', group: 'industry', name: 'Hiring & Staff Training', summary: 'Write job posts, interview questions and training guides, and get new hires up to speed faster.', leaveWith: 'A training guide for one role' },
  { id: 'choosing-tools', group: 'industry', name: 'Choosing the Right AI Tools', summary: 'A side-by-side look at popular AI tools, free and paid, and what fits your budget and team.', leaveWith: 'A short tool recommendation for your business' },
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

// What a visitor can ask about. Every engagement starts with a free consultation, and there are no set prices.
export type Topic = { id: string; name: string };

export const TOPICS: Topic[] = [
  { id: 'intro', name: 'Free consultation' },
  { id: 'workshop', name: 'AI workshop' },
  { id: 'review', name: 'AI safety review' },
  { id: 'pilot', name: 'AI implementation pilot' },
];

export const CONSULT_NOTE = 'Every engagement starts with a free consultation. There’s no clock running: we talk until you have a clear first step.';

export const STEPS = [
  { title: 'Talk', text: 'A free consultation about one task your team does every week. No time limit and no obligation.' },
  { title: 'Plan', text: 'A written plan shaped around your team, agreed together before any work begins.' },
  { title: 'Do the work', text: 'A workshop, review or pilot, with written notes your team keeps.' },
];

// Everyday tasks shown in the scrolling band on the homepage.
export const TASKS = [
  'Estimate follow-ups', 'Shift handoffs', 'Store questions', 'Meeting notes', 'Job checklists', 'Social posts',
  'Supplier emails', 'Staff training guides', 'Review replies', 'Weekly schedules', 'Inventory notes', 'Customer FAQs',
];

export const VALUES = [
  { tab: 'Start small', text: 'One task, one team, one tool you already use. Expand only when the first one works.' },
  { tab: 'People in charge', text: 'Every workflow names who reviews the output and when a person needs to take over.' },
  { tab: 'Plain language', text: 'No jargon and no hype. You get written notes your staff can actually follow.' },
];

export const FAQ = [
  { q: 'Do we need to buy new software?', a: 'Usually not. Pilots start in a tool you already use. If a subscription would help, we’ll say so up front.' },
  { q: 'Can you come to us?', a: 'Yes. Workshops and reviews can run at your business, anywhere in Northeast Louisiana. Further out? Just ask, and we’ll work it out together.' },
  { q: 'What should we bring to the free consultation?', a: 'One task your team does every week, who does it now, and what a better result would look like. The project-brief worksheet on the contact page helps you write it down.' },
];

/** Public texting line (a Google Voice number, never the owner's personal phone). Stored encoded, as the
 *  10 digits reversed then base64, so the number never appears in page HTML for scrapers. Empty hides the
 *  "Text us" buttons. Encode with: node -e "console.log(btoa('3185550142'.split('').reverse().join('')))" */
export const TEXT_LINE = 'Mzk4NjMwMzgxMw==';
