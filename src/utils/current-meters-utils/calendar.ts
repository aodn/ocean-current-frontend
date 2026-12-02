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
 * entries, keeping only the given groups. Names that don't match the calendar
 * pattern are ignored. Sorted by period, oldest first.
 */
export const parseCalendarFiles = (
  lists: Pick<ImageListResponse, 'path' | 'files'>[],
  groupIds: string[],
): CurrentMetersCalendarFile[] =>
  lists
    .flatMap(({ path, files }) =>
      files.flatMap(({ name }) => {
        const match = name.match(CALENDAR_FILE_REGEX);
        if (!match || !groupIds.includes(match[1])) return [];
        return [{ group: match[1], period: match[2], file: name, path }];
      }),
    )
    .sort((a, b) => a.period.localeCompare(b.period));
