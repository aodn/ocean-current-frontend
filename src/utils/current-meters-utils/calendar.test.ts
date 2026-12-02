import { parseCalendarFiles } from './calendar';

const list = (path: string, names: string[]) => ({ path, files: names.map((name) => ({ name })) });

describe('parseCalendarFiles', () => {
  it('parses groups with special characters and sorts by period', () => {
    const result = parseCalendarFiles(
      [list('/timeseries/ANMN_P54', ['SW+S_2025-28.gif', 'NW_2007-10.gif', 'SW+S_2007-10.gif'])],
      ['NW', 'SW+S'],
    );

    expect(result).toEqual([
      { group: 'NW', period: '2007-10', file: 'NW_2007-10.gif', path: '/timeseries/ANMN_P54' },
      { group: 'SW+S', period: '2007-10', file: 'SW+S_2007-10.gif', path: '/timeseries/ANMN_P54' },
      { group: 'SW+S', period: '2025-28', file: 'SW+S_2025-28.gif', path: '/timeseries/ANMN_P54' },
    ]);
  });

  it('handles 4-year periods and keeps the path of each list', () => {
    const result = parseCalendarFiles(
      [list('/timeseries/ANMN_P48', ['EACADCP_2021-24.gif', 'EACADCP_2011-15.gif'])],
      ['EACADCP'],
    );

    expect(result.map(({ period }) => period)).toEqual(['2011-15', '2021-24']);
    expect(result[0].path).toBe('/timeseries/ANMN_P48');
  });

  it('ignores groups that are not requested and names that are not calendars', () => {
    const result = parseCalendarFiles(
      [list('/timeseries/ANMN_P48', ['SO_2011-15.gif', 'EACADV_2011-15.gif', 'ANMNcalendar.html', 'SO_latest.gif'])],
      ['SO'],
    );

    expect(result.map(({ file }) => file)).toEqual(['SO_2011-15.gif']);
  });
});
