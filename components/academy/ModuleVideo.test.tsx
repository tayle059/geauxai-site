import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ModuleVideo from './ModuleVideo';

afterEach(() => cleanup());

describe('ModuleVideo', () => {
  it('plays the module video from the academy’s own, access-checked address', () => {
    render(<ModuleVideo courseSlug="ai-basics" file="module-1-intro.mp4" moduleTitle="Getting started" />);
    const video = screen.getByLabelText('Module introduction: Getting started');
    expect(video.tagName).toBe('VIDEO');
    expect(video.getAttribute('src')).toBe('/learn/ai-basics/video/module-1-intro.mp4');
    expect(video.hasAttribute('controls')).toBe(true);
    expect(video.getAttribute('preload')).toBe('metadata');
    expect(video.getAttribute('controlslist')).toBe('nodownload');
  });
});
