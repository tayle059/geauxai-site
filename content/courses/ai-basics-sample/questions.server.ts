import 'server-only';
import type { Question } from '@/lib/learn/types';

// Sample question bank (15 questions for an exam of 5). `topic` is the title of the lesson being tested.
const L1 = 'What AI Is Good At, and Where It Slips';
const L2 = 'Writing a Clear Request';
const L3 = "Checking AI's Work Before You Use It";
const L4 = 'Keeping Customer Information Safe';

export const questions: Question[] = [
  {
    id: 'basics-01',
    topic: L1,
    prompt: 'Which job is an AI writing assistant best suited to?',
    options: [
      'Quoting the exact price of a special-order item',
      'Drafting a reply that a person will read before sending',
      'Confirming a customer is in good standing',
      'Deciding whether to extend credit',
    ],
    correct: 1,
  },
  {
    id: 'basics-02',
    topic: L1,
    prompt: 'Why can an AI assistant state a wrong store hour or price with confidence?',
    options: [
      'It generates likely wording and does not know your business unless you tell it',
      'It is deliberately trying to mislead',
      'It always looks up live data and the data was wrong',
    ],
    correct: 0,
  },
  {
    id: 'basics-03',
    topic: L1,
    scenario:
      'Delta Hardware in Monroe wants help with three tasks: a shelf-tag description from supplier notes, a weekly flyer rewrite, and a final decision on which supplier to drop.',
    prompt: 'Which task should stay with a person?',
    options: [
      'The shelf-tag description',
      'The flyer rewrite',
      'The decision about which supplier to drop',
      'All three can be fully automated',
    ],
    correct: 2,
  },
  {
    id: 'basics-04',
    topic: L1,
    prompt: 'What does a reasonable rule of thumb for small businesses look like?',
    options: [
      'Let the assistant handle facts and promises, and have people review the wording',
      'Avoid it entirely until it is perfect',
      'Use it for drafts you can check, and keep a person in charge of facts, prices, and promises',
    ],
    correct: 2,
  },
  {
    id: 'basics-05',
    topic: L2,
    prompt: 'Which request is most likely to produce a useful first draft?',
    options: [
      'Write something for my bakery',
      'Write a post about cakes',
      'Write a three-sentence Facebook post for our West Monroe customers. Pre-orders open Monday, pickup only. Keep it friendly and plain.',
      'Make a great post, as good as you can',
    ],
    correct: 2,
  },
  {
    id: 'basics-06',
    topic: L2,
    prompt: 'Why should you supply the facts yourself in a request?',
    options: [
      'It keeps the assistant from inventing details such as dates and prices',
      'It makes the assistant work faster',
      'Facts are required by the software',
    ],
    correct: 0,
  },
  {
    id: 'basics-07',
    topic: L2,
    prompt: 'The first draft is close but a little long. What is a good next step?',
    options: [
      'Start over with a brand-new conversation',
      'Accept it as is',
      'Paste in a much longer request',
      'Ask for one specific change, such as making it shorter',
    ],
    correct: 3,
  },
  {
    id: 'basics-08',
    topic: L2,
    prompt: 'Which of these is a useful instruction to include in a request?',
    options: [
      'Do not mention prices',
      'Be more intelligent',
      'Guess any details you are missing',
    ],
    correct: 0,
  },
  {
    id: 'basics-09',
    topic: L3,
    scenario:
      "Ouachita Lawn Care's draft seasonal letter says every customer is guaranteed a visit within 24 hours. The business has never offered that.",
    prompt: 'What should the owner do?',
    options: [
      'Remove it or replace it with what the business really offers',
      'Keep it, since customers will like it',
      'Ask the assistant to confirm it is accurate',
      'Send it and see whether anyone complains',
    ],
    correct: 0,
  },
  {
    id: 'basics-10',
    topic: L3,
    prompt: 'Which set of questions makes a good review of an AI draft?',
    options: [
      'Is it long enough, and does it use formal words?',
      'Did the assistant say it was sure?',
      'Are the facts right, are any promises ones we can keep, does it fit us, and is anything missing?',
    ],
    correct: 2,
  },
  {
    id: 'basics-11',
    topic: L3,
    prompt: 'The draft states a delivery date you never gave the assistant. How should you treat it?',
    options: [
      'As a flag to check or remove',
      'As reliable, because it sounds specific',
      'As the assistant knowing your supplier schedule',
      'As something to leave in and fix only if a customer asks',
    ],
    correct: 0,
  },
  {
    id: 'basics-12',
    topic: L3,
    prompt: 'For a warranty or a contract, how should an assistant be used?',
    options: [
      'As the final word',
      'Not at all, under any circumstances',
      'To help draft questions, with a qualified person making the call',
    ],
    correct: 2,
  },
  {
    id: 'basics-13',
    topic: L4,
    prompt: 'Which item should never be pasted into a general AI chat tool?',
    options: [
      'A patient name, phone number, and treatment details',
      'A draft announcement of new business hours',
      'A generic description of a product you sell',
    ],
    correct: 0,
  },
  {
    id: 'basics-14',
    topic: L4,
    scenario:
      'Twin City Dental in Monroe wants help writing appointment reminders and has a spreadsheet of patient names and numbers.',
    prompt: 'What is a safer way to get the help?',
    options: [
      'Paste the whole spreadsheet in for convenience',
      'Paste in only the phone numbers',
      'Paste in the names but leave out the numbers',
      'Write the reminder once with placeholders such as NAME and DATE, and fill in details in the scheduling system',
    ],
    correct: 3,
  },
  {
    id: 'basics-15',
    topic: L4,
    prompt: 'What is a good way to describe a customer situation without exposing the customer?',
    options: [
      'Use the customer\'s full name, since the assistant will not remember',
      'Attach the customer\'s file',
      'Describe it with stand-ins, such as "a customer in Ruston asked about a refund after thirty days"',
    ],
    correct: 2,
  },
];
