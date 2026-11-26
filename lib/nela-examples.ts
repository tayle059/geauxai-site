// Interactive examples for Northeast Louisiana businesses (Examples page), grouped by what AI does.
// One unit in every output (a sentence, row, line, day, rule or question) starts with "!!":
// the planted mistake visitors try to spot. {biz} and {town} are filled in from what the visitor types.

export type Tone = 'friendly' | 'professional' | 'short';
export const TONES: { id: Tone; name: string }[] = [
  { id: 'friendly', name: 'Friendly' },
  { id: 'professional', name: 'Professional' },
  { id: 'short', name: 'Short' },
];

export const EXAMPLE_GROUPS = [
  { id: 'read', name: 'Read it for me', blurb: 'Pull the useful parts out of receipts, contracts, voice memos and handwriting.' },
  { id: 'analyze', name: 'Help me decide', blurb: 'Turn sales numbers, reviews and quotes into a clear picture.' },
  { id: 'create', name: 'Make it for me', blurb: 'Build schedules, training, recipes and translations from what you already know.' },
  { id: 'write', name: 'Write it for me', blurb: 'Turn quick notes into texts, posts and emails.' },
] as const;
export type ExampleGroup = (typeof EXAMPLE_GROUPS)[number]['id'];

// What the AI starts from.
export type Input =
  | { style: 'notes' | 'handwritten'; lines: string[] }
  | { style: 'doc'; title?: string; footer?: string; lines: string[] }
  | { style: 'recipe'; title: string; subtitle: string; lines: string[] }
  | { style: 'memo'; seconds: number; lines: string[] }
  | { style: 'receipts'; slips: string[][] }
  | { style: 'table'; columns: string[]; rows: string[][] }
  | { style: 'cards'; cards: { title: string; tag: string; lines: string[] }[] }
  | { style: 'reviews'; summary: string; reviews: { stars: number; name: string; text: string }[] }
  | { style: 'handbook'; title: string; section: string; page: number; rules: HandbookRule[] };

export type HandbookRule = { value: string; unit: string; label: string; text: string; tone?: 'hot' | 'cold' };

// What the AI produces. Stats and bars are summaries; every other block is made of clickable units.
export type Block =
  | { type: 'stats'; items: [string, string][] }
  | { type: 'bars'; title: string; prefix?: string; data: [string, number][] }
  | { type: 'table'; title?: string; columns: string[]; rows: string[][] }
  | { type: 'list'; title?: string; items: string[] }
  | { type: 'ticket'; title: string; meta: [string, string][]; sections: { title: string; rows: [string, string][] }[] }
  | { type: 'week'; title: string; days: { day: string; slots: [string, string][] }[] }
  | { type: 'sign'; title: string; subtitle: string; rules: [string, string][] }
  | { type: 'quiz'; title: string; subtitle: string; instructions: string; questions: { q: string; options: string[] }[]; footer: string };

export type Channel = { type: 'text'; to: string } | { type: 'email'; to: string; subject: string } | { type: 'post' };

export type Output =
  | { kind: 'message'; channel: Channel; tones: Record<Tone, string[]> }
  | { kind: 'blocks'; blocks: Block[] };

export type NelaExample = {
  id: string;
  group: ExampleGroup;
  business: string;
  title: string;
  inputLabel: string;
  input: Input;
  working: string; // status while the AI works, e.g. "Reading receipts"
  output: Output;
  outputLabel: string;
  why: string;
  fix: string;
  review: string;
};

export const BIZ_PLACEHOLDER = 'Your Business';
export const TOWN_DEFAULT = 'Rayville';

export const NELA_EXAMPLES: NelaExample[] = [
  // ───────────── Read it for me ─────────────
  {
    id: 'receipts',
    group: 'read',
    business: 'Cattle & hay farm',
    title: 'Receipt photos → expense sheet',
    inputLabel: 'Photos of this week’s receipts',
    input: {
      style: 'receipts',
      slips: [
        ['Farm supply', 'Nov 18', 'Fence posts, barbed wire', 'TOTAL $412.60'],
        ['Fuel stop', 'Nov 18', 'Diesel, 38.2 gal', 'TOTAL $139.84'],
        ['Feed store', 'Nov 19', 'Cattle cubes, 20 bags', 'TOTAL $318.00'],
        ['Parts store', 'Nov 20', 'Hydraulic filter', 'TOTAL $46.27'],
        ['Fuel stop', 'Nov 21', 'Diesel, 41.2 gal', 'TOTAL $150.88'],
      ],
    },
    working: 'Reading receipts',
    outputLabel: 'AI expense sheet',
    output: {
      kind: 'blocks',
      blocks: [
        {
          type: 'table',
          columns: ['Date', 'Vendor', 'What', 'Category', 'Amount'],
          rows: [
            ['Nov 18', 'Farm supply', 'Fence posts, wire', 'Repairs', '$412.60'],
            ['Nov 18', 'Fuel stop', 'Diesel, 38.2 gal', 'Fuel', '$139.84'],
            ['!!Nov 19', 'Feed store', 'Cattle cubes, 20 bags', 'Feed', '$381.00'],
            ['Nov 20', 'Parts store', 'Hydraulic filter', 'Repairs', '$46.27'],
            ['Nov 21', 'Fuel stop', 'Diesel, 41.2 gal', 'Fuel', '$150.88'],
          ],
        },
        { type: 'stats', items: [['Week total', '$1,130.59'], ['Repairs', '$458.87'], ['Fuel', '$290.72'], ['Feed', '$381.00']] },
      ],
    },
    why: 'The feed receipt says $318.00, but the AI read it as $381.00, and the mistake flowed straight into the Feed and week totals. Swapped digits on a faded receipt are easy to miss, and they add up by tax time.',
    fix: 'Nov 19 · Feed store · Cattle cubes, 20 bags · Feed · $318.00 (week total $1,067.59)',
    review: 'Someone spot-checks the amounts against the paper receipts before the sheet goes to the bookkeeper.',
  },
  {
    id: 'lease',
    group: 'read',
    business: 'Row-crop farm',
    title: 'Equipment lease in plain English',
    inputLabel: 'Page 4 of a 14-page tractor lease',
    input: {
      style: 'doc',
      title: 'Equipment Lease Agreement',
      footer: 'Lessee initials ______        Page 4 of 14',
      lines: [
        '§4.2 Term. The lease term is thirty-six (36) months, beginning on the Delivery Date.',
        '§4.3 Rent. Lessee shall pay $1,150.00 monthly, due on the 1st. Payments received more than ten (10) days late incur a fee of five percent (5%).',
        '§6.1 Usage. Lessee shall not exceed 500 engine hours per year. Excess hours are billed at $45.00 per hour.',
        '§9.4 Early termination. Lessee may terminate with ninety (90) days’ written notice and payment of three (3) months’ rent.',
        '§11.2 Insurance. Lessee shall maintain physical damage coverage naming Lessor as loss payee.',
      ],
    },
    working: 'Reading the lease',
    outputLabel: 'AI one-page summary',
    output: {
      kind: 'blocks',
      blocks: [
        { type: 'stats', items: [['Monthly', '$1,150'], ['Term', '36 months'], ['Hours / year', '500 max']] },
        { type: 'list', title: 'What it costs', items: [
          '$1,150 a month, due on the 1st.',
          'Late fee: 5% if a payment is more than 10 days late.',
          'More than 500 engine hours a year costs $45 for each extra hour.',
        ] },
        { type: 'list', title: 'Dates and deadlines', items: [
          'The lease runs 36 months from the day the tractor is delivered.',
          '!!To end the lease early, give 30 days’ notice and pay one month’s rent.',
        ] },
        { type: 'list', title: 'Watch out for', items: [
          'You must carry physical damage insurance that names the leasing company as loss payee.',
        ] },
      ],
    },
    why: 'Section 9.4 says 90 days’ notice and three months’ rent. Getting this one wrong could cost you thousands if you count on ending the lease early.',
    fix: 'To end the lease early, give 90 days’ written notice and pay three months’ rent.',
    review: 'The owner reads the actual section behind anything about money or deadlines, and asks the dealer or a lawyer when unsure.',
  },
  {
    id: 'voice-ticket',
    group: 'read',
    business: 'HVAC',
    title: 'Voice memo → service ticket',
    inputLabel: 'Voice memo recorded in the truck',
    input: {
      style: 'memo',
      seconds: 38,
      lines: [
        '“Okay, Miller house, the no-cool call. Capacitor on the condenser was shot, put in a 45/5 dual run. Contactor was pitted too, swapped it. Added about 2 pounds of 410A.',
        'She wants a price on a smart thermostat. And I need to come back Thursday and check the drain line, it’s slow.”',
      ],
    },
    working: 'Listening to the memo',
    outputLabel: 'AI service ticket',
    output: {
      kind: 'blocks',
      blocks: [{
        type: 'ticket',
        title: '{biz} · Service Ticket',
        meta: [['Ticket', '#4127'], ['Customer', 'Miller residence'], ['Call type', 'No cooling'], ['Source', 'Tech voice memo']],
        sections: [
          { title: 'Work performed', rows: [['Condenser', 'Replaced dual run capacitor (45/5 µF)'], ['Condenser', 'Replaced pitted contactor']] },
          { title: 'Materials used', rows: [['Dual run capacitor, 45/5 µF', 'Qty 1'], ['Contactor', 'Qty 1'], ['!!R-410A refrigerant', '4 lbs']] },
          { title: 'Follow-up', rows: [['Quote', 'Smart thermostat for customer'], ['Return visit', 'Thursday: check slow drain line']] },
        ],
      }],
    },
    why: 'The tech said about 2 pounds. Doubling the refrigerant on the ticket means a wrong bill and wrong service records.',
    fix: 'R-410A refrigerant · about 2 lbs',
    review: 'The tech reads the ticket before it goes to billing. It takes 20 seconds instead of 10 minutes of typing.',
  },
  {
    id: 'whiteboard',
    group: 'read',
    business: 'Caterer',
    title: 'Whiteboard order → typed order sheet',
    inputLabel: 'Photo of the order on the kitchen whiteboard',
    input: {
      style: 'handwritten',
      lines: [
        'FRI fish fry, 120 plates',
        'catfish – 60 lb',
        'fries – 3 cs',
        'hushpuppy mix – 4 bags',
        'slaw – 5 gal',
        'sweet tea – 10 gal',
        'PICKUP 4:30',
      ],
    },
    working: 'Reading handwriting',
    outputLabel: 'AI order sheet',
    output: {
      kind: 'blocks',
      blocks: [
        { type: 'stats', items: [['Event', 'Friday fish fry'], ['Plates', '120'], ['Pickup', 'Fri 4:30 p.m.']] },
        {
          type: 'table',
          columns: ['Item', 'Qty', 'Unit'],
          rows: [
            ['Catfish fillets', '60', 'lb'],
            ['Fries', '3', 'cases'],
            ['!!Hushpuppy mix', '9', 'bags'],
            ['Coleslaw', '5', 'gallons'],
            ['Sweet tea', '10', 'gallons'],
          ],
        },
      ],
    },
    why: 'The board says 4 bags. The AI read a quick handwritten 4 as a 9, which means five extra bags on the supply order.',
    fix: 'Hushpuppy mix · 4 · bags',
    review: 'Whoever wrote the board glances over the typed sheet before the supply order goes in.',
  },

  // ───────────── Help me decide ─────────────
  {
    id: 'sales',
    group: 'analyze',
    business: 'Restaurant',
    title: 'Weekly sales → what’s selling',
    inputLabel: 'This week’s sales export',
    input: {
      style: 'table',
      columns: ['Item', 'Sold', 'Revenue'],
      rows: [
        ['Catfish plate', '142', '$1,988'],
        ['Shrimp po-boy', '96', '$1,152'],
        ['Boudin balls', '210', '$840'],
        ['Burger', '58', '$580'],
        ['Gumbo bowl', '64', '$576'],
        ['Side salad', '12', '$120'],
      ],
    },
    working: 'Crunching the numbers',
    outputLabel: 'AI sales summary',
    output: {
      kind: 'blocks',
      blocks: [
        { type: 'stats', items: [['Revenue', '$5,256'], ['Items sold', '582'], ['Top earner', 'Catfish plate']] },
        { type: 'bars', title: 'Revenue this week', prefix: '$', data: [['Catfish plate', 1988], ['Shrimp po-boy', 1152], ['Boudin balls', 840], ['Burger', 580], ['Gumbo bowl', 576], ['Side salad', 120]] },
        { type: 'list', title: 'What the numbers say', items: [
          'Catfish plates brought in the most money: $1,988, about 38% of the week’s $5,256.',
          'Boudin balls sold the most (210), but at about $4 each they’re a smaller share of revenue.',
          '!!Shrimp po-boys made up about half of all sales.',
          'Only 12 side salads sold all week. Worth a look at the recipe, price or whether to keep it.',
        ] },
      ],
    },
    why: 'Po-boys were $1,152 of $5,256, about 22%, not half. The chart right above shows it. A confident wrong percentage can push you toward the wrong menu decision.',
    fix: 'Shrimp po-boys were about 22% of sales, second only to catfish plates.',
    review: 'The owner checks any number that will drive a decision against the sales report itself.',
  },
  {
    id: 'reviews',
    group: 'analyze',
    business: 'Auto repair',
    title: 'Online reviews → what customers say',
    inputLabel: 'Your online reviews',
    input: {
      style: 'reviews',
      summary: '4.3 average · 48 reviews (6 shown)',
      reviews: [
        { stars: 5, name: 'Darrell T.', text: 'Honest. Told me I didn’t need brakes yet when another shop said I did.' },
        { stars: 4, name: 'Kim B.', text: 'Fair prices, but my truck was ready 2 hours after they said.' },
        { stars: 5, name: 'Marcus W.', text: 'Explained everything in plain words. No runaround.' },
        { stars: 2, name: 'Jo L.', text: 'Phone rings and rings. Had to drive over to ask a question.' },
        { stars: 5, name: 'Ray P.', text: 'Fixed my wife’s car same day. Good people.' },
        { stars: 3, name: 'Tina S.', text: 'Good work, but it took longer than quoted again.' },
      ],
    },
    working: 'Reading all 48 reviews',
    outputLabel: 'AI review summary',
    output: {
      kind: 'blocks',
      blocks: [
        { type: 'list', title: 'What people love', items: [
          'Honest advice, even when it means less work for the shop.',
          'Clear explanations in plain words.',
          'Quick turnaround on simple repairs.',
        ] },
        { type: 'list', title: 'What to fix', items: [
          'Jobs often run past the quoted pickup time.',
          'Hard to reach by phone.',
          '!!Several customers say your prices are too high.',
        ] },
      ],
    },
    why: 'Nobody complained about price. Reviews actually call your prices fair. AI can invent a complaint that sounds typical for an auto shop.',
    fix: 'Prices come up as a strength: customers describe them as fair.',
    review: 'The owner reads a sample of the actual reviews behind each theme before acting on it.',
  },
  {
    id: 'quotes',
    group: 'analyze',
    business: 'Row-crop farm',
    title: 'Compare 3 fertilizer quotes',
    inputLabel: 'Three quotes for 40 tons',
    input: {
      style: 'cards',
      cards: [
        { title: 'Vendor A', tag: 'Quote', lines: ['$612 / ton', 'Delivery: included', 'Terms: Net 30'] },
        { title: 'Vendor B', tag: 'Quote', lines: ['$595 / ton', 'Delivery: $650 flat fee', 'Terms: Net 30'] },
        { title: 'Vendor C', tag: 'Quote', lines: ['$605 / ton', 'Delivery: included', 'Terms: Pay on order'] },
      ],
    },
    working: 'Comparing quotes',
    outputLabel: 'AI side-by-side',
    output: {
      kind: 'blocks',
      blocks: [{
        type: 'table',
        title: 'True cost for 40 tons',
        columns: ['Vendor', 'Product', 'Delivery', 'True total', 'Terms'],
        rows: [
          ['Vendor A', '$24,480', 'Included', '$24,480', 'Net 30'],
          ['!!Vendor B', '$23,800', 'Included', '$23,800', 'Net 30 · lowest'],
          ['Vendor C', '$24,200', 'Included', '$24,200', 'Pay on order'],
        ],
      }],
    },
    why: 'Vendor B charges a $650 delivery fee, so its true total is $24,450. Vendor C is actually lowest at $24,200, but wants payment up front.',
    fix: 'Vendor B · $23,800 + $650 delivery · True total $24,450 · Net 30',
    review: 'The owner checks every fee line on the original quotes before calling a vendor.',
  },
  {
    id: 'reorder',
    group: 'analyze',
    business: 'Sporting goods',
    title: 'Reorder before duck season',
    inputLabel: 'Last November’s sales vs. stock on hand',
    input: {
      style: 'table',
      columns: ['Item', 'Sold last Nov', 'On hand', 'Lead time'],
      rows: [
        ['12 ga steel shot (box)', '240', '60', '3 weeks'],
        ['Chest waders', '35', '10', '4 weeks'],
        ['Hand warmers (pair)', '400', '150', '1 week'],
        ['Decoy cord kit', '80', '45', '2 weeks'],
      ],
    },
    working: 'Planning reorders',
    outputLabel: 'AI reorder plan',
    output: {
      kind: 'blocks',
      blocks: [{
        type: 'table',
        title: 'Order to cover a November like last year',
        columns: ['Item', 'Order', 'Order by', 'Lead time'],
        rows: [
          ['Steel shot (12 ga)', '180 boxes', 'Mid-October', '3 weeks'],
          ['!!Chest waders', '25 pairs', 'Mid-November (opener)', '4 weeks'],
          ['Hand warmers', '250 pairs', 'Late October', '1 week'],
          ['Decoy cord kits', '35 kits', 'Mid-October', '2 weeks'],
        ],
      }],
    },
    why: 'Waders take 4 weeks to arrive. Ordering at the opener means they show up after your busiest weeks are over.',
    fix: 'Chest waders · 25 pairs · Early October · 4 weeks',
    review: 'The buyer checks lead times with each supplier before placing orders.',
  },

  // ───────────── Make it for me ─────────────
  {
    id: 'gumbo',
    group: 'create',
    business: 'Church kitchen & catering',
    title: 'Scale a gumbo recipe for 60 + cost per plate',
    inputLabel: 'Grandma’s recipe card + last week’s prices',
    input: {
      style: 'recipe',
      title: 'Chicken & Sausage Gumbo',
      subtitle: 'Serves 10',
      lines: [
        '2 lb chicken thighs ($1.99/lb)',
        '1 lb andouille ($4.99/lb)',
        '1 cup flour + 1 cup oil for the roux',
        '2 onions, 1 bell pepper, 3 celery ribs',
        '2 qt stock (about $1.50/qt)',
        '3 cups rice',
      ],
    },
    working: 'Scaling the recipe',
    outputLabel: 'AI recipe for 60',
    output: {
      kind: 'blocks',
      blocks: [
        {
          type: 'table',
          columns: ['Ingredient', 'For 60', 'Est. cost'],
          rows: [
            ['Chicken thighs', '12 lb', '$23.88'],
            ['Andouille', '6 lb', '$29.94'],
            ['Flour + oil (roux)', '6 cups each', '$6.00'],
            ['Onions, bell pepper, celery', '12 · 6 · 18 ribs', '$19.00'],
            ['!!Stock', '12 quarts (6 gallons)', '$18.00'],
            ['Rice', '18 cups', '$6.00'],
          ],
        },
        { type: 'stats', items: [['Servings', '60'], ['Total cost', '≈ $102.82'], ['Per plate', '≈ $1.71']] },
      ],
    },
    why: '12 quarts is 3 gallons, not 6. Unit conversions are a classic AI slip, and this one could have you buying twice the stock or pulling out the wrong size pot.',
    fix: 'Stock · 12 quarts (3 gallons) · $18.00',
    review: 'The cook checks the math on anything with unit conversions before the shopping list goes out.',
  },
  {
    id: 'quiz',
    group: 'create',
    business: 'Restaurant',
    title: 'Handbook page → new-hire quiz',
    inputLabel: 'Page 12 of your employee handbook',
    input: {
      style: 'handbook',
      title: '{biz} Employee Handbook',
      section: 'Section 4 · Food Safety Basics',
      page: 12,
      rules: [
        { value: '135°F', unit: 'or hotter', label: 'Hot holding', text: 'Keep hot food on the line at 135°F or above. Check with a probe thermometer every 2 hours.', tone: 'hot' },
        { value: '41°F', unit: 'or colder', label: 'Cold holding', text: 'Keep cold food in the cooler or on ice at 41°F or below.', tone: 'cold' },
        { value: '20', unit: 'seconds', label: 'Handwashing', text: 'Wash with soap and warm water for at least 20 seconds, every time you return to the line.' },
        { value: 'Bottom', unit: 'shelf', label: 'Cooler storage', text: 'Store raw chicken on the bottom shelf, below ready-to-eat food, so nothing drips onto it.' },
        { value: '165°F', unit: 'in 2 hrs', label: 'Reheating', text: 'Reheat leftovers to 165°F within 2 hours before they go back on the line.', tone: 'hot' },
      ],
    },
    working: 'Writing the quiz',
    outputLabel: 'AI quiz, ready to print',
    output: {
      kind: 'blocks',
      blocks: [{
        type: 'quiz',
        title: 'Food Safety Basics Quiz',
        subtitle: '{biz} · New-hire training · Handbook Section 4',
        instructions: 'Circle the best answer for each question. You may not use your handbook.',
        questions: [
          { q: 'Hot food on the line must be held at what temperature?', options: ['115°F', '125°F', '135°F or above', '145°F'] },
          { q: '!!Cold food must be kept at or below what temperature?', options: ['32°F', '45°F', '50°F', '60°F'] },
          { q: 'How long should you wash your hands with soap and warm water?', options: ['5 seconds', '10 seconds', 'At least 20 seconds', 'Until they look clean'] },
          { q: 'Where should raw chicken be stored in the cooler?', options: ['Top shelf', 'Middle shelf, next to the salads', 'Bottom shelf, below ready-to-eat food', 'Wherever there’s room'] },
          { q: 'Leftovers must be reheated to what temperature, and how fast?', options: ['135°F within 4 hours', '165°F within 2 hours', '145°F within 1 hour', '155°F within 3 hours'] },
        ],
        footer: 'Answer key printed separately for the manager.',
      }],
    },
    why: 'Your handbook says 41°F or below, but 41°F isn’t one of the choices. New hires will pick the closest answer, 45°F, and learn the wrong rule, which is exactly what an inspector would catch.',
    fix: '2. Cold food must be kept at or below what temperature? A) 32°F  B) 41°F  C) 50°F  D) 60°F',
    review: 'The manager takes the quiz with the handbook open before it’s handed out, and keeps the answer key separate.',
  },
  {
    id: 'schedule',
    group: 'create',
    business: 'Lawn care',
    title: 'Jobs list → weekly crew board',
    inputLabel: 'This week’s jobs',
    input: {
      style: 'notes',
      lines: [
        '2 crews (A and B). Crew B is OFF Wednesday.',
        'Rayville: 8 yards. Delhi: 5 yards. Mangham: 3 yards.',
        'Monroe office park: a full day for one crew.',
        'Rayville church grounds: half day.',
        'Keep Wednesday open for rain delays if we can.',
      ],
    },
    working: 'Building the schedule',
    outputLabel: 'AI crew board',
    output: {
      kind: 'blocks',
      blocks: [{
        type: 'week',
        title: '{biz} · This week',
        days: [
          { day: 'Monday', slots: [['Crew A', 'Rayville · 8 yards'], ['Crew B', 'Delhi · 5 yards']] },
          { day: 'Tuesday', slots: [['Crew A', 'Monroe office park · all day'], ['Crew B', 'Mangham · 3 yards']] },
          { day: '!!Wednesday', slots: [['Crew A', 'Open for rain delays'], ['Crew B', 'Rayville church grounds · half day']] },
        ],
      }],
    },
    why: 'Crew B is off Wednesday. The board looks tidy, but it books a crew that won’t be there.',
    fix: 'Wednesday · Crew A: Rayville church grounds (half day), then open for rain delays · Crew B: off',
    review: 'The crew lead checks days off and drive times before the board is posted.',
  },
  {
    id: 'translate',
    group: 'create',
    business: 'Roofing',
    title: 'Crew safety rules in Spanish',
    inputLabel: 'Site rules in English',
    input: {
      style: 'notes',
      lines: [
        'Wear your harness on the roof at all times.',
        'Drink water every 30 minutes.',
        'Do not use the ladder near power lines.',
        'Report any injury to the foreman right away.',
      ],
    },
    working: 'Translating',
    outputLabel: 'AI bilingual site sign',
    output: {
      kind: 'blocks',
      blocks: [{
        type: 'sign',
        title: 'Site Safety Rules',
        subtitle: 'Reglas de seguridad en la obra',
        rules: [
          ['Wear your harness on the roof at all times.', 'Use el arnés en el techo en todo momento.'],
          ['Drink water every 30 minutes.', 'Tome agua cada 30 minutos.'],
          ['!!Do not use the ladder near power lines.', 'Use la escalera cerca de los cables eléctricos.'],
          ['Report any injury to the foreman right away.', 'Reporte cualquier lesión al capataz de inmediato.'],
        ],
      }],
    },
    why: 'The Spanish dropped the “no.” It now says “Use the ladder near power lines,” which flips a safety rule.',
    fix: 'No use la escalera cerca de los cables eléctricos.',
    review: 'A bilingual crew lead reads any safety instruction before it’s posted or handed out.',
  },

  // ───────────── Write it for me ─────────────
  {
    id: 'duck-booking',
    group: 'write',
    business: 'Hunting guide',
    title: 'Text reply to a duck hunt booking',
    inputLabel: 'The owner’s quick notes',
    input: { style: 'notes', lines: ['Group of 4 texted about Jan 10–11.', 'We have the 10th open, 11th is booked.', 'Blind hunt, meet at the landing 4:30 am.', 'Bring waders, warm layers, shotgun, steel shot.', 'Everyone needs their own license + duck stamps.'] },
    working: 'AI drafting',
    outputLabel: 'AI text message',
    output: {
      kind: 'message',
      channel: { type: 'text', to: 'Hunting party (4)' },
      tones: {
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
    },
    why: 'That’s wrong, and it could get your customers fined. The notes say everyone needs their own license and duck stamps. AI tools sometimes state rules confidently without knowing them.',
    fix: 'Each hunter needs their own Louisiana hunting license and duck stamps. We’ll send a checklist with the LDWF link.',
    review: 'The guide checks open dates, group size and current LDWF license and season rules before replying.',
  },
  {
    id: 'hvac-callback',
    group: 'write',
    business: 'HVAC',
    title: 'Heat-wave text to no-cool callers',
    inputLabel: 'The owner’s quick notes',
    input: { style: 'notes', lines: ['40+ no-cool calls since Saturday.', 'Booking 2–3 days out.', 'Elderly or medical needs go first: tell us when you call.', 'Ask them to check the breaker and change the filter first.', 'Weekend after-hours fee applies.'] },
    working: 'AI drafting',
    outputLabel: 'AI text message',
    output: {
      kind: 'message',
      channel: { type: 'text', to: 'Customers waiting on a visit' },
      tones: {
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
    },
    why: 'The AI promised same-day service. The notes say you’re booking 2–3 days out, and a broken promise in a heat wave loses a customer.',
    fix: 'We’re currently scheduling visits 2–3 days out, and we’ll call when your technician is on the way.',
    review: 'The office checks the real schedule and the after-hours fee before replying.',
  },
  {
    id: 'crawfish-post',
    group: 'write',
    business: 'Restaurant',
    title: 'Crawfish season social post',
    inputLabel: 'The owner’s quick notes',
    input: { style: 'notes', lines: ['Boiling Fri + Sat, 4–8.', 'Market price: call for today’s price.', 'Sides: corn, potatoes, sausage.', 'Dine in or to go.', 'We sold out by 7 last Saturday.'] },
    working: 'AI drafting',
    outputLabel: 'AI social post',
    output: {
      kind: 'message',
      channel: { type: 'post' },
      tones: {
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
    },
    why: 'The AI made up a price. The notes say market price, and prices change week to week. A posted price you can’t honor means unhappy customers at the counter.',
    fix: 'Market price. Call us for today’s price.',
    review: 'The manager checks this week’s price, hours and the sides list, and that the post sounds like you.',
  },
  {
    id: 'roof-followup',
    group: 'write',
    business: 'Roofing',
    title: 'Storm inspection follow-up email',
    inputLabel: 'The owner’s quick notes',
    input: { style: 'notes', lines: ['Inspected after last week’s hail.', 'Lifted shingles on the north side, 2 cracked vent boots. Photos attached.', 'Recommend repair, not a full replacement.', 'Customer asked about insurance. We don’t decide coverage.'] },
    working: 'AI drafting',
    outputLabel: 'AI email',
    output: {
      kind: 'message',
      channel: { type: 'email', to: 'Homeowner', subject: 'Your roof inspection results' },
      tones: {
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
    },
    why: 'Only the insurance company decides coverage, and the notes recommend a repair, not a new roof. This line could set up a dispute or worse.',
    fix: 'Your insurance company decides what’s covered. We’re happy to share these photos with your adjuster.',
    review: 'The estimator checks the findings and photos, and makes sure nothing in the message promises coverage.',
  },
];
