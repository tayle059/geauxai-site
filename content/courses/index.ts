import type { Course } from '@/lib/learn/types';
import { aiBasicsSample } from './ai-basics-sample/course';

// Public registry. Never import a questions module from here: answer keys stay server-only.
export const courses: Course[] = [aiBasicsSample];
