import { parseCalendarAreas, parseCalendarFiles } from './calendar';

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

describe('parseCalendarAreas', () => {
  // Trimmed from the legacy ANMN_P54/ANMNcalendar.html, including its unquoted attributes.
  const html = `
    <a href=#NW_2007-10><img src=NW_2007-10.gif width=360 title=NW_2007-10 ></a>
    <a name="NW_2007-10"></a> <map name="NW_2007-10">
    <area shape="rect" coords="1737   313  1782   299" href="TAN100/xyz/TAN100-1007-Sentinel-or-Monitor-Workhorse-ADCP-103_xyz.html" title="t">
    <area shape="rect" coords="1684   468  1782   454" href="./ITFTIS/zt/ITFTIS-1006-Long-Ranger-Workhorse-ADCP-456p8_zt.html" title="t">
    </map> <img src="NW_2007-10.gif" usemap="#NW_2007-10" align="top"> <br>
    <a name="SW+S_2010-13"></a> <map name="SW+S_2010-13">
    <area shape=rect coords="54,313,162,299" href="SYD100/xyz/SYD100-1009-ADCP_xyz.html">
    </map>
    <map name="ITFADCP_2018-21">
    </map>`;

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('groups the areas by map name and normalises the reversed legacy y coords', () => {
    expect(parseCalendarAreas(html)).toEqual({
      'NW_2007-10': [
        {
          rect: [1737, 299, 1782, 313],
          station: 'TAN100',
          plotType: 'xyz',
          deployment: 'TAN100-1007-Sentinel-or-Monitor-Workhorse-ADCP-103',
        },
        {
          rect: [1684, 454, 1782, 468],
          station: 'ITFTIS',
          plotType: 'zt',
          deployment: 'ITFTIS-1006-Long-Ranger-Workhorse-ADCP-456p8',
        },
      ],
      'SW+S_2010-13': [
        { rect: [54, 299, 162, 313], station: 'SYD100', plotType: 'xyz', deployment: 'SYD100-1009-ADCP' },
      ],
      'ITFADCP_2018-21': [],
    });
    expect(console.warn).not.toHaveBeenCalled();
  });

  it.each([
    ['an empty rectangle', 'rect', '54 257 54 263', 'EAC4800/xyz/EAC4800-2021-AQD-51_xyz.html'],
    ['three coordinates', 'rect', '1 2 3', 'ST01/zt/ST01_zt.html'],
    ['a non-numeric coordinate', 'rect', 'x 2 3 4', 'ST01/zt/ST01_zt.html'],
    ['a negative coordinate', 'rect', '-1 2 3 4', 'ST01/zt/ST01_zt.html'],
    ['a circle', 'circle', '10 10 5', 'ST01/zt/ST01_zt.html'],
    ['a plot type that does not match the file', 'rect', '1 2 3 4', 'ST01/zt/ST01_xyz.html'],
    ['an external link', 'rect', '1 2 3 4', 'https://example.org/ST01/zt/ST01_zt.html'],
    ['no link', 'rect', '1 2 3 4', ''],
  ])('skips %s with a warning', (_, shape, coords, href) => {
    const areas = parseCalendarAreas(`<map name="m"><area shape="${shape}" coords="${coords}" href="${href}"></map>`);

    expect(areas).toEqual({ m: [] });
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});
