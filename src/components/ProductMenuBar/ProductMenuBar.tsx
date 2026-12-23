import React, { useEffect, useMemo } from 'react';
import dayjs from 'dayjs';
import { useSearchParams } from 'react-router';
import { useDateList, useQueryParams, useArgoProductValidQueryParams } from '@/hooks';
import { Dropdown, Button, ShareButton } from '@/components/Shared';
import { ProductMenubarText } from '@/constants/textConstant';
import VideoCreation from '@/components/VideoCreation';
import useProductCheck from '@/stores/product-store/hooks/useProductCheck';
import useCurrentMetersStore, {
  initialState,
  resetCurrentMetersStore,
  setCurrentMetersDate,
} from '@/stores/current-meters-store/currentMeters';
import useProductStore, { setIsProductImageLoading } from '@/stores/product-store/productStore';
import useProductDateFormat from '@/stores/product-store/hooks/useProductDateFormat';
import { DateFormat } from '@/types/date';
import { currentMeterSYearOptionsData } from '@/data/current-meter/sidebarOptions';
import { CURRENT_METERS_CALENDAR_VIEW, CurrentMetersSubProductsKey } from '@/constants/currentMeters';
import useArgoStore from '@/stores/argo-store/argoStore';
import { useRegionLatestDates } from '@/services/hooks';
import { useShowProductOverMap } from '@/stores/product-store/hooks/useShowProductOverMap';
import { DEFAULT_SUB_PRODUCT_ROUTES } from '@/configs/products/default-routes';
import { useTidalCurrentPoint } from '@/pages/DataView/product-content/hooks/useTidalCurrentPoint';
import { toYYYYMM } from '@/utils/date-utils/date';
import DatePagination from '../DatePagination';
import { ResetIcon, MapIcon } from '../Shared/Icons/ui';
import VideoToggleButton from './components/VideoToggleButton';
import { ProductMenuBarProps } from './types/ProductMenuBar.types';

const ProductMenuBar: React.FC<ProductMenuBarProps> = ({
  showVideo,
  setShowVideo,
  setShowMap,
  showMap = false,
  mode,
}) => {
  const { updateQueryParamsAndNavigate, updateQueryParams } = useQueryParams();
  const argoProfileCycles = useArgoStore((state) => state.argoProfileCycles);

  const { date: currentMetersDate, property, depth, region, deploymentPlot } = useCurrentMetersStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const isCurrentMetersCalendarView = searchParams.get('view') === CURRENT_METERS_CALENDAR_VIEW;
  const {
    isArgo,
    isCurrentMeters,
    isClimatology,
    isSurfaceWavesBuoyTimeseries,
    isTidalCurrents,
    isSealCtd,
    isSealCtdTags,
    isSwotGslaMdt,
    isFishSoop,
    isFishSoopAnomaly,
    isFishSoopAverageAnomalies,
  } = useProductCheck();
  const { isArgoValid } = useArgoProductValidQueryParams();
  const productId = useProductStore((state) => state.productParams.productId);
  const { data: latestArgoLocationsData, isLoading: isLatestArgoLocationsDataLoading } = useRegionLatestDates(
    productId,
    isArgo && !isArgoValid,
  );
  const shouldRenderProductContent = useShowProductOverMap();
  const defaultCurrentMetersSubProduct = DEFAULT_SUB_PRODUCT_ROUTES['currentMeters'];

  // Products where video/GIF creation is not available
  const shouldDisableOption =
    isArgo ||
    isCurrentMeters ||
    isSurfaceWavesBuoyTimeseries ||
    isTidalCurrents ||
    (isSealCtd && productId !== 'sealCtd-sealTracks') ||
    isSealCtdTags ||
    isClimatology ||
    productId === 'monthlyMeans-climatology' ||
    productId === 'fourHourSst-sstAge' ||
    productId === 'sixDaySst-timeseries' ||
    isSwotGslaMdt ||
    isFishSoop ||
    showMap ||
    !shouldRenderProductContent;

  // The disabled button can't turn video off, so leave video mode when the product has none.
  useEffect(() => {
    if (showVideo && shouldDisableOption) setShowVideo(false);
  }, [showVideo, shouldDisableOption, setShowVideo]);

  const dateFormat = useProductDateFormat();

  const { isLoading: isProductDateListLoading, dateList } = useDateList({ productId, mode });
  const { isTidalCurrentsPointSelected } = useTidalCurrentPoint(productId);
  const isProductImageLoading = useProductStore((state) => state.isProductImageLoading);
  const isImageLoading = isProductImageLoading && shouldRenderProductContent;

  const handleToggleVideo = () => {
    setShowVideo(!showVideo);
  };

  const handleToggleMap = () => {
    setShowMap(!showMap);
    if (showVideo) {
      setShowVideo(false);
    }
  };

  const handleReset = () => {
    if (isCurrentMeters) {
      resetCurrentMetersStore();
      return updateQueryParamsAndNavigate(`current-meters/${defaultCurrentMetersSubProduct}`, {
        ...initialState,
        view: null,
      });
    }

    const latestDate = dateList?.[dateList.length - 1]?.date;
    if (isClimatology) {
      const currentMonth = dayjs().month() + 1;
      const climatologyDate =
        dateList.find((dateItem) => {
          const parsedMonth = dayjs(dateItem.date, DateFormat.MONTH_ONLY, true);
          if (!parsedMonth.isValid()) return false;
          const dateMonth = parsedMonth.month() + 1;
          return dateMonth === currentMonth;
        })?.date || latestDate;

      if (climatologyDate && climatologyDate !== searchParams.get('date')) setIsProductImageLoading(true);
      return updateQueryParams({ date: climatologyDate });
    }

    if (isArgo) {
      if (isArgoValid) {
        const latestArgoProfileCycle = argoProfileCycles.find((cycle) => cycle.date === latestDate)?.cycle;
        if (latestArgoProfileCycle !== undefined) {
          if (latestDate !== searchParams.get('date')) setIsProductImageLoading(true);
          updateQueryParams({ cycle: latestArgoProfileCycle, date: latestDate });
        }
        return;
      }

      const latestArgoDate = latestArgoLocationsData?.regionLatestDates[0].latestDate;
      if (latestArgoDate && latestArgoDate !== searchParams.get('date')) setIsProductImageLoading(true);
      return updateQueryParams({ date: latestArgoDate });
    }

    if (isTidalCurrentsPointSelected) {
      const tidalCurrentsDate = dateList.at(-1)?.date ?? toYYYYMM(new Date());
      if (tidalCurrentsDate && tidalCurrentsDate !== searchParams.get('date')) {
        setIsProductImageLoading(true);
      }
      return updateQueryParams({ date: tidalCurrentsDate });
    }
    if (latestDate && latestDate !== searchParams.get('date')) {
      setIsProductImageLoading(true);
    }
    updateQueryParams({ date: latestDate });
  };

  const handleCurrentMetersDateChange = (id: string) => {
    // The calendar only offers "All time", so there is nothing to change. Rebuilding
    // the params here would also drop `view` and close the calendar.
    if (isCurrentMetersCalendarView) return;
    if (id !== currentMetersDate) {
      setIsProductImageLoading(true);
    }
    setCurrentMetersDate(id as string);
    setSearchParams({ property, depth, region, deploymentPlot, date: id });
  };

  const resetBtnDisabled = useMemo(() => {
    if (isLatestArgoLocationsDataLoading && isProductDateListLoading) return true;
    if (isArgo && !isArgoValid) {
      return !latestArgoLocationsData?.regionLatestDates[0].latestDate;
    }
    return dateList.length === 0;
  }, [
    dateList.length,
    isArgo,
    isArgoValid,
    isLatestArgoLocationsDataLoading,
    isProductDateListLoading,
    latestArgoLocationsData?.regionLatestDates,
  ]);

  return (
    <div className="mb-2 w-full bg-white p-2 md:rounded-md md:bg-transparent md:p-0">
      <div
        className={`my-2 h-11 items-center justify-center md:hidden ${isFishSoopAverageAnomalies ? 'hidden' : 'flex'}`}
      >
        <Button
          onClick={handleToggleMap}
          borderRadius="extraSmall"
          className={`flex-center border-imos-calypso-blue/50 h-full w-full px-2! ${showMap ? '' : 'bg-white'}`}
          aria-label="Toggle region selection"
        >
          <MapIcon color="imos-deep-blue" size="sm" className="shrink-0" />
          <p className={`ml-2 text-base font-medium ${showMap ? 'text-imos-blue' : 'text-imos-dark-grey'}`}>
            {ProductMenubarText.SELECT_REGION}
          </p>
        </Button>
      </div>
      <div className="font-open-sans text-imos-dark-grey flex w-full flex-wrap items-center gap-2 font-medium md:mb-2 md:gap-3">
        {!isSwotGslaMdt && !isFishSoopAnomaly && !isFishSoopAverageAnomalies && (
          <>
            <div className="border-imos-calypso-blue/50 flex h-11 grow basis-[calc(100%-4rem)] items-center justify-between rounded-md border bg-white md:grow md:basis-auto md:border-none">
              {isCurrentMeters ? (
                <Dropdown
                  toggleBorder={false}
                  menuShadow
                  elements={
                    // The calendar has no year, like a deployment plot: only "All time".
                    productId === CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY &&
                    !deploymentPlot &&
                    !isCurrentMetersCalendarView
                      ? currentMeterSYearOptionsData
                      : [currentMeterSYearOptionsData[0]]
                  }
                  selectedId={isCurrentMetersCalendarView ? currentMeterSYearOptionsData[0].id : currentMetersDate}
                  onChange={(elem) => handleCurrentMetersDateChange(elem.id)}
                />
              ) : (
                <DatePagination
                  productId={productId}
                  dateFormat={dateFormat}
                  mode={mode}
                  showVideo={showVideo}
                  isImageLoading={isImageLoading}
                />
              )}
            </div>

            <Button
              dataTestId="date-reset-button"
              onClick={handleReset}
              className="flex-center border-imos-calypso-blue/50 h-11 w-12 shrink-0 rounded-md bg-white p-3! md:border-none md:p-4!"
              aria-label="Reset to latest date"
              disabled={resetBtnDisabled || showVideo || isImageLoading}
              borderRadius="extraSmall"
            >
              <ResetIcon color="imos-deep-blue" size="lg" />
            </Button>
          </>
        )}
        <div className="order-1 box-border h-11 flex-1 rounded-md border-none md:order-0 md:flex-initial md:grow">
          <VideoToggleButton active={showVideo} disabled={shouldDisableOption} onClick={handleToggleVideo} />
        </div>

        <div className="order-2 box-border h-11 flex-1 rounded-md border-none px-1 md:order-0 md:flex-initial md:grow">
          <VideoCreation disabled={shouldDisableOption} />
        </div>

        <div className="order-3 box-border h-11 flex-1 rounded-md border-none md:order-0 md:flex-initial md:grow">
          <ShareButton />
        </div>
      </div>
    </div>
  );
};

export default ProductMenuBar;
