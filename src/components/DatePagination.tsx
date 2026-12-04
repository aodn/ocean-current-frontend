import React from 'react';
import { useSearchParams } from 'react-router';
import dayjs from 'dayjs';
import { useDateNavigation } from '@/hooks/useDateNavigation/useDateNavigation';
import { useDateList } from '@/hooks';
import { useTidalCurrentPoint } from '@/pages/DataView/product-content/hooks/useTidalCurrentPoint';
import { DateFormat } from '@/types/date';
import { ProductID, isTidalCurrents } from '@/types/product';
import { ProductMenubarText } from '@/constants/textConstant';
import { TidalCurrentsRegion } from '@/constants/tidalCurrents';
import OceanCurrentDatePicker from './DatePicker/OceanCurrentDatePicker';
import { Loading } from './Shared';

interface DatePaginationProps {
  productId: ProductID;
  dateFormat: DateFormat;
  initialDate?: string;
  mode?: 'range' | 'list';
  showVideo?: boolean;
  isImageLoading?: boolean;
}

/**
 * DatePagination have two modes: 'range' and 'list'.
 * In 'range' mode, it allows users to select a single date within the range (start date and end date).
 * In 'list' mode, it allows users to select a single date from a list of available dates.
 */
const DatePagination: React.FC<DatePaginationProps> = ({
  productId,
  dateFormat,
  initialDate,
  mode = 'range',
  showVideo,
  isImageLoading,
}) => {
  const { isLoading, dateList, dateRange, isDateRangeEndFallback } = useDateList({ productId, mode });
  const [searchParams] = useSearchParams();
  const { isTidalCurrentsPointSelected } = useTidalCurrentPoint(productId);

  // For range mode, use DAY format
  const effectiveDateFormat = mode === 'range' ? DateFormat.DAY : dateFormat;
  const { navigationMode, dateListNavigation, dateRangeNavigation } = useDateNavigation({
    availableDates: dateList,
    dateFormat: effectiveDateFormat,
    initialDate,
    dateRange,
    isDateRangeEndFallback,
    productId,
    isDateListLoading: isLoading,
  });
  const { currentDate, updateDate, goToPrevious, goToNext, canGoPrevious, canGoNext } =
    navigationMode === 'dateList' ? dateListNavigation : dateRangeNavigation;
  // For product only with fixed date range (sst timeseries)
  const isSstTimeseries = productId === 'sixDaySst-timeseries';
  // The national Tidal Currents map is an undated index of regions. Like the legacy site,
  // which links it to the current year's folder, show only the current year.
  const isTidalCurrentsNationalMap =
    isTidalCurrents(productId) &&
    !isTidalCurrentsPointSelected &&
    searchParams.get('region') === TidalCurrentsRegion.Aust;
  const hasFixedDisplay = isSstTimeseries || isTidalCurrentsNationalMap;
  const isDatePickerDisabled = hasFixedDisplay || (navigationMode === 'dateList' && dateList.length === 0);
  const displayText = isSstTimeseries
    ? ProductMenubarText.SIX_DAY_SST_TIMESERIES_DATE
    : isTidalCurrentsNationalMap
      ? dayjs().format('YYYY')
      : undefined;

  const adjustedCanGoNext = canGoNext && !hasFixedDisplay;
  const adjustedCanGoPrevious = canGoPrevious && !hasFixedDisplay;

  // Initial data load — date picker data not yet available, spinner only
  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center" aria-busy="true" aria-label="Loading content">
        <Loading loadingSize="h-8 w-8" />
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full">
      <OceanCurrentDatePicker
        productId={productId}
        dateList={dateList}
        selectedDate={currentDate.toDate()}
        goToNext={goToNext}
        goToPrevious={goToPrevious}
        canGoNext={adjustedCanGoNext && !showVideo}
        canGoPrevious={adjustedCanGoPrevious && !showVideo}
        dateFormat={effectiveDateFormat}
        onChange={(date: Date | null) => updateDate(dayjs(date), { reStart: true })}
        isDatePickerDisabled={isDatePickerDisabled || !!showVideo || isImageLoading}
        displayText={displayText}
        startDate={dateRange?.startDate}
        endDate={dateRange?.endDate}
      />
    </div>
  );
};

export default DatePagination;
