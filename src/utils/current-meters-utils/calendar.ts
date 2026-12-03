import { CurrentMetersCalendarGroup } from '@/constants/currentMeters';
import { ImageListResponse } from '@/types/imageList';

export type CurrentMetersCalendarFile = {
  group: string;
  period: string;
  file: string;
  path: string;
};

// `NW_2025-28.gif`, `SW+S_2007-10.gif`, `EACADCP_2011-15.gif`
const CALENDAR_FILE_REGEX = /^(.+)_(\d{4}-\d{2})\.gif$/;

/**
 * Turns the API image lists of the deployment calendars into `{ group, period }`
 * entries. A file is kept only when its list is the one configured for its group:
 * ANMN_P48 also holds old copies of the Shelf calendars, which must not mix with P54.
 * Names that don't match the calendar pattern are ignored. Sorted by period, oldest first.
 */
export const parseCalendarFiles = (
  lists: Pick<ImageListResponse, 'path' | 'productId' | 'files'>[],
  groups: Pick<CurrentMetersCalendarGroup, 'id' | 'apiProductId'>[],
): CurrentMetersCalendarFile[] =>
  lists
    .flatMap(({ path, productId, files }) =>
      files.flatMap(({ name }) => {
        const match = name.match(CALENDAR_FILE_REGEX);
        const isConfigured = groups.some(({ id, apiProductId }) => id === match?.[1] && apiProductId === productId);
        if (!match || !isConfigured) return [];
        return [{ group: match[1], period: match[2], file: name, path }];
      }),
    )
    .sort((a, b) => a.period.localeCompare(b.period));
