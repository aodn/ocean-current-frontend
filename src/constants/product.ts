import { featureFlags } from '@/configs/featureFlags';
import { DateFormat } from '@/types/date';
import { Product, ProductID } from '@/types/product';

const products: Product[] = [
  {
    title: 'Four hour SST',
    path: 'four-hour-sst',
    key: 'fourHourSst',
    latestEntry: 'SST_entry',
    dateFormat: null,
    localSegment: 'SST_4hr',
    stateSegment: undefined,
    children: [
      {
        title: 'SST Filled',
        key: 'fourHourSst-sstFilled',
        path: 'sst-filled',
        imgPath: 'SST_Filled',
        dateFormat: {
          localFormat: DateFormat.HOUR,
          stateFormat: DateFormat.HOUR,
        },
      },
      {
        title: 'SST',
        key: 'fourHourSst-sst',
        path: 'sst',
        imgPath: 'SST',
        dateFormat: {
          localFormat: DateFormat.HOUR,
          stateFormat: DateFormat.HOUR,
        },
      },
      {
        title: 'SST Age',
        key: 'fourHourSst-sstAge',
        path: 'sst-age',
        imgPath: 'SST_Age',
        dateFormat: {
          localFormat: DateFormat.HOUR,
          stateFormat: DateFormat.HOUR,
        },
      },
      {
        title: 'Wind Speed',
        key: 'fourHourSst-windSpeed',
        path: 'wind-speed',
        imgPath: 'Wind',
        dateFormat: {
          localFormat: DateFormat.HOUR,
          stateFormat: DateFormat.HOUR,
        },
      },
    ],
  },
  {
    title: '6-Day SST & Centiles',
    key: 'sixDaySst',
    path: 'six-day-sst',
    latestEntry: 'SST_entry',
    dateFormat: null,
    localSegment: 'DR_SST_daily',
    stateSegment: 'STATE_daily',
    children: [
      {
        title: 'SST',
        key: 'sixDaySst-sst',
        path: 'sst',
        imgPath: 'SST',
        dateFormat: {
          localFormat: DateFormat.DAY,
          stateFormat: DateFormat.DAY,
        },
      },
      {
        title: 'SST Anomaly',
        key: 'sixDaySst-sstAnomaly',
        path: 'sst-anomaly',
        imgPath: 'SST_ANOM',
        dateFormat: {
          localFormat: DateFormat.DAY,
          stateFormat: DateFormat.DAY,
        },
      },
      {
        title: 'Centiles',
        key: 'sixDaySst-centiles',
        path: 'centiles',
        imgPath: 'pctiles',
        dateFormat: {
          localFormat: DateFormat.DAY,
          stateFormat: DateFormat.DAY,
        },
      },
      /*
      Timeseries is "SST Anom vs Time" on the original site.
      It was requested by the client to put this as an option under 6 Day SST
      The data below is only for rendering the button
      The image source url is built here - src/utils/data-image-builder-utils/dataImgBuilder.ts
      */
      {
        title: 'Timeseries',
        key: 'sixDaySst-timeseries',
        path: 'timeseries',
        imgPath: 'MMA',
        dateFormat: {
          localFormat: null,
          stateFormat: null,
        },
      },
      {
        title: 'Climatology',
        key: 'sixDaySst-climatology',
        path: 'climatology',
        imgPath: 'SST',
        localSegment: 'DR_SST_CLIM',
        dateFormat: {
          localFormat: DateFormat.MONTH_ONLY,
          stateFormat: null,
        },
      },
      {
        title: 'SSTAARS Data Count',
        key: 'sixDaySst-climatologyDataCount',
        path: 'data-count',
        imgPath: 'NMON',
        localSegment: 'DR_SST_CLIM',
        dateFormat: {
          localFormat: DateFormat.MONTH_ONLY,
          stateFormat: null,
        },
      },
    ],
  },
  {
    title: 'Chlorophyll-a Concentration',
    key: 'oceanColour',
    path: 'ocean-colour',
    latestEntry: 'chla_entry',
    dateFormat: null,
    localSegment: null,
    stateSegment: 'STATE_daily',
    children: [
      {
        title: 'Chl-A',
        key: 'oceanColour-chlA',
        path: 'chl-a',
        imgPath: 'CHL',
        dateFormat: {
          localFormat: DateFormat.HOUR,
          stateFormat: DateFormat.DAY,
        },
      },
      {
        title: 'Chl-A Age',
        key: 'oceanColour-chlAAge',
        path: 'chl-a-age',
        imgPath: 'CHL_AGE',
        dateFormat: {
          localFormat: DateFormat.DAY,
          stateFormat: DateFormat.DAY,
        },
      },
    ],
  },
  {
    title: 'Adjusted Sea Level Anom.',
    key: 'adjustedSeaLevelAnomaly',
    path: 'adjusted-sea-level-anomaly',
    latestEntry: 'GSLA_entry',
    dateFormat: null,
    localSegment: null,
    stateSegment: 'STATE_daily',
    children: [
      {
        title: 'SLA',
        key: 'adjustedSeaLevelAnomaly-sla',
        path: 'sla',
        imgPath: 'SLA',
        dateFormat: {
          localFormat: DateFormat.DAY,
          stateFormat: DateFormat.DAY,
        },
      },
      {
        title: 'Centiles',
        key: 'adjustedSeaLevelAnomaly-centiles',
        path: 'centiles',
        imgPath: 'SLA_pctiles',
        dateFormat: {
          localFormat: DateFormat.DAY,
          stateFormat: DateFormat.DAY,
        },
      },
      {
        title: 'SLA + SST',
        key: 'adjustedSeaLevelAnomaly-sst',
        path: 'sst',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.HOUR,
          stateFormat: DateFormat.DAY,
        },
      },
      {
        title: 'Non-Tidal SLA',
        key: 'adjustedSeaLevelAnomaly-nonTidalSla',
        path: 'non-tidal-sla',
        imgPath: 'NTSLA',
        dateFormat: {
          localFormat: DateFormat.HOUR,
          stateFormat: DateFormat.HOUR,
        },
      },
    ],
  },
  {
    title: 'Surface Waves',
    key: 'surfaceWaves',
    path: 'surface-waves',
    latestEntry: 'waves_entry',
    dateFormat: null,
    localSegment: null,
    stateSegment: 'WAVES',
    children: [
      {
        title: 'Map',
        key: 'surfaceWaves-wave',
        path: 'wave',
        imgPath: 'WAVES',
        dateFormat: {
          localFormat: null,
          stateFormat: DateFormat.HOUR,
        },
      },
      {
        title: 'Buoy Timeseries',
        key: 'surfaceWaves-buoyTimeseries',
        path: 'buoy-timeseries',
        imgPath: 'WAVES_TS',
        dateFormat: {
          localFormat: DateFormat.HOUR,
          stateFormat: DateFormat.HOUR,
        },
      },
    ],
  },
  {
    title: 'Monthly Means',
    key: 'monthlyMeans',
    path: 'monthly-means',
    latestEntry: null,
    dateFormat: null,
    localSegment: null,
    stateSegment: '30d_MEAN',
    children: [
      {
        title: '30-day mean',
        key: 'monthlyMeans-30day',
        path: '30-day',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.MONTH,
          stateFormat: DateFormat.MONTH,
        },
      },
      {
        title: 'Climatology mean',
        key: 'monthlyMeans-climatology',
        path: 'climatology',
        imgPath: 'CLIM_OFAM3_SSTAARS',
        dateFormat: {
          localFormat: DateFormat.MONTH_ONLY,
          stateFormat: DateFormat.MONTH_ONLY,
        },
      },
      /*
      This product was removed from the original site.
      {
        title: 'CNES MDT/CARS SST',
        key: 'monthlyMeans-CLIM_CNESCARS',
        path: 'CLIM_CNESCARS',
        imgPath: 'CLIM_CNESCARS',
        dateFormat: {
          localFormat: DateFormat.MONTH_ONLY,
          stateFormat: DateFormat.MONTH_ONLY,
        },
      },
      */
    ],
  },
  {
    title: 'Argo',
    key: 'argo',
    path: 'argo',
    latestEntry: null,
    dateFormat: {
      localFormat: DateFormat.DAY,
      stateFormat: DateFormat.DAY,
    },
    localSegment: null,
    stateSegment: 'argo',
  },
  {
    title: 'Tidal Currents',
    key: 'tidalCurrents',
    path: 'tidal-currents',
    latestEntry: null,
    dateFormat: {
      localFormat: DateFormat.MINUTE,
      stateFormat: DateFormat.MINUTE,
    },
    localSegment: '',
    stateSegment: 'tides',
    children: [
      {
        title: 'Speed',
        key: 'tidalCurrents-spd',
        path: 'speed',
        imgPath: 'spd',
        dateFormat: {
          localFormat: DateFormat.MINUTE,
          stateFormat: DateFormat.MINUTE,
        },
      },
      {
        title: 'Sea Level',
        key: 'tidalCurrents-sl',
        path: 'sea-level',
        imgPath: 'hv',
        dateFormat: {
          localFormat: DateFormat.MINUTE,
          stateFormat: DateFormat.MINUTE,
        },
      },
    ],
  },
  /*
    The data below is only for rendering the options button for navigation purposes.
    The image source urls are built here - src/utils/data-image-builder-utils/dataImgBuilder.ts
  */
  {
    title: 'Current Meters',
    key: 'currentMeters',
    path: 'current-meters',
    latestEntry: null,
    dateFormat: {
      localFormat: DateFormat.YEAR_ONLY,
      stateFormat: DateFormat.YEAR_ONLY,
    },
    localSegment: '',
    stateSegment: 'timeseries',
    children: [
      {
        title: 'Moored Instrument Array',
        key: 'currentMeters-mooredInstrumentArray',
        path: 'moored-instrument-array',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
      {
        title: 'Shelf',
        key: 'currentMeters-shelf',
        path: 'shelf',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
      {
        title: 'Deep (ADCP)',
        key: 'currentMeters-deepADCP',
        path: 'deep-adcp',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
      {
        title: 'Deep (ADV)',
        key: 'currentMeters-deepADV',
        path: 'deep-adv',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
      {
        title: 'Southern Ocean',
        key: 'currentMeters-southernOcean',
        path: 'southern-ocean',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
    ],
  },
  /*
    The data below is only for rendering the options button for navigation purposes.
    The image source urls are built here - src/utils/data-image-builder-utils/dataImgBuilder.ts
  */
  {
    title: 'SealCTD',
    key: 'sealCtd',
    path: 'seal-ctd',
    latestEntry: 'sealCTD_entry',
    dateFormat: {
      localFormat: DateFormat.DAY,
      stateFormat: DateFormat.DAY,
    },
    localSegment: '',
    stateSegment: 'AATAMS',
    children: [
      {
        title: 'SealCTD Tracks',
        key: 'sealCtd-sealTracks',
        path: 'tracks',
        imgPath: 'tracks',
        dateFormat: {
          localFormat: DateFormat.DAY,
          stateFormat: DateFormat.DAY,
        },
      },
      {
        title: 'Timeseries (Temperature)',
        key: 'sealCtd-timeseriesTemperature',
        path: 'timeseries-temperature',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
      {
        title: 'Timeseries (Salinity)',
        key: 'sealCtd-timeseriesSalinity',
        path: 'timeseries-salinity',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
    ],
  },
  /*
    The data below is only for rendering the options button for navigation purposes.
    The image source urls are built here - src/utils/data-image-builder-utils/dataImgBuilder.ts
    The product set below is different/separated from the above as it's the third layer of navigation/data
    and we need to flatten it to suit our existing structure.
  */
  {
    title: 'SealCTD Tags',
    key: 'sealCtdTags',
    path: 'seal-ctd-tags',
    latestEntry: null,
    dateFormat: {
      localFormat: null,
      stateFormat: null,
    },
    localSegment: '',
    stateSegment: 'SATTAGS',
    children: [
      {
        title: 'Timeseries',
        key: 'sealCtdTags-timeseries',
        path: 'timeseries',
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
      {
        title: 'TS',
        key: 'sealCtdTags-ts',
        path: 'ts',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
      {
        title: 'Temperature',
        key: 'sealCtdTags-temperature',
        path: 'temperature',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
      {
        title: 'Salinity',
        key: 'sealCtdTags-salinity',
        path: 'salinity',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.YEAR_ONLY,
          stateFormat: DateFormat.YEAR_ONLY,
        },
      },
      {
        title: '10 Days',
        key: 'sealCtdTags-10days',
        path: '10days',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.DAY,
          stateFormat: DateFormat.DAY,
        },
      },
    ],
  },
  /*
    The data below is only for rendering the button for navigation purposes.
    EAC Mooring Array data is only available in Brisbane region,
    so the image source url is built here - src/utils/data-image-builder-utils/dataImgBuilder.ts
  */
  {
    title: 'EAC Mooring Array',
    key: 'EACMooringArray',
    path: 'eac-mooring-array',
    dateFormat: {
      localFormat: DateFormat.DAY,
      stateFormat: DateFormat.DAY,
    },
    localSegment: '',
    stateSegment: 'EAC_array_figures/SST/Brisbane',
  },
  {
    title: 'Gliders',
    key: 'gliders',
    path: 'gliders',
    latestEntry: null,
    dateFormat: null,
    localSegment: null,
    stateSegment: 'GLIDERS',
  },
  {
    title: 'SWOT and GSLA',
    key: 'swotGsla',
    path: 'swot-gsla',
    latestEntry: null,
    dateFormat: null,
    localSegment: 'DR_SWOT',
    stateSegment: 'DR_SWOT',
    children: [
      {
        title: 'SSH',
        key: 'swotGsla-ssh',
        path: 'ssh',
        imgPath: 'SSH',
        dateFormat: {
          localFormat: DateFormat.SECOND,
          stateFormat: DateFormat.SECOND,
        },
      },
      {
        title: 'MDT',
        key: 'swotGsla-mdt',
        path: 'mdt',
        imgPath: 'MDTCMEMS',
        dateFormat: {
          localFormat: null,
          stateFormat: null,
        },
      },
    ],
  },
  {
    title: 'FishSOOP',
    key: 'fishSOOP',
    path: 'fish-soop',
    latestEntry: null,
    dateFormat: null,
    localSegment: 'fishsoop',
    stateSegment: 'fishsoop',
    children: [
      {
        title: 'Regional Profiles',
        key: 'fishSOOP-profiles',
        path: 'regional-profiles',
        imgPath: null,
        dateFormat: {
          localFormat: DateFormat.DAY,
          stateFormat: DateFormat.DAY,
        },
      },
      {
        title: 'Quarterly Anomalies',
        key: 'fishSOOP-quarterlyAnomalies',
        path: 'quarterly-anomalies',
        imgPath: null,
        dateFormat: {
          localFormat: null,
          stateFormat: null,
        },
      },
      {
        title: 'Average Anomalies',
        key: 'fishSOOP-averageAnomalies',
        path: 'average-anomalies',
        imgPath: null,
        dateFormat: {
          localFormat: null,
          stateFormat: null,
        },
      },
      {
        title: 'Depth Anomalies',
        key: 'fishSOOP-depthAnomalies',
        path: 'depth-anomalies',
        imgPath: null,
        dateFormat: {
          localFormat: null,
          stateFormat: null,
        },
      },
    ],
  },
  {
    title: 'My Ocean Current',
    key: 'myOceanCurrent',
    path: 'my-ocean-current',
    latestEntry: null,
    dateFormat: null,
  },
] as const;

export const OC_PRODUCTS: Product[] = products.filter((product) => product.key !== 'gliders' || featureFlags.gliders);

export type NearestDateSearchConfig = { windowSize: number };

/**
 * Products that require nearest-date search when transitioning from another product.
 * windowSize is in days, except for MONTH-format products where it is in months.
 * Products not in this map retain the legacy date-handling behaviour.
 * Ref: https://github.com/aodn/ocean-current-frontend/issues/318#issuecomment-3752849068
 */
export const NEAREST_DATE_SEARCH_CONFIG: Partial<Record<ProductID, NearestDateSearchConfig>> = {
  // 4h SST — ±20 days
  'fourHourSst-sstFilled': { windowSize: 20 },
  'fourHourSst-sst': { windowSize: 20 },
  'fourHourSst-sstAge': { windowSize: 20 },
  'fourHourSst-windSpeed': { windowSize: 20 },
  // 6-day composite SST — ±20 days
  'sixDaySst-sst': { windowSize: 20 },
  'sixDaySst-sstAnomaly': { windowSize: 20 },
  'sixDaySst-centiles': { windowSize: 20 },
  // Chlorophyll-a — ±5 days
  'oceanColour-chlA': { windowSize: 5 },
  'oceanColour-chlAAge': { windowSize: 5 },
  // Adjusted SLA — ±20 days
  'adjustedSeaLevelAnomaly-sla': { windowSize: 20 },
  'adjustedSeaLevelAnomaly-centiles': { windowSize: 20 },
  'adjustedSeaLevelAnomaly-sst': { windowSize: 20 },
  'adjustedSeaLevelAnomaly-nonTidalSla': { windowSize: 20 },
  // Monthly means — ±1 month (windowSize interpreted as months for MONTH format)
  'monthlyMeans-30day': { windowSize: 1 },
  // SWOT SSH — ±20 days. Satellite passes are irregular and differ per region; the largest gap is 17 days.
  // findNearestDateWithinWindow prioritises same-day passes for DateFormat.SECOND.
  'swotGsla-ssh': { windowSize: 20 },
};
