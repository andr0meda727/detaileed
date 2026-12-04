import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Logo, LogoMark } from '../../src/components/Logo';
import { logoMarkSvg } from '../../src/components/logoMark';

describe('Logo', () => {
  it('shows the mark and the wordmark under one accessible name', () => {
    render(<Logo />);
    const logo = screen.getByRole('img', { name: 'Detaileed' });
    expect(logo).toHaveTextContent('detaileed');
    expect(logo.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('draws the mark as strokes in currentColor', () => {
    const { container } = render(<Logo variant="mark" size={32} />);
    const svg = screen.getByRole('img', { name: 'Detaileed' });
    expect(svg).toHaveAttribute('width', '32');
    expect(container.querySelector('svg > g')).toHaveAttribute('stroke', 'currentColor');
    expect(container.querySelectorAll('path')).toHaveLength(2);
  });

  it('leaves out the innermost turn on a small mark', () => {
    const { container } = render(<LogoMark size={16} />);
    expect(container.querySelector('circle')).not.toBeNull();
    expect(container.querySelectorAll('path')).toHaveLength(1);
  });

  it('exports the mark as a standalone svg for favicons', () => {
    const svg = logoMarkSvg('currentColor');
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).toContain('stroke="currentColor"');
    expect(new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')).toBeNull();
  });
});
