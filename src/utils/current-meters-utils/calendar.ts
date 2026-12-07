import { CurrentMetersCalendarGroup, CurrentMetersPlotPath } from '@/constants/currentMeters';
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

export type CurrentMetersCalendarArea = {
  /** `[left, top, right, bottom]` in the GIF's own pixels. */
  rect: [number, number, number, number];
  station: string;
  plotType: CurrentMetersPlotPath;
  /** Plot file name without `_xyz`/`_zt` and the extension: one instrument deployment. */
  deployment: string;
};

// `TAN100/xyz/TAN100-1007-Sentinel-or-Monitor-Workhorse-ADCP-103_xyz.html`, optionally after `./`
const PLOT_LINK_REGEX = /^(?:\.\/)?([\w-]+)\/(xyz|zt)\/([\w.+-]+)_\2\.html$/;

/**
 * Reads the clickable deployments of every `<map>` on a legacy calendar page, keyed by map
 * name. Each map is drawn on the GIF of the same name (`NW_2025-28` → `NW_2025-28.gif`).
 * The legacy coords have y1 > y2, so rectangles are normalised. Invalid areas are skipped.
 */
export const parseCalendarAreas = (html: string): Record<string, CurrentMetersCalendarArea[]> => {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  return Object.fromEntries(
    Array.from(doc.querySelectorAll('map[name]'), (map) => [
      map.getAttribute('name')!,
      Array.from(map.querySelectorAll('area')).flatMap((area): CurrentMetersCalendarArea[] => {
        const coords = (area.getAttribute('coords') ?? '')
          .trim()
          .split(/[\s,]+/)
          .map(Number);
        const link = (area.getAttribute('href') ?? '').match(PLOT_LINK_REGEX);
        const [x1, y1, x2, y2] = coords;
        const isValid =
          area.getAttribute('shape')?.toLowerCase() === 'rect' &&
          coords.length === 4 &&
          coords.every((coord) => Number.isInteger(coord) && coord >= 0) &&
          x1 !== x2 &&
          y1 !== y2 &&
          !!link;

        if (!isValid) {
          console.warn('Skipping invalid Current Meters calendar area', area.outerHTML);
          return [];
        }

        return [
          {
            rect: [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)],
            station: link[1],
            plotType: link[2] as CurrentMetersPlotPath,
            deployment: link[3],
          },
        ];
      }),
    ]),
  );
};
