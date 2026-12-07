import { parseCalendarFiles } from './calendar';

const P54 = 'currentMetersCalendar-54';
const P48 = 'currentMetersCalendar-48';
const list = (productId: string, path: string, names: string[]) => ({
  productId,
  path,
  files: names.map((name) => ({ name })),
});
const groups = (apiProductId: string, ids: string[]) => ids.map((id) => ({ id, apiProductId }));

describe('parseCalendarFiles', () => {
  it('parses groups with special characters and sorts by period', () => {
    const result = parseCalendarFiles(
      [list(P54, '/timeseries/ANMN_P54', ['SW+S_2025-28.gif', 'NW_2007-10.gif', 'SW+S_2007-10.gif'])],
      groups(P54, ['NW', 'SW+S']),
    );

    expect(result).toEqual([
      { group: 'NW', period: '2007-10', file: 'NW_2007-10.gif', path: '/timeseries/ANMN_P54' },
      { group: 'SW+S', period: '2007-10', file: 'SW+S_2007-10.gif', path: '/timeseries/ANMN_P54' },
      { group: 'SW+S', period: '2025-28', file: 'SW+S_2025-28.gif', path: '/timeseries/ANMN_P54' },
    ]);
  });

  it('handles 4-year periods and keeps the path of each list', () => {
    const result = parseCalendarFiles(
      [list(P48, '/timeseries/ANMN_P48', ['EACADCP_2021-24.gif', 'EACADCP_2011-15.gif'])],
      groups(P48, ['EACADCP']),
    );

    expect(result.map(({ period }) => period)).toEqual(['2011-15', '2021-24']);
    expect(result[0].path).toBe('/timeseries/ANMN_P48');
  });

  it('ignores groups that are not requested and names that are not calendars', () => {
    const result = parseCalendarFiles(
      [
        list(P48, '/timeseries/ANMN_P48', [
          'SO_2011-15.gif',
          'EACADV_2011-15.gif',
          'ANMNcalendar.html',
          'SO_latest.gif',
        ]),
      ],
      groups(P48, ['SO']),
    );

    expect(result.map(({ file }) => file)).toEqual(['SO_2011-15.gif']);
  });

  it('ignores the old Shelf copies in ANMN_P48 when Shelf comes from ANMN_P54', () => {
    const result = parseCalendarFiles(
      [
        list(P54, '/timeseries/ANMN_P54', ['NW_2022-25.gif']),
        list(P48, '/timeseries/ANMN_P48', ['NW_2022-25.gif', 'EACADCP_2021-24.gif']),
      ],
      [...groups(P54, ['NW']), ...groups(P48, ['EACADCP'])],
    );

    expect(result.map(({ file, path }) => `${path}/${file}`)).toEqual([
      '/timeseries/ANMN_P48/EACADCP_2021-24.gif',
      '/timeseries/ANMN_P54/NW_2022-25.gif',
    ]);
  });
});
