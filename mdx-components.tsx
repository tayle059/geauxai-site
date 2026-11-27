import type { MDXComponents } from 'mdx/types';
import {
  BeforeAfter,
  ChoosePath,
  ModuleRecap,
  PromptBuilder,
  PutInOrder,
  QuickCheck,
  SpotTheMistake,
  TryAtWork,
} from '@/components/academy/kit';

// The interactive lesson kit: these tags are usable in any course's MDX lessons without imports.
export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    SpotTheMistake,
    ChoosePath,
    PromptBuilder,
    PutInOrder,
    BeforeAfter,
    QuickCheck,
    TryAtWork,
    ModuleRecap,
    ...components,
  };
}
