import type { Course } from '@/lib/learn/types';

// Sample course: draft, so only admins ever see it. It exists to exercise the lesson player and the exam.
export const aiBasicsSample: Course = {
  slug: 'ai-basics-sample',
  title: 'AI Basics for Small Business (Sample)',
  subtitle: 'A first look at everyday AI tools, in plain language.',
  summary:
    'Learn what AI writing assistants do well, how to ask for what you actually want, how to check the result, and how to keep customer information private. Examples come from small businesses across Northeast Louisiana.',
  level: 'Beginner',
  hours: 1,
  priceCents: 4900,
  skills: [
    'Tell which jobs an AI assistant suits',
    'Write a clear, specific request',
    'Check AI drafts before they reach a customer',
    'Keep customer information out of AI tools',
  ],
  draft: true,
  examSize: 5,
  modules: [
    {
      slug: 'getting-started',
      title: 'Getting started with AI',
      recap: [
        'AI assistants are best at drafts, rewording, and summaries that a person reviews.',
        'They can sound sure while being wrong about prices, dates, and policies.',
        'A good request names the audience, the job, the facts to use, and the tone.',
      ],
      lessons: [
        {
          slug: 'what-ai-does',
          title: 'What AI Is Good At, and Where It Slips',
          minutes: 8,
          file: 'content/courses/ai-basics-sample/lessons/what-ai-does.mdx',
          load: () => import('./lessons/what-ai-does.mdx'),
        },
        {
          slug: 'writing-clear-requests',
          title: 'Writing a Clear Request',
          minutes: 10,
          file: 'content/courses/ai-basics-sample/lessons/writing-clear-requests.mdx',
          load: () => import('./lessons/writing-clear-requests.mdx'),
        },
      ],
    },
    {
      slug: 'using-it-safely',
      title: 'Using AI safely',
      recap: [
        'Check facts, promises, fit, and gaps before anything goes out under your name.',
        'Ask a qualified person about legal, tax, and safety questions.',
        'Keep names, health details, and account numbers out of AI tools; use stand-ins instead.',
      ],
      lessons: [
        {
          slug: 'check-the-work',
          title: "Checking AI's Work Before You Use It",
          minutes: 9,
          file: 'content/courses/ai-basics-sample/lessons/check-the-work.mdx',
          load: () => import('./lessons/check-the-work.mdx'),
        },
        {
          slug: 'protect-customer-info',
          title: 'Keeping Customer Information Safe',
          minutes: 8,
          file: 'content/courses/ai-basics-sample/lessons/protect-customer-info.mdx',
          load: () => import('./lessons/protect-customer-info.mdx'),
        },
      ],
    },
  ],
};
