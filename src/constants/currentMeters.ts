import { ProductID } from '@/types/product';

const createCurrentMetersSubProductsKey = <T extends Record<string, ProductID>>(obj: T) => obj;

export const CurrentMetersSubProductsKey = createCurrentMetersSubProductsKey({
  MOORED_INSTRUMENT_ARRAY: 'currentMeters-mooredInstrumentArray',
  SHELF: 'currentMeters-shelf',
  DEEP_ADCP: 'currentMeters-deepADCP',
  DEEP_ADV: 'currentMeters-deepADV',
  SOUTHERN_OCEAN: 'currentMeters-southernOcean',
});

export type CurrentMetersSubProductsKeyType =
  (typeof CurrentMetersSubProductsKey)[keyof typeof CurrentMetersSubProductsKey];

export enum CurrentMetersRegion {
  Aust = '01_Aust',
  TimorP = '02_TimorP',
  Kim = '03_Kim',
  Row = '23_Row',
  Pil = '04_Pil',
  Ning = '05_Ning',
  Perth = '06_Perth',
  Esp = '07_Esp',
  SA = '08_SA',
  Totten = '17_Totten',
  SOFS = '19_SOFS',
  Polynya = '18_Polynya',
  ETas = '09_ETas',
  BMP = '22_BMP',
  Syd = '10_Syd',
  Coffs = '11_Coffs',
  SEQ = '12_SEQ',
  SGBR = '13_SGBR',
  SGBR2 = '14_SGBR2',
  CGBR = '15_CGBR',
  NGBR = '16_NGBR',
}

export enum CurrentMetersProperty {
  vmean = 'vmean',
  vrms = 'vrms',
  M2 = 'M2',
  S2 = 'S2',
  N2 = 'N2',
  O1 = 'O1',
  K1 = 'K1',
}

export enum CurrentMetersDepth {
  ONE = '1',
  TWO = '2',
  THREE = '3',
  FOUR = '4',
  FIVE = '5',
  SIX = '6',
  SEVEN = '7',
  EIGHT = '8',
  NINE = '9',
}

export enum CurrentMetersPlotPath {
  VELOCITY_VECTOR = 'xyz',
  DEPTH_TIME = 'zt',
}

export const CURRENT_METERS_CALENDAR_VIEW = 'calendar';

export type CurrentMetersCalendarGroup = {
  id: string;
  label: string;
  apiProductId: string;
  /** Legacy HTML page, in the same folder as the GIFs, whose `<map>` tags hold the clickable areas. */
  page: string;
};

// Calendar GIFs are named `<group>_<period>.gif` (e.g. `SW+S_2025-28.gif`) in the legacy
// ANMN folders: ANMN_P54 for the Shelf Array + NRS, ANMN_P48 for the deep water moorings.
const shelf = (id: string, label: string) => ({
  id,
  label,
  apiProductId: 'currentMetersCalendar-54',
  page: 'ANMNcalendar.html',
});
const deep = (id: string, label: string, page: string) => ({
  id,
  label,
  apiProductId: 'currentMetersCalendar-48',
  page,
});

const SHELF_GROUPS = [
  shelf('NW', 'North West'),
  shelf('SW+S', 'South West + South'),
  shelf('East', 'East'),
  shelf('NRS', 'National Reference Stations'),
];
const DEEP_ADCP_GROUPS = [
  deep('EACADCP', 'EAC ADCP', 'DWMADCPcalendar.html'),
  deep('ITFADCP', 'ITF ADCP', 'DWMADCPcalendar.html'),
];
const DEEP_ADV_GROUPS = [
  deep('EACADV', 'EAC ADV', 'DWMADVcalendar.html'),
  deep('ITFADV', 'ITF ADV', 'DWMADVcalendar.html'),
];
const SOUTHERN_OCEAN_GROUPS = [deep('SO', 'Southern Ocean', 'DWMSOcalendar.html')];

export const CURRENT_METERS_CALENDARS: Record<CurrentMetersSubProductsKeyType, CurrentMetersCalendarGroup[]> = {
  [CurrentMetersSubProductsKey.MOORED_INSTRUMENT_ARRAY]: [
    ...SHELF_GROUPS,
    ...DEEP_ADCP_GROUPS,
    ...DEEP_ADV_GROUPS,
    ...SOUTHERN_OCEAN_GROUPS,
  ],
  [CurrentMetersSubProductsKey.SHELF]: SHELF_GROUPS,
  [CurrentMetersSubProductsKey.DEEP_ADCP]: DEEP_ADCP_GROUPS,
  [CurrentMetersSubProductsKey.DEEP_ADV]: DEEP_ADV_GROUPS,
  [CurrentMetersSubProductsKey.SOUTHERN_OCEAN]: SOUTHERN_OCEAN_GROUPS,
};

export enum CurrentMetersPlotTitle {
  VELOCITY_VECTOR_PLOTS = 'Layer-average velocity vector scatter plots',
  DEPTH_TIME_PLOTS = 'Depth-time plots',
}
