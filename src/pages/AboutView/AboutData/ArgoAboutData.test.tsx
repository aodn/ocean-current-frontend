import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ArgoAboutData } from './ArgoAboutData';

vi.mock('@/components/DataVisualisationSidebar/components/WmoListPopup', () => ({
  default: vi.fn(({ isOpen, openInNewTab }: { isOpen: boolean; openInNewTab?: boolean }) =>
    isOpen ? <div data-testid="wmo-popup" data-open-in-new-tab={String(openInNewTab)} /> : null,
  ),
}));

describe('ArgoAboutData', () => {
  it('links CARS2009 to the CSIRO Atlas of Regional Seas in a new tab', () => {
    render(<ArgoAboutData />);

    const link = screen.getByRole('link', { name: 'CARS2009' });
    expect(link).toHaveAttribute('href', 'https://www.cmar.csiro.au/cars/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')?.split(/\s+/)).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
  });

  it('renders the [WMO numbers] button', () => {
    render(<ArgoAboutData />);
    expect(screen.getByRole('button', { name: /WMO numbers/i })).toBeInTheDocument();
  });

  it('opens the WMO popup when [WMO numbers] is clicked', () => {
    render(<ArgoAboutData />);
    expect(screen.queryByTestId('wmo-popup')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /WMO numbers/i }));
    expect(screen.getByTestId('wmo-popup')).toBeInTheDocument();
  });

  it('passes openInNewTab to the WMO popup', () => {
    render(<ArgoAboutData />);
    fireEvent.click(screen.getByRole('button', { name: /WMO numbers/i }));
    expect(screen.getByTestId('wmo-popup')).toHaveAttribute('data-open-in-new-tab', 'true');
  });
});
