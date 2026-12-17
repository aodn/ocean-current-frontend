import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import dayjs from 'dayjs';
import { getDateFormatByProductIdAndRegionScope } from '@/utils/date-utils/date';
import { ProductID, isTidalCurrents } from '@/types/product';
import { API_IMAGE_LIST_ENABLED_PRODUCTS, FIXED_IMAGE_LIST_PRODUCTS } from '@/configs/products';
import { fetchImageListByProductIdAndRegion, fetchTidalCurrentsMonthPlotsByPoint } from '@/services/imageList';
import { ImageFile, ImageListResponse } from '@/types/imageList';
import { fetchArgoProfileCyclesByWmoId } from '@/services/argo';
import { ArgoProfileCycle } from '@/types/argo';
import { DateFormat, DateItem } from '@/types/date';
import useProductStore from '@/stores/product-store/productStore';
import useArgoStore from '@/stores/argo-store/argoStore';
import { imageExists } from '@/utils/data-image-builder-utils/imageExists';
import { buildStaticImageUrl } from '@/utils/data-image-builder-utils/dataImgBuilder';
import { FISHSOOP_FINDER_START_DATE } from '@/constants/fishSoop';
import { RegionScope } from '@/constants/region';
import { sharedQueryConfig } from '@/configs/query';
import { useRegionLatestDates } from '@/services/hooks';
import { removeDuplicatesByKey } from '@/utils/array-utils';
import { getRegionByRegionCode } from '@/utils/region-utils/region';
import { useTidalCurrentPoint } from '@/pages/DataView/product-content/hooks/useTidalCurrentPoint';
import { useArgoProductValidQueryParams } from '../useArgoProductValidQueryParams/useArgoProductValidQueryParams';
import { generateDateRange } from './mockData';

type DateRange = { startDate: Date; endDate: Date };

interface UseDateListOptions {
  productId: ProductID;
  mode?: 'range' | 'list';
}

const extractDateFromFilename = (filename: string): string => {
  return filename.split('.')[0];
};

// The monthplots endpoint matches station IDs by substring (`NTC_Stanley` also returns
// `NTC_Stanley_island` files), so only keep files named exactly `<stationId>_YYYYMM.gif`.
const processTidalStationDateList = (imageGroups: ImageListResponse[], stationId: string): DateItem[] => {
  const prefix = `${stationId}_`;
  const months = imageGroups
    .flatMap((group) => group.files ?? [])
    .filter(({ name }) => name.startsWith(prefix))
    .map(({ name }) => /^(\d{4}(?:0[1-9]|1[0-2]))\.gif$/.exec(name.slice(prefix.length))?.[1])
    .filter((month): month is string => !!month);

  return [...new Set(months)].sort().map((date) => ({ date }));
};

// Shared, precompiled regex for SealCTD graph filenames like T_2014_p3.gif or S_2023_2024_p0.gif
const SEAL_CTD_FILENAME_REGEX = /^(?:T|S)_(\d{4})(?:_(\d{4}))?_p\d+\.gif$/i;

const processArgoDateList = (data: ArgoProfileCycle[]): DateItem[] => {
  if (!data || data.length === 0) {
    return [];
  }

  return data.map((cycle: ArgoProfileCycle) => ({ date: cycle.date }));
};

const mergeFiles = (files: ImageListResponse[]) =>
  files.reduce((p, c) => {
    return [...p, ...c['files']];
  }, [] as ImageFile[]);

const processSealCtdDateList = (files: ImageFile[]): DateItem[] => {
  if (!files || files.length === 0) {
    return [];
  }
  const yearSet = new Set<string>();
  files.forEach((file) => {
    const match = SEAL_CTD_FILENAME_REGEX.exec(file.name);
    if (match) {
      const year = match[1]; // always use the first year (e.g., 2023 from S_2023_2024_p0.gif)
      if (year) yearSet.add(year);
    }
  });

  return Array.from(yearSet)
    .sort((a, b) => Number(a) - Number(b))
    .map((year) => ({ date: year }));
};

const processFilesToDateList = (files: ImageFile[], cb: (filename: string) => string): DateItem[] => {
  if (!files || files.length === 0) {
    return [];
  }
  return files.map((file) => ({ date: cb(file.name) })).filter(({ date }) => /^\d+$/.test(date));
};

// Some products (ocean colour, FishSOOP profiles) group their files into year
// folders, so the response holds multiple pre-sorted groups whose merged order
// is not chronological. Flatten them into one ascending, de-duplicated list.
const processGroupedFilesToDateList = (imageGroups: ImageListResponse[]): DateItem[] => {
  if (!imageGroups || imageGroups.length === 0) {
    return [];
  }

  return imageGroups
    .flatMap((group) => group.files ?? [])
    .map((file) => ({ date: extractDateFromFilename(file.name) }))
    .filter(({ date }) => /^\d+$/.test(date))
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((item, index, array) => index === 0 || item.date !== array[index - 1].date);
};

const shouldUseSealCtdProcessor = (productId: ProductID, files: ImageFile[]): boolean => {
  const isSealCtdTimeseriesProduct =
    productId === 'sealCtd-timeseriesTemperature' || productId === 'sealCtd-timeseriesSalinity';

  if (isSealCtdTimeseriesProduct) return true;

  // Fallback heuristic by filename pattern (T_YYYY_pN.gif or S_YYYY[_YYYY]_pN.gif)
  return files?.some(({ name }) => SEAL_CTD_FILENAME_REGEX.test(name)) || false;
};

// The index can skip a whole day even when the requested map exists
const getMissingSstDate = (requested: string | null, groups: ImageListResponse[] | undefined) => {
  if (!groups?.length || !requested) return null;
  if (!dayjs(requested, DateFormat.HOUR, true).isValid()) return null;

  // East and west coast maps have different hours. If the day is listed,
  // let date navigation pick the closest available hour.
  const day = requested.slice(0, DateFormat.DAY.length);
  const dayIsListed = groups.some(({ files }) => files.some(({ name }) => name.startsWith(day)));
  return dayIsListed ? null : requested;
};

const addVerifiedSstMap = (groups: ImageListResponse[] | undefined, date: string) => {
  if (!groups?.length) return groups;

  const name = date + '.gif';
  const alreadyListed = groups.some(({ files }) => files.some((file) => file.name === name));
  if (alreadyListed) return groups;

  // Filled SST stores all maps for a region in the first group.
  const [first, ...rest] = groups;
  const files = [...first.files, { name }].sort((a, b) => a.name.localeCompare(b.name));
  return [{ ...first, files }, ...rest];
};

// Check the file off screen so a failed request never appears as a broken map.
// Bound the wait before falling back to the nearest indexed date.
const checkSstMap = (region: string, date: string) => {
  const url = buildStaticImageUrl(
    'fourHourSst-sstFilled',
    dayjs(date, DateFormat.HOUR),
    region,
    RegionScope.Local,
    RegionScope.Local,
    region,
  );
  return imageExists(url, 5000);
};

const useDateList = ({ productId, mode = 'list' }: UseDateListOptions) => {
  const isRangeMode = mode === 'range';
  const shouldUseApi =
    API_IMAGE_LIST_ENABLED_PRODUCTS.includes(productId) && !FIXED_IMAGE_LIST_PRODUCTS.includes(productId);

  const regionScope = useProductStore((state) => state.productParams.regionScope);
  const regionCodeFromStore = useProductStore((state) => state.productParams.regionCode);
  const [searchParams] = useSearchParams();
  const metaData = useArgoStore((state) => state);
  const wmoId = metaData.selectedArgoParams.worldMeteorologicalOrgId;
  const { isTidalCurrentsPointSelected, selectedPoint } = useTidalCurrentPoint(productId);
  const isTidalCurrentsMapProduct = isTidalCurrents(productId) && !isTidalCurrentsPointSelected;
  // The store copies the region from the URL one render late. Build the list for the URL's region,
  // or a cached list of the previous region would rewrite the URL date (e.g. on browser Back).
  // Tidal Currents map regions aren't in the shared region list, so their raw code is used.
  const regionParam = searchParams.get('region');
  const regionFromUrl = isTidalCurrentsMapProduct ? regionParam : getRegionByRegionCode(regionParam, productId)?.code;
  const region = regionFromUrl || regionCodeFromStore;

  const dateFormat = getDateFormatByProductIdAndRegionScope(productId, regionScope);

  const { isArgoValid } = useArgoProductValidQueryParams();
  const isArgo = productId === 'argo';
  // Au-scope FishSOOP profiles show the daily finder map, which navigates a
  // fixed date range ('range' mode) instead of an indexed image list (maps/ is
  // not indexed).
  const isFishSoopFinder = productId === 'fishSOOP-profiles' && regionScope === RegionScope.Au;

  // In free mode, disable all queries
  const argoQuery = useQuery({
    queryKey: ['argoDateList', wmoId],
    queryFn: () => fetchArgoProfileCyclesByWmoId(wmoId),
    enabled: !isRangeMode && isArgo && !!wmoId,
    ...sharedQueryConfig,
  });

  const dateListKey = ['dateList', productId, region];
  const standardQuery = useQuery({
    queryKey: dateListKey,
    queryFn: () => fetchImageListByProductIdAndRegion(productId, region!),
    enabled:
      !isRangeMode && shouldUseApi && !isArgo && !isFishSoopFinder && Boolean(region) && !isTidalCurrentsPointSelected,
    ...sharedQueryConfig,
  });

  const queryClient = useQueryClient();
  const isFilledSstList = productId === 'fourHourSst-sstFilled' && !isRangeMode;
  const dateToCheck =
    isFilledSstList && region ? getMissingSstDate(searchParams.get('date'), standardQuery.data) : null;

  const sstMapQuery = useQuery({
    queryKey: ['sstGap', productId, region, dateToCheck],
    enabled: !!dateToCheck,
    queryFn: async () => {
      if (!region || !dateToCheck) return false;

      const mapExists = await checkSstMap(region, dateToCheck);
      if (mapExists) {
        queryClient.setQueryData<ImageListResponse[]>(dateListKey, (groups) => addVerifiedSstMap(groups, dateToCheck));
      }
      return mapExists;
    },
    // Verified maps stay in the date list. Retry failed checks on the next visit.
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const tidalCurrentsPointQuery = useQuery({
    queryKey: ['tidalCurrentsPointDateList', productId, selectedPoint],
    queryFn: () => fetchTidalCurrentsMonthPlotsByPoint(selectedPoint!),
    enabled: !isRangeMode && isTidalCurrentsPointSelected,
    ...sharedQueryConfig,
  });
  const { data: latestArgoLocationsData, isLoading: isLatestArgoLocationsDataLoading } = useRegionLatestDates(
    productId,
    isArgo && (!isArgoValid || isRangeMode),
  );

  let data;
  if (isArgo) {
    data = argoQuery.data;
  } else if (isTidalCurrentsPointSelected) {
    data = tidalCurrentsPointQuery.data;
  } else {
    data = standardQuery.data;
  }

  // Async mock date list for monthlyMeans-30day to validate latest available month
  const monthlyMeansMockQuery = useQuery({
    queryKey: ['mockDateList', productId, region, dateFormat, regionScope],
    queryFn: async () => {
      const today = dayjs();
      const firstCandidate = today.date() >= 15 ? today : today.subtract(1, 'month');
      const candidateDate = firstCandidate.date(15);
      const candidateUrl = buildStaticImageUrl(
        'monthlyMeans-30day',
        candidateDate,
        region!,
        RegionScope.State,
        RegionScope.State,
        region!,
      );

      const exists = await imageExists(candidateUrl);

      const endDateOverride = exists ? firstCandidate : firstCandidate.subtract(1, 'month');
      return generateDateRange(productId, dateFormat, regionScope, endDateOverride);
      //TODO: no need to create DateItem[] using generateDateRange to specify date range for date picker, we can
      // pass startdate and enddate to datepicker, enddate can be grabbed from new api point(expect to be created)
      // to get latest date, like what has been done for dateRange when isArgo && !isArgoValid like below.
    },
    enabled: !isRangeMode && !isArgo && !shouldUseApi && productId === 'monthlyMeans-30day' && Boolean(region),
    ...sharedQueryConfig,
  });

  let dateList: DateItem[] = [];
  let dateRange: DateRange | undefined; //only exists when isArgo && !isArgoValid or isRangeMode

  // Constants for date range
  const defaultStartDate = dayjs('2010-01-01').toDate();

  // Argo's range ends on its latest date. If that didn't load, the end is only a guess (yesterday),
  // so it must not be written to the URL.
  const latestArgoDate = latestArgoLocationsData?.regionLatestDates?.[0]?.latestDate;
  const isDateRangeEndFallback = isArgo && !latestArgoDate;

  // Helper to get Argo end date (Argo always uses DAY format)
  const getArgoEndDate = () => dayjs(latestArgoDate || dayjs().subtract(1, 'day').format('YYYYMMDD')).toDate();

  // If in range mode, return early with empty dateList and date range mode
  if (isRangeMode) {
    // Wait for the latest Argo date before rendering so the picker initialises to the correct end date
    if (isArgo && isLatestArgoLocationsDataLoading) {
      return { isLoading: true, dateList: [], error: null };
    }

    // Special case: For Argo in range mode, use latestArgoLocationsData or fallback to yesterday
    const endDate = isArgo ? getArgoEndDate() : new Date();
    const startDate = isFishSoopFinder
      ? dayjs(FISHSOOP_FINDER_START_DATE, DateFormat.DAY, true).toDate()
      : defaultStartDate;

    dateRange = { startDate, endDate };
    return { isLoading: false, dateList: [], error: null, dateRange, isDateRangeEndFallback };
  }

  if (shouldUseApi && data) {
    if (isArgo) {
      dateList = processArgoDateList(data as ArgoProfileCycle[]);
    } else if (isTidalCurrentsPointSelected) {
      dateList = processTidalStationDateList(data as ImageListResponse[], selectedPoint!);
    } else {
      // Products whose files sit in year folders arrive as multiple groups and
      // need flattening and re-sorting across groups. Tidal Currents year folders
      // also overlap (2026/ ends with early-2027 files that 2027/ also starts with).
      if (productId === 'oceanColour-chlA' || productId === 'fishSOOP-profiles' || isTidalCurrentsMapProduct) {
        dateList = processGroupedFilesToDateList(data as ImageListResponse[]);
      } else {
        /**
         * products comes here:
         * 1. 4-hour-sst 2.daily-sst 3.adjusted-sea-level 4.surface-wave 5. sealCtd 6. eac-mooring
         *
         * NOTICE!!!!!!!
         * For tidal current with region = kingsound, it has data of 2011 which exists in data source (handled by
         * the grouped branch above). we can remove it if necessary in the future by filtering it out.
         */
        const allFiles = mergeFiles(data as ImageListResponse[]);
        const fileList = removeDuplicatesByKey(allFiles, (file) => file.name);

        if (shouldUseSealCtdProcessor(productId, fileList)) {
          dateList = processSealCtdDateList(fileList);
        } else {
          dateList = processFilesToDateList(fileList, extractDateFromFilename);
        }
      }
    }
  }

  // Generated dates would let the navigator rewrite the URL to a nonexistent map or satellite pass.
  if (dateList.length === 0 && !isTidalCurrents(productId) && productId !== 'swotGsla-ssh') {
    if (!isArgo && !shouldUseApi && productId === 'monthlyMeans-30day') {
      const mockData = (monthlyMeansMockQuery.data as DateItem[] | undefined) || [];
      if (mockData.length > 0) {
        dateList = mockData;
      }
    }
    if (isArgo && !isArgoValid) {
      dateRange = { startDate: defaultStartDate, endDate: getArgoEndDate() };
    } else {
      dateList = generateDateRange(productId, dateFormat, regionScope);
    }
  }

  const getLoadingState = () => {
    if (isArgo) return argoQuery.isLoading || isLatestArgoLocationsDataLoading;
    if (isTidalCurrentsPointSelected) return tidalCurrentsPointQuery.isLoading;
    // The finder date list is a fixed static range — nothing is fetched.
    if (isFishSoopFinder) return false;
    // isPending covers both "actively fetching" and "query disabled/idle with no data yet"
    // (e.g. when the region hasn't been set in the store yet). Using isLoading alone would
    // return false while the query is disabled, causing the synthetic fallback date list
    // (generateDateRange) to be incorrectly treated as resolved real data and written to the URL.
    if (shouldUseApi) return standardQuery.isPending || sstMapQuery.isLoading;
    return monthlyMeansMockQuery.isLoading;
  };

  const getError = () => {
    if (isArgo) return argoQuery.error;
    if (isTidalCurrentsPointSelected) return tidalCurrentsPointQuery.error;
    if (shouldUseApi) return standardQuery.error;
    return monthlyMeansMockQuery.error;
  };

  const combinedLoading = getLoadingState();
  const combinedError = getError();

  return { isLoading: combinedLoading, dateList, error: combinedError, dateRange, isDateRangeEndFallback };
};

export default useDateList;
