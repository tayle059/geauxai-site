import type { ComponentType } from 'react';

export type CourseLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type LessonRef = {
  slug: string;
  title: string;
  minutes: number;
  /** Project-root-relative path to the lesson's .mdx source (read by the content validator). */
  file: string;
  load: () => Promise<{ default: ComponentType }>;
};

export type Module = {
  slug: string;
  title: string;
  /** File name of the module introduction video in private-videos/<course slug>/, e.g. "module-1-intro.mp4". */
  video?: string;
  /** Three short takeaways shown after the module's lessons. */
  recap: string[];
  lessons: LessonRef[];
};

export type Course = {
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  level: CourseLevel;
  hours: number;
  priceCents: number;
  skills: string[];
  /** Drafts are only ever visible to admins, even after launch. */
  draft: boolean;
  /** How many questions each final-exam attempt draws from the bank. */
  examSize: number;
  modules: Module[];
};

/** Question with its answer key. Only server-only modules may import these. */
export type Question = {
  id: string;
  /** Title of the lesson this question tests; shown as "topics to review" after a failed attempt. */
  topic: string;
  prompt: string;
  scenario?: string;
  options: string[];
  correct: number;
};

/** Interactive lesson components (implemented by the lesson kit); every lesson uses at least two. */
export const KIT_COMPONENTS: string[] = [
  'SpotTheMistake',
  'ChoosePath',
  'PromptBuilder',
  'PutInOrder',
  'BeforeAfter',
  'QuickCheck',
  'TryAtWork',
];
