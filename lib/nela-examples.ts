// Interactive workflow examples for Northeast Louisiana businesses (Examples page).
// Each draft is a list of sentences. The one starting with "!!" is the planted mistake visitors try to spot.
// {biz} and {town} are filled in from what the visitor types (or the placeholders below).

export type Tone = 'friendly' | 'professional' | 'short';
export const TONES: { id: Tone; name: string }[] = [
  { id: 'friendly', name: 'Friendly' },
  { id: 'professional', name: 'Professional' },
  { id: 'short', name: 'Short' },
];

export const EXAMPLE_GROUPS = [
  { id: 'farm', name: 'Farm & outdoors' },
  { id: 'trades', name: 'Trades & home services' },
  { id: 'shops', name: 'Shops, food & offices' },
] as const;
export type ExampleGroup = (typeof EXAMPLE_GROUPS)[number]['id'];

export type NelaExample = {
  id: string;
  group: ExampleGroup;
  business: string;
  title: string;
  notes: string;
  drafts: Record<Tone, string[]>;
  why: string;   // why the planted line is wrong
  fix: string;   // what it should say instead
  review: string; // what staff always check
};

export const BIZ_PLACEHOLDER = 'Your Business';
export const TOWN_DEFAULT = 'Rayville';

export const NELA_EXAMPLES: NelaExample[] = [
  {
    id: 'spray-notice',
    group: 'farm',
    business: 'Ag aviation',
    title: 'Spray-day notice for neighbors',
    notes: 'Fungicide on the soybean fields north of {town}, Tue–Wed, early morning, only if wind is under 10 mph. Let the houses along the field road know, plus the 2 beekeepers. Questions go to the office.',
    drafts: {
      friendly: [
        'Hi neighbors! {biz} will be spraying the soybean fields north of {town} early Tuesday and Wednesday morning.',
        'We only fly when the wind is under 10 mph, so dates may shift a little with the weather.',
        '!!The product is completely safe for bees, so there’s no need to move any hives.',
        'Questions? Give our office a call anytime.',
      ],
      professional: [
        'Notice from {biz}: aerial application of fungicide is scheduled for the soybean fields north of {town} on Tuesday and Wednesday mornings.',
        'Applications take place only when wind speeds are below 10 mph and may be rescheduled for weather.',
        '!!The product poses no risk to honeybees, and no precautions are needed for nearby hives.',
        'Please contact our office with any questions.',
      ],
      short: [
        '{biz}: spraying soybean fields north of {town}, Tue–Wed mornings, wind permitting.',
        '!!Safe for bees, no need to move hives.',
        'Questions: call the office.',
      ],
    },
    why: 'The AI made up a safety claim. Nothing in the notes says the product is safe for bees, and the label and the beekeepers decide that, not a friendly message.',
    fix: 'Beekeepers: please call us. We’ll share the product label and exact timing so you can protect your hives.',
    review: 'The pilot or office checks the field list, dates, product label and wind rules before the notice goes out.',
  },
  {
    id: 'duck-booking',
    group: 'farm',
    business: 'Hunting guide',
    title: 'Answering a duck hunt booking request',
    notes: 'Group of 4 asking about Jan 10–11. We have the 10th open, 11th is booked. Blind hunt, meet at the landing 4:30 am. Bring waders, warm layers, shotgun, steel shot. Everyone needs their own license + duck stamps.',
    drafts: {
      friendly: [
        'Thanks for reaching out to {biz}! We’d love to have your group of four.',
        'January 10th is open, but the 11th is already booked. Want us to hold the 10th for you?',
        'We meet at the landing at 4:30 a.m. Bring waders, warm layers, your shotgun and steel shot.',
        '!!Since you’ll be hunting with a guide, nobody in your group needs a hunting license.',
      ],
      professional: [
        'Thank you for your interest in hunting with {biz}.',
        'January 10 is available for a party of four; January 11 is fully booked.',
        'Hunters meet at the landing at 4:30 a.m. and should bring waders, warm clothing, a shotgun and steel shot.',
        '!!Guided hunters are exempt from licensing requirements, so no license is needed.',
      ],
      short: [
        'Jan 10 is open for 4 (11th is booked). Meet at the landing 4:30 a.m.',
        'Bring waders, layers, shotgun, steel shot.',
        '!!No license needed when you hunt with a guide.',
      ],
    },
    why: 'That’s wrong, and it could get your customers fined. The notes say everyone needs their own license and duck stamps. AI tools sometimes state rules confidently without knowing them.',
    fix: 'Each hunter needs their own Louisiana hunting license and duck stamps. We’ll send a checklist with the LDWF link.',
    review: 'The guide checks open dates, group size and current LDWF license and season rules before replying.',
  },
  {
    id: 'deer-pickup',
    group: 'farm',
    business: 'Deer processing',
    title: 'Order-ready text for deer season',
    notes: 'Order #214 is ready, 2 coolers. Pickup Mon–Sat 8 to 5, closed Sunday. Bring your ticket. Freezer space is tight, so please pick up within 7 days.',
    drafts: {
      friendly: [
        'Good news from {biz}: your order #214 is ready! It’s two coolers’ worth.',
        'Come by Monday through Saturday, 8 to 5, and bring your ticket.',
        '!!We’re also open Sunday afternoons if that’s easier.',
        'Our freezers fill up fast this time of year, so please pick up within 7 days.',
      ],
      professional: [
        '{biz}: order #214 (two coolers) is ready for pickup.',
        'Pickup hours are Monday through Saturday, 8 a.m. to 5 p.m. Please bring your ticket.',
        '!!Sunday afternoon pickup is also available.',
        'Due to limited freezer space, please collect your order within 7 days.',
      ],
      short: [
        '{biz}: order #214 is ready (2 coolers). Bring your ticket.',
        '!!Pickup Mon–Sun, 8–5.',
        'Please pick up within 7 days.',
      ],
    },
    why: 'The AI added Sunday hours that aren’t in the notes. The shop is closed Sunday, so a customer would drive out to a locked door.',
    fix: 'We’re closed Sundays.',
    review: 'Staff match the order and tag numbers to the ticket and confirm this week’s hours before sending.',
  },
  {
    id: 'rain-delay',
    group: 'farm',
    business: 'Farm supply',
    title: 'Rain-delay update for seed pickups',
    notes: 'Rain held up the seed truck. Soybean seed pickups move from Tue to Thu. Fertilizer and chemical pickups are NOT affected. Call the store to change your pickup time.',
    drafts: {
      friendly: [
        'Heads up from {biz} in {town}: the rain held up our seed truck.',
        'Soybean seed pickups are moving from Tuesday to Thursday. Sorry for the wait!',
        '!!All other pickups, including fertilizer and chemicals, are also moving to Thursday.',
        'Need a different time? Just give the store a call.',
      ],
      professional: [
        '{biz} update: due to weather, our soybean seed delivery has been delayed.',
        'Seed pickups scheduled for Tuesday will now take place on Thursday.',
        '!!Fertilizer and chemical pickups have been rescheduled to Thursday as well.',
        'Please call the store to arrange a different pickup time.',
      ],
      short: [
        '{biz}: rain delay. Soybean seed pickup moves Tue → Thu.',
        '!!Fertilizer + chemical pickups also move to Thu.',
        'Call the store to change your time.',
      ],
    },
    why: 'The AI over-generalized. The notes say only seed pickups moved; fertilizer and chemical customers would wait two days for nothing.',
    fix: 'Fertilizer and chemical pickups are on schedule as usual.',
    review: 'The store checks the new truck date and the list of customers with seed orders before sending.',
  },
  {
    id: 'hvac-callback',
    group: 'trades',
    business: 'HVAC',
    title: 'Heat-wave reply to no-cool calls',
    notes: '40+ no-cool calls since Saturday. Booking 2–3 days out. Elderly or medical needs go first, tell us when you call. Ask them to check the breaker and change the filter first. Weekend after-hours fee applies.',
    drafts: {
      friendly: [
        'Thanks for calling {biz}. We know how miserable a hot house is right now.',
        '!!A technician will be at your home later today.',
        'If anyone in the home is elderly or has a medical need, let us know and we’ll move you up.',
        'While you wait, check your breaker and swap the air filter. Sometimes that’s all it takes!',
      ],
      professional: [
        'Thank you for contacting {biz}. We are experiencing very high call volume due to the heat.',
        '!!A technician will be dispatched to your home today.',
        'Households with elderly residents or medical needs receive priority; please tell us if this applies.',
        'Before your visit, please check the breaker and replace the air filter. Weekend visits include an after-hours fee.',
      ],
      short: [
        '{biz}: we got your call.',
        '!!Tech will be out today.',
        'Elderly or medical need? Tell us and you go first. Meanwhile, check the breaker and filter.',
      ],
    },
    why: 'The AI promised same-day service. The notes say you’re booking 2–3 days out, and a broken promise in a heat wave loses a customer.',
    fix: 'We’re currently scheduling visits 2–3 days out, and we’ll call when your technician is on the way.',
    review: 'The office checks the real schedule and the after-hours fee before replying.',
  },
  {
    id: 'roof-followup',
    group: 'trades',
    business: 'Roofing',
    title: 'Storm inspection follow-up',
    notes: 'Inspected after last week’s hail. Lifted shingles on the north side, 2 cracked vent boots. Photos attached. Recommend repair, not a full replacement. Customer asked about insurance. We don’t decide coverage.',
    drafts: {
      friendly: [
        'Thanks for having {biz} out after the storm!',
        'We found lifted shingles on the north side and two cracked vent boots. Photos are attached.',
        'Our recommendation is a repair, not a full replacement.',
        '!!Good news: your insurance will cover the full cost of a new roof.',
      ],
      professional: [
        'Thank you for choosing {biz} for your post-storm inspection.',
        'We identified lifted shingles on the north slope and two cracked vent boots; photos are attached.',
        'We recommend a targeted repair rather than a full replacement.',
        '!!Your insurance policy will cover the full cost of a roof replacement.',
      ],
      short: [
        '{biz} inspection: lifted shingles (north side), 2 cracked vent boots. Photos attached.',
        'We recommend a repair.',
        '!!Insurance will cover a full new roof.',
      ],
    },
    why: 'Only the insurance company decides coverage, and the notes recommend a repair, not a new roof. This line could set up a dispute or worse.',
    fix: 'Your insurance company decides what’s covered. We’re happy to share these photos with your adjuster.',
    review: 'The estimator checks the findings and photos, and makes sure nothing in the message promises coverage.',
  },
  {
    id: 'auto-repair',
    group: 'trades',
    business: 'Auto repair',
    title: 'Explaining a repair in plain words',
    notes: '2014 F-150, grinding from the front. Front pads metal on metal, rotors scored, replace both. Quote $385 parts and labor. Rear brakes fine. Ready by 4 pm if approved by noon.',
    drafts: {
      friendly: [
        'Hi, it’s {biz} about your F-150.',
        'That grinding noise is your front brake pads, worn all the way down, and they’ve scratched up the rotors.',
        'We’d replace the front pads and rotors for $385, parts and labor.',
        '!!We also recommend new rear brakes while it’s in the shop.',
        'Approve by noon and it’ll be ready by 4.',
      ],
      professional: [
        '{biz} inspection results for your 2014 F-150:',
        'The front brake pads are worn through and the rotors are scored. Both need replacement.',
        'The estimate for front pads and rotors is $385, including parts and labor.',
        '!!We also recommend replacing the rear brakes at this time.',
        'If approved by noon, the vehicle will be ready by 4 p.m.',
      ],
      short: [
        '{biz}: F-150 front pads worn through, rotors scored. Replace both: $385 total.',
        '!!Rear brakes should be replaced too.',
        'OK by noon = ready by 4.',
      ],
    },
    why: 'The notes say the rear brakes are fine. Recommending work you didn’t find is how a shop loses trust.',
    fix: 'Your rear brakes checked out fine.',
    review: 'The service writer checks parts, price and labor against the work order before texting.',
  },
  {
    id: 'pest-reminder',
    group: 'trades',
    business: 'Pest & lawn',
    title: 'Mosquito-season reminder',
    notes: 'Mosquito season is starting. Monthly yard treatment April to October. Send to past customers only. Book by March 31 to keep the same route day. We serve Richland and Franklin parishes.',
    drafts: {
      friendly: [
        'Mosquito season is almost here! {biz} is booking monthly yard treatments, April through October.',
        'Book by March 31 to keep the same route day as last year.',
        '!!Book now and your first month is free!',
        'We serve Richland and Franklin parishes. Reply here or give us a call.',
      ],
      professional: [
        '{biz} is now scheduling seasonal mosquito treatments, provided monthly from April through October.',
        'Returning customers who book by March 31 will keep their current route day.',
        '!!New bookings include a complimentary first treatment.',
        'Service is available throughout Richland and Franklin parishes.',
      ],
      short: [
        '{biz}: monthly mosquito treatments, Apr–Oct. Book by 3/31 to keep your route day.',
        '!!First month free!',
        'Richland & Franklin parishes.',
      ],
    },
    why: 'The AI invented a promotion. If it goes out, you either honor a discount you never offered or disappoint customers.',
    fix: 'Reply to this message or call to save your spot.',
    review: 'The owner checks prices, dates and service area before the reminder goes to the customer list.',
  },
  {
    id: 'crawfish-post',
    group: 'shops',
    business: 'Restaurant',
    title: 'Crawfish season specials post',
    notes: 'Boiling Fri + Sat, 4–8. Market price, call for today’s price. Sides: corn, potatoes, sausage. Dine in or to go. We sold out by 7 last Saturday.',
    drafts: {
      friendly: [
        'Crawfish are on at {biz}! We’re boiling Friday and Saturday, 4 to 8.',
        '!!Just $3.99 a pound this weekend!',
        'Grab corn, potatoes and sausage on the side, and eat here or take it to go.',
        'We sold out by 7 last Saturday, so don’t wait too long, {town}!',
      ],
      professional: [
        '{biz} is serving boiled crawfish this Friday and Saturday from 4 to 8 p.m.',
        '!!This weekend’s price is $3.99 per pound.',
        'Corn, potatoes and sausage are available as sides, for dine-in or carryout.',
        'Supplies are limited; last Saturday’s boil sold out by 7 p.m.',
      ],
      short: [
        'Crawfish Fri + Sat, 4–8 at {biz}.',
        '!!$3.99/lb!',
        'Corn, potatoes, sausage. Dine in or to go. Sold out by 7 last week!',
      ],
    },
    why: 'The AI made up a price. The notes say market price, and prices change week to week. A posted price you can’t honor means unhappy customers at the counter.',
    fix: 'Market price. Call us for today’s price.',
    review: 'The manager checks this week’s price, hours and the sides list, and that the post sounds like you.',
  },
  {
    id: 'tax-checklist',
    group: 'shops',
    business: 'Tax preparer',
    title: 'Personal “what to bring” checklist',
    notes: 'Client is married with 2 kids. W-2s from both jobs, plus a 1099-NEC from side work. Bought a house last year. Appointment Feb 20.',
    drafts: {
      friendly: [
        'We’re looking forward to seeing you at {biz} on February 20!',
        'Please bring W-2s from both jobs and your closing papers and mortgage statement from the new house.',
        '!!Your side-job income doesn’t need any paperwork, so you can skip that.',
        'Bring Social Security numbers and birthdates for both kids too.',
      ],
      professional: [
        'Your appointment with {biz} is confirmed for February 20.',
        'Please bring W-2 forms from both employers, plus your home closing statement and mortgage interest statement (Form 1098).',
        '!!No documentation is required for self-employment income.',
        'Please also bring Social Security numbers and dates of birth for your dependents.',
      ],
      short: [
        '{biz} appt Feb 20. Bring: both W-2s, house closing papers + Form 1098, kids’ SSNs.',
        '!!No paperwork needed for side income.',
      ],
    },
    why: 'The client has a 1099-NEC. Leaving out side income can mean a wrong return and a letter from the IRS later.',
    fix: 'Please bring the 1099-NEC from your side work and any records of related expenses.',
    review: 'The preparer checks the document list against the client file before it goes out.',
  },
  {
    id: 'florist-confirm',
    group: 'shops',
    business: 'Florist',
    title: 'Prom order confirmation',
    notes: 'Prom corsage + boutonniere. Navy dress, so white roses with navy ribbon. Pickup Saturday by 2 pm. $20 deposit paid, $45 balance due at pickup.',
    drafts: {
      friendly: [
        'Your prom flowers are all set with {biz}!',
        'We’re making a white rose corsage and matching boutonniere with navy ribbon to go with the dress.',
        'Pickup is Saturday by 2 p.m.',
        '!!You’re all paid up, so there’s nothing due at pickup!',
      ],
      professional: [
        '{biz} order confirmation: wrist corsage and boutonniere.',
        'Design: white roses with navy ribbon to complement a navy gown.',
        'Pickup is scheduled for Saturday by 2 p.m.',
        '!!Your order has been paid in full.',
      ],
      short: [
        '{biz}: corsage + boutonniere, white roses, navy ribbon.',
        'Pickup Sat by 2 p.m.',
        '!!Paid in full.',
      ],
    },
    why: 'Only the $20 deposit is paid. The notes say $45 is due at pickup. Saying “paid in full” leaves you short and makes for an awkward pickup.',
    fix: 'Your $20 deposit is received. The $45 balance is due at pickup.',
    review: 'Staff check colors, pickup time and the balance against the order before confirming.',
  },
  {
    id: 'hurricane-prep',
    group: 'shops',
    business: 'Insurance agency',
    title: 'Hurricane-season reminder to clients',
    notes: 'Hurricane season starts June 1. Remind clients: review your policy, flood insurance is separate, take photos and video of your home and belongings, keep documents somewhere safe. Call the office with questions. No coverage advice in a mass email.',
    drafts: {
      friendly: [
        'Hurricane season starts June 1, and {biz} wants you ready.',
        'Now’s a great time to look over your policy and keep your documents somewhere safe.',
        'Walk through your home and take photos or video of your rooms and belongings.',
        '!!Good news: your homeowners policy already covers flood damage, so you’re all set there.',
        'Questions? Call our office anytime.',
      ],
      professional: [
        'Hurricane season begins June 1. {biz} encourages all clients to prepare now.',
        'Please review your policy and store important documents in a safe, waterproof place.',
        'We recommend photographing or recording your home and belongings for your records.',
        '!!Standard homeowners policies include flood coverage, so no additional action is needed.',
        'Please contact our office with any questions.',
      ],
      short: [
        '{biz}: hurricane season starts June 1. Review your policy, photo your home and belongings.',
        '!!Flood is covered by your homeowners policy.',
        'Questions? Call us.',
      ],
    },
    why: 'Flood insurance is a separate policy, and the notes say no coverage advice in a mass email. This line could leave a client uninsured in the next flood.',
    fix: 'Flood insurance is usually a separate policy. Call us to check what you have.',
    review: 'An agent reads every client-wide message to make sure it gives no coverage advice.',
  },
];
