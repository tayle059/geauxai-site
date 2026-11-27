import 'server-only';
import { questions as aiBasicsSample } from '@/content/courses/ai-basics-sample/questions.server';
import type { Question } from './types';

// One question bank per course slug. Imported only from server code; the browser never sees `correct`.
const banks: Record<string, Question[]> = {
  'ai-basics-sample': aiBasicsSample,
};

export function getQuestionBank(slug: string): Question[] {
  return banks[slug] ?? [];
}
