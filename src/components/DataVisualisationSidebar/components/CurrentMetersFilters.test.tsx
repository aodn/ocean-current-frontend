import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { MemoryRouter, useLocation } from 'react-router';
import { resetCurrentMetersStore } from '@/stores/current-meters-store/currentMeters';
import { findLeafFlatProductById } from '@/utils/product-utils/product';
import { CurrentMetersSubProductsKey } from '@/constants/currentMeters';
import { SubProduct } from '@/types/product';
import CurrentMetersFilters from './CurrentMetersFilters';

const LocationSearch = () => <div data-testid="location-search">{useLocation().search}</div>;

const renderFilters = (search: string) =>
  render(
    <MemoryRouter initialEntries={[`/product/current-meters/moored-instrument-array${search}`]}>
      <CurrentMetersFilters
        subProduct={findLeafFlatProductById(CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY) as SubProduct}
      />
      <LocationSearch />
    </MemoryRouter>,
  );

const searchParams = () => new URLSearchParams(screen.getByTestId('location-search').textContent ?? '');

describe('CurrentMetersFilters — deployment calendar', () => {
  beforeEach(() => resetCurrentMetersStore());

  it('opens and closes the calendar through the URL, keeping the other params', async () => {
    renderFilters('?depth=1&property=vmean&region=01_Aust&date=0000');

    await userEvent.click(await screen.findByRole('button', { name: 'Show deployment calendar' }));

    expect(searchParams().get('view')).toBe('calendar');
    expect(searchParams().get('property')).toBe('vmean');
    expect(screen.queryByText('Depth Layer')).not.toBeInTheDocument();
    expect(screen.queryByText('Property')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Hide deployment calendar' }));

    expect(searchParams().has('view')).toBe(false);
    expect(searchParams().get('property')).toBe('vmean');
  });

  it('opens the calendar on "All time", since the calendar has no year', async () => {
    renderFilters('?depth=1&property=vmean&region=01_Aust&date=2024');

    await userEvent.click(await screen.findByRole('button', { name: 'Show deployment calendar' }));

    expect(searchParams().get('view')).toBe('calendar');
    expect(searchParams().get('date')).toBe('0000');
  });

  it('leaves the calendar when a deployment plot is selected', async () => {
    renderFilters('?depth=1&property=vrms&region=01_Aust&date=0000&view=calendar');

    expect(await screen.findByRole('button', { name: 'Hide deployment calendar' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const [, deploymentPlotToggle] = screen.getAllByRole('button', { expanded: false });
    await userEvent.click(deploymentPlotToggle);
    await userEvent.click(within(screen.getByTestId('dropdown-menu')).getByText('CH100'));

    expect(searchParams().get('deploymentPlot')).toBe('CH100');
    expect(searchParams().has('view')).toBe(false);
    expect(screen.getByRole('button', { name: 'Show deployment calendar' })).toBeInTheDocument();
  });
});
