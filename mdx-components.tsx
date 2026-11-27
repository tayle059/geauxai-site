import type { MDXComponents } from 'mdx/types';

// The interactive lesson kit registers its components here.
export function useMDXComponents(components: MDXComponents): MDXComponents {
  return { ...components };
}
