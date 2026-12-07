import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import dayjs from 'dayjs';
import { useDateList } from '@/hooks';
import { useDateNavigation } from '@/hooks/useDateNavigation/useDateNavigation';
import { DateFormat } from '@/types/date';
import { ProductID } from '@/types/product';
import DatePagination from './DatePagination';

vi.mock('@/hooks', () => ({
  useDateList: vi.fn(),
}));

vi.mock('@/hooks/useDateNavigation/useDateNavigation', () => ({
  useDateNavigation: vi.fn(),
}));

const navigation = {
  currentDate: dayjs('2026-11-24 11:00'),
  updateDate: vi.fn(),
  goToPrevious: vi.fn(),
  goToNext: vi.fn(),
  canGoPrevious: true,
  canGoNext: true,
};

const renderAt = (url: string, productId: ProductID = 'tidalCurrents-spd') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <DatePagination productId={productId} dateFormat={DateFormat.MINUTE} mode="list" />
    </MemoryRouter>,
  );

const mockDateList = (dates: string[]) =>
  vi.mocked(useDateList).mockReturnValue({
    isLoading: false,
    dateList: dates.map((date) => ({ date })),
  } as unknown as ReturnType<typeof useDateList>);

describe('DatePagination', () => {
  beforeEach(() => {
    vi.mocked(useDateNavigation).mockReturnValue({
      navigationMode: 'dateList',
      dateListNavigation: navigation,
      dateRangeNavigation: navigation,
    } as unknown as ReturnType<typeof useDateNavigation>);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 0, 5));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows only the current year on the national Tidal Currents map', () => {
    mockDateList([]);

    renderAt('/product/tidal-currents/speed?region=Aust');

    expect(screen.getByTestId('selected-date')).toHaveTextContent(/^2027$/);
    expect(screen.getByTestId('date-previous-button')).toBeDisabled();
    expect(screen.getByTestId('date-next-button')).toBeDisabled();
  });

  it('shows the selected date on a regional Tidal Currents map', () => {
    mockDateList(['202611241100', '202611241200']);

    renderAt('/product/tidal-currents/speed?region=Bass&date=202611241100');

    expect(screen.getByTestId('selected-date')).toHaveTextContent('24 Nov 2026 11:00');
    expect(screen.getByTestId('date-next-button')).toBeEnabled();
  });

  it('shows the selected date when a Tidal Currents point is chosen on the national map', () => {
    mockDateList(['202611']);

    renderAt('/product/tidal-currents/speed?region=Aust&point=IMOS_BMP070&date=202611');

    expect(screen.getByTestId('selected-date')).toHaveTextContent('24 Nov 2026 11:00');
  });
});
