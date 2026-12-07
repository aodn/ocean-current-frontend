import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from '@/configs/query';
import { fetchCurrentMetersCalendarList } from '@/services/imageList';
import { getCurrentMetersCalendarAreas } from '@/services/currentMeters';
import useCurrentMetersStore from '@/stores/current-meters-store/currentMeters';
import { imageUrlConfig } from '@/configs/image';
import {
  CurrentMetersRegion,
  CurrentMetersSubProductsKey,
  CurrentMetersSubProductsKeyType,
} from '@/constants/currentMeters';
import { currentMeterSYearOptionsData } from '@/data/current-meter/sidebarOptions';
import { setIsProductImageLoading } from '@/stores/product-store/productStore';
import DataImageWithCurrentMetersCalendar from './DataImageWithCurrentMetersCalendar';

vi.mock('@/services/imageList');
vi.mock('@/services/currentMeters');
vi.mock('@/stores/product-store/productStore', () => ({ setIsProductImageLoading: vi.fn() }));

const calendarLists: Record<string, { path: string; productId: string; region: string; files: { name: string }[] }[]> =
  {
    'currentMetersCalendar-54': [
      {
        path: '/timeseries/ANMN_P54',
        productId: 'currentMetersCalendar-54',
        region: '',
        files: ['NW_2022-25.gif', 'NW_2025-28.gif', 'SW+S_2025-28.gif', 'East_2007-10.gif', 'NRS_2025-28.gif'].map(
          (name) => ({ name }),
        ),
      },
    ],
    'currentMetersCalendar-48': [
      {
        path: '/timeseries/ANMN_P48',
        productId: 'currentMetersCalendar-48',
        region: '',
        // ANMN_P48 also holds old copies of the Shelf calendars, as on the live server.
        files: [
          'EACADCP_2018-21.gif',
          'EACADCP_2021-24.gif',
          'ITFADCP_2011-15.gif',
          'EACADV_2021-24.gif',
          'NW_2022-25.gif',
          'East_2007-10.gif',
        ].map((name) => ({ name })),
      },
    ],
  };

const calendarAreas = {
  'NW_2025-28': [
    { rect: [100, 50, 300, 60], station: 'TAN100', plotType: 'xyz', deployment: 'TAN100-2507-ADCP-103' },
    { rect: [100, 60, 300, 70], station: 'TAN100', plotType: 'zt', deployment: 'TAN100-2507-ADCP-103' },
  ],
  'NW_2022-25': [{ rect: [0, 0, 10, 10], station: 'KIM050', plotType: 'xyz', deployment: 'KIM050-2201-ADCP' }],
} as Awaited<ReturnType<typeof getCurrentMetersCalendarAreas>>;

const LocationSearch = () => {
  const { pathname, search } = useLocation();
  return (
    <>
      <output data-testid="location-pathname">{pathname}</output>
      <output data-testid="location-search">{search}</output>
    </>
  );
};

const renderCalendar = (subProductKey: CurrentMetersSubProductsKeyType) =>
  render(
    <MemoryRouter initialEntries={['/product/current-meters/shelf?view=calendar']}>
      <QueryClientProvider client={createTestQueryClient()}>
        <DataImageWithCurrentMetersCalendar subProductKey={subProductKey} />
        <LocationSearch />
      </QueryClientProvider>
    </MemoryRouter>,
  );

// jsdom doesn't load images, so give the calendar GIF its natural size and fire `load`.
const loadImage = (image: HTMLElement, width = 1000, height = 500) => {
  Object.defineProperty(image, 'naturalWidth', { value: width, configurable: true });
  Object.defineProperty(image, 'naturalHeight', { value: height, configurable: true });
  fireEvent.load(image);
};

const groupOptions = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Calendar array' }));
  return within(screen.getByTestId('dropdown-menu'))
    .getAllByRole('menuitem')
    .map((item) => item.textContent);
};

describe('DataImageWithCurrentMetersCalendar', () => {
  beforeEach(() => {
    vi.mocked(setIsProductImageLoading).mockClear();
    vi.mocked(fetchCurrentMetersCalendarList).mockImplementation((id) => Promise.resolve(calendarLists[id] ?? []));
    vi.mocked(getCurrentMetersCalendarAreas).mockResolvedValue(calendarAreas);
    useCurrentMetersStore.getState().actions.reset();
  });

  it('opens the Shelf calendar on the newest period of the first array', async () => {
    renderCalendar(CurrentMetersSubProductsKey.SHELF);

    expect(await screen.findByAltText('Deployment calendar for North West 2025-28')).toHaveAttribute(
      'src',
      `${imageUrlConfig.imageBaseUrl}/timeseries/ANMN_P54/NW_2025-28.gif`,
    );
    expect(await groupOptions()).toEqual(['North West', 'South West + South', 'East', 'National Reference Stations']);
    expect(fetchCurrentMetersCalendarList).toHaveBeenCalledWith('currentMetersCalendar-54');
    expect(fetchCurrentMetersCalendarList).not.toHaveBeenCalledWith('currentMetersCalendar-48');
  });

  it('only shows the deep ADCP arrays for Deep (ADCP)', async () => {
    renderCalendar(CurrentMetersSubProductsKey.DEEP_ADCP);

    expect(await screen.findByAltText('Deployment calendar for EAC ADCP 2021-24')).toBeInTheDocument();
    expect(await groupOptions()).toEqual(['EAC ADCP', 'ITF ADCP']);
  });

  it('switches to the newest period of the new array when the selected period is missing', async () => {
    renderCalendar(CurrentMetersSubProductsKey.SHELF);
    await screen.findByAltText('Deployment calendar for North West 2025-28');

    await userEvent.click(screen.getByRole('button', { name: 'Calendar period' }));
    await userEvent.click(within(screen.getByTestId('dropdown-menu')).getByText('2022-25'));
    expect(screen.getByAltText('Deployment calendar for North West 2022-25')).toBeInTheDocument();

    await groupOptions();
    await userEvent.click(within(screen.getByTestId('dropdown-menu')).getByText('East'));

    expect(screen.getByAltText('Deployment calendar for East 2007-10')).toHaveAttribute(
      'src',
      `${imageUrlConfig.imageBaseUrl}/timeseries/ANMN_P54/East_2007-10.gif`,
    );
  });

  it('places a button over each deployment of the shown calendar, scaled to the GIF', async () => {
    renderCalendar(CurrentMetersSubProductsKey.SHELF);
    loadImage(await screen.findByAltText('Deployment calendar for North West 2025-28'));

    const button = await screen.findByRole('button', { name: 'Open TAN100-2507-ADCP-103 velocity vector plot' });
    expect(button).toHaveStyle({ left: '10%', top: '10%', width: '20%', height: '2%' });
    expect(screen.getByRole('button', { name: 'Open TAN100-2507-ADCP-103 depth-time plot' })).toBeInTheDocument();
    // The 2022-25 areas belong to another GIF.
    expect(screen.queryByRole('button', { name: /KIM050/ })).not.toBeInTheDocument();
    expect(getCurrentMetersCalendarAreas).toHaveBeenCalledWith('/timeseries/ANMN_P54/ANMNcalendar.html');
  });

  it('reads the deep water areas from their own legacy page', async () => {
    renderCalendar(CurrentMetersSubProductsKey.DEEP_ADCP);
    await screen.findByAltText('Deployment calendar for EAC ADCP 2021-24');

    expect(getCurrentMetersCalendarAreas).toHaveBeenCalledWith('/timeseries/ANMN_P48/DWMADCPcalendar.html');
  });

  it.each([
    // Only the Moored Instrument Array has regions besides Australia.
    [CurrentMetersSubProductsKey.SHELF, CurrentMetersRegion.Aust],
    [CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY, CurrentMetersRegion.Ning],
  ])('opens the clicked deployment in %s and leaves the calendar', async (subProductKey, region) => {
    renderCalendar(subProductKey);
    loadImage(await screen.findByAltText('Deployment calendar for North West 2025-28'));

    await userEvent.click(await screen.findByRole('button', { name: 'Open TAN100-2507-ADCP-103 depth-time plot' }));

    expect(screen.getByTestId('location-pathname')).toHaveTextContent('/product/current-meters/shelf');
    const params = new URLSearchParams(screen.getByTestId('location-search').textContent!);
    expect(Object.fromEntries(params)).toEqual({
      deploymentPlot: 'TAN100',
      region,
      date: currentMeterSYearOptionsData[0].id, // all time
      deployment: 'TAN100-2507-ADCP-103',
    });
    expect(useCurrentMetersStore.getState().deploymentPlot).toBe('TAN100');
  });

  it('keeps the deployments clickable in the enlarged calendar', async () => {
    renderCalendar(CurrentMetersSubProductsKey.SHELF);
    loadImage(await screen.findByAltText('Deployment calendar for North West 2025-28'));
    await screen.findByRole('button', { name: /^Open TAN100-2507-ADCP-103 velocity/ });
    await userEvent.click(screen.getByRole('button', { name: 'Enlarge deployment calendar' }));

    const popup = screen.getByAltText('Popup').parentElement!;
    const button = within(popup).getByRole('button', { name: 'Open TAN100-2507-ADCP-103 velocity vector plot' });
    expect(button).toHaveStyle({ left: '10%', top: '10%', width: '20%', height: '2%' });
    await userEvent.click(button);

    expect(screen.getByTestId('location-search')).toHaveTextContent('deployment=TAN100-2507-ADCP-103');
  });

  it('still shows the calendar when its areas cannot be loaded', async () => {
    vi.mocked(getCurrentMetersCalendarAreas).mockRejectedValue(new Error('Network error'));
    renderCalendar(CurrentMetersSubProductsKey.SHELF);
    loadImage(await screen.findByAltText('Deployment calendar for North West 2025-28'));

    await vi.waitFor(() => expect(getCurrentMetersCalendarAreas).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: /^Open / })).not.toBeInTheDocument();
  });

  it('enlarges the calendar in a popup', async () => {
    renderCalendar(CurrentMetersSubProductsKey.SHELF);
    await screen.findByAltText('Deployment calendar for North West 2025-28');

    await userEvent.click(screen.getByRole('button', { name: 'Enlarge deployment calendar' }));

    expect(screen.getByAltText('Popup')).toHaveAttribute(
      'src',
      `${imageUrlConfig.imageBaseUrl}/timeseries/ANMN_P54/NW_2025-28.gif`,
    );
  });

  it('combines both sources for the Moored Instrument Array', async () => {
    renderCalendar(CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY);

    await screen.findByAltText('Deployment calendar for North West 2025-28');
    expect(await groupOptions()).toEqual([
      'North West',
      'South West + South',
      'East',
      'National Reference Stations',
      'EAC ADCP',
      'ITF ADCP',
      'EAC ADV',
    ]);
  });

  it('lists each Shelf period once on the Moored Instrument Array, from ANMN_P54', async () => {
    renderCalendar(CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY);
    await screen.findByAltText('Deployment calendar for North West 2025-28');

    await userEvent.click(screen.getByRole('button', { name: 'Calendar period' }));
    const periods = within(screen.getByTestId('dropdown-menu'))
      .getAllByRole('menuitem')
      .map((item) => item.textContent);
    expect(periods).toEqual(['2022-25', '2025-28']);

    await userEvent.click(within(screen.getByTestId('dropdown-menu')).getByText('2022-25'));
    expect(screen.getByAltText('Deployment calendar for North West 2022-25')).toHaveAttribute(
      'src',
      `${imageUrlConfig.imageBaseUrl}/timeseries/ANMN_P54/NW_2022-25.gif`,
    );
  });

  it('shows a message when the calendar list is empty', async () => {
    vi.mocked(fetchCurrentMetersCalendarList).mockResolvedValue([]);
    renderCalendar(CurrentMetersSubProductsKey.SOUTHERN_OCEAN);

    expect(await screen.findByText('Deployment calendar not available.')).toBeInTheDocument();
    expect(setIsProductImageLoading).toHaveBeenCalledWith(false);
  });

  it('shows a message when the calendar request fails', async () => {
    vi.mocked(fetchCurrentMetersCalendarList).mockRejectedValue(new Error('Network error'));
    renderCalendar(CurrentMetersSubProductsKey.SHELF);

    expect(await screen.findByText('Deployment calendar not available.')).toBeInTheDocument();
  });

  it('still shows the calendars that loaded when the other list fails', async () => {
    vi.mocked(fetchCurrentMetersCalendarList).mockImplementation((id) =>
      id === 'currentMetersCalendar-48'
        ? Promise.reject(new Error('Network error'))
        : Promise.resolve(calendarLists[id]),
    );
    renderCalendar(CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY);

    expect(await screen.findByAltText('Deployment calendar for North West 2025-28')).toBeInTheDocument();
    expect(await groupOptions()).toEqual(['North West', 'South West + South', 'East', 'National Reference Stations']);
  });
});
