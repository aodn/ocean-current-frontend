import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { createQueryWrapper, createTestQueryClient } from '@/test/queryClientUtils';
import { getSealCtdMapTags } from '@/services/sealCtd';
import DataImageWithArgoAndSealCTDMap from './DataImageWithArgoAndSealCTDMap';

const { fetchProfiles } = vi.hoisted(() => ({ fetchProfiles: vi.fn() }));
vi.mock('@/services/argo', () => ({ fetchArgoProfilesByDate: fetchProfiles }));
vi.mock('@/services/sealCtd', () => ({ getSealCtdMapTags: vi.fn() }));
vi.mock('@/hooks', () => ({ useResizeObserver: vi.fn(), useMediaQuery: () => false }));

const tags = `SealCTD 0.28888 0.26949 Q9901553
Argo -0.33756 0.46534 1901928 038 bodc R1901928_038.nc
Argo 0.67508 0.14432 1901831 235 aoml R1901831_235.nc`;
const html =
  '<map name="imap"><area shape="rect" coords="87 349 92 355" href="../1901831/20220225_1901831_235.html"></map>';
const valid = 'Argo wmoId 1901831';
const seal = 'Seal tag Q9901553';

beforeEach(() => {
  fetchProfiles.mockReset().mockResolvedValue({ data: html });
});

// Tag coordinates and the dot centres measured on the matching GIFs, in source pixels from the top left.
it.each([
  {
    region: 'NSW',
    date: '20130605',
    width: 700,
    height: 540,
    float: { id: '5903635', tag: '356.82004 105.36161', cycle: '096', dot: [355, 430] },
    seals: [
      { id: 'Q9900587', tag: '230.01293 105.23830', dot: [229.5, 429.5] },
      { id: 'Q9900588', tag: '318.86820 340.28611', dot: [317.5, 202.5] },
    ],
  },
  {
    region: 'GAB',
    date: '20151225',
    width: 650,
    height: 560,
    float: { id: '5903302', tag: '468.86810 42.32996', cycle: '223', dot: [467, 515] },
    seals: [
      { id: 'Q9900817', tag: '218.19910 414.10000', dot: [217, 147.5] },
      { id: 'Q9900818', tag: '355.06180 240.87100', dot: [354, 318.5] },
    ],
  },
])('centres $region links on the visible dots', async ({ region, date, width, height, seals, float }) => {
  const rows = seals.map(({ id, tag }) => `SealCTD ${tag} ${id}`);
  rows.push(`Argo ${float.tag} ${float.id} ${float.cycle}`);
  vi.mocked(getSealCtdMapTags).mockResolvedValue(rows.join('\n'));
  fetchProfiles.mockResolvedValue({
    data: `<map><area coords="87 349 92 355" href="../${float.id}/${date}_${float.id}_${Number(float.cycle)}.html"></map>`,
  });
  render(
    <DataImageWithArgoAndSealCTDMap
      productId="sealCtd-sealTracks"
      src="/tracks.gif"
      regionCode={region}
      date={dayjs(date)}
    />,
    { wrapper: createQueryWrapper() },
  );
  const image = screen.getByRole<HTMLImageElement>('img');
  Object.defineProperties(image, { naturalWidth: { value: width }, naturalHeight: { value: height } });
  // Double-size bitmap, with a 100px margin on each side.
  image.width = width * 2 + 200;
  image.height = height * 2;
  fireEvent.load(image);
  const markers = seals.map(({ id, dot }) => ({ label: `Seal tag ${id}`, dot }));
  markers.push({ label: `Argo wmoId ${float.id}`, dot: float.dot });
  for (const { label, dot } of markers) {
    const area = await screen.findByTitle(label);
    const [x, y, radius] = area.getAttribute('coords')!.split(',').map(Number);
    // Within one source pixel of the dot.
    expect(Math.hypot(x - (100 + dot[0] * 2), y - dot[1] * 2)).toBeLessThanOrEqual(2);
    expect(radius).toBe(8);
  }
});

it('ignores late POLAR tags after switching to NSW', async () => {
  let finishPolar!: (tags: string) => void;
  const polar = new Promise<string>((resolve) => {
    finishPolar = resolve;
  });
  vi.mocked(getSealCtdMapTags).mockReturnValueOnce(polar).mockResolvedValueOnce('SealCTD 319 340 Q9900588');
  const view = (region: string) => (
    <DataImageWithArgoAndSealCTDMap
      productId="sealCtd-sealTracks"
      src={`/${region}/tracks.gif`}
      regionCode={region}
      date={dayjs('20130605')}
    />
  );
  const { rerender } = render(view('POLAR'), { wrapper: createQueryWrapper() });
  rerender(view('NSW'));
  const image = screen.getByRole<HTMLImageElement>('img');
  Object.defineProperties(image, { naturalWidth: { value: 700 }, naturalHeight: { value: 540 } });
  image.width = 700;
  image.height = 540;
  fireEvent.load(image);
  await screen.findByTitle('Seal tag Q9900588');
  await act(async () => {
    finishPolar('SealCTD 0.2 0.3 Q9901553');
    await polar;
  });
  expect(screen.getByTitle('Seal tag Q9900588')).toBeInTheDocument();
  expect(screen.queryByTitle('Seal tag Q9901553')).toBeNull();
});

it('removes the previous links when the next date has no tag file', async () => {
  vi.mocked(getSealCtdMapTags)
    .mockResolvedValueOnce('SealCTD 319 340 Q9900588')
    .mockRejectedValueOnce(new Error('Unable to fetch'));
  const view = (date: string) => (
    <DataImageWithArgoAndSealCTDMap
      productId="sealCtd-sealTracks"
      src="/tracks.gif"
      regionCode="NSW"
      date={dayjs(date)}
    />
  );
  const { rerender } = render(view('20130605'), { wrapper: createQueryWrapper() });
  const image = screen.getByRole<HTMLImageElement>('img');
  Object.defineProperties(image, { naturalWidth: { value: 700 }, naturalHeight: { value: 540 } });
  image.width = 700;
  image.height = 540;
  fireEvent.load(image);
  await screen.findByTitle('Seal tag Q9900588');
  // Keep src unchanged so only the failed tags can remove the links.
  rerender(view('20130606'));
  await waitFor(() => expect(getSealCtdMapTags).toHaveBeenLastCalledWith('NSW', '20130606'));
  await waitFor(() => expect(screen.queryByTitle('Seal tag Q9900588')).toBeNull());
});

it('chooses the nearest overlapping seal or float while keyboard activation follows focus', async () => {
  vi.mocked(getSealCtdMapTags).mockResolvedValue(`Argo 100 200 1901831 235 aoml R1901831_235.nc
SealCTD 106 200 Q9901578
SealCTD 111 200 Q9901553
Argo 116 200 1901928 038 bodc R1901928_038.nc`);
  render(
    <DataImageWithArgoAndSealCTDMap
      productId="sealCtd-sealTracks"
      src="/tracks.gif"
      regionCode="NSW"
      date={dayjs('20220225')}
    />,
    { wrapper: createQueryWrapper() },
  );
  const image = screen.getByRole<HTMLImageElement>('img');
  Object.defineProperties(image, { naturalWidth: { value: 700 }, naturalHeight: { value: 540 } });
  image.width = 700;
  image.height = 540;
  vi.spyOn(image, 'getBoundingClientRect').mockReturnValue(new DOMRect(30, 50, 700, 540));
  fireEvent.load(image);
  const argo = await screen.findByTitle('Argo wmoId 1901831');
  const seal = screen.getByTitle('Seal tag Q9901578');
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  try {
    // Native image maps deliver clicks to the first matching area.
    fireEvent.click(argo, { detail: 1, clientX: 131, clientY: 390 });
    fireEvent(argo, new MouseEvent('pointermove', { bubbles: true, clientX: 135, clientY: 390 }));
    expect(argo).toHaveAttribute('title', 'Seal tag Q9901578');
    fireEvent.click(argo, { detail: 1, clientX: 135, clientY: 390 });
    fireEvent.pointerLeave(argo);
    expect(argo).toHaveAttribute('title', 'Argo wmoId 1901831');
    fireEvent.click(seal, { detail: 1, clientX: 140, clientY: 390 });
    // A missing float inside a seal's enlarged radius must not open the seal.
    fireEvent.click(screen.getByTitle('Seal tag Q9901553'), { detail: 1, clientX: 146, clientY: 390 });
    fireEvent.keyDown(seal, { key: 'Enter' });
    fireEvent.keyDown(argo, { key: ' ' });
    const floatUrl = '/product/argo?wmoid=1901831&cycle=235&depth=0-2000m&date=20220225';
    const sealUrl = '/product/seal-ctd-tags/10days?sealId=Q9901578&region=NSW&date=20220225';
    expect(open.mock.calls.map(([url]) => url)).toEqual([
      floatUrl,
      sealUrl,
      sealUrl.replace('Q9901578', 'Q9901553'),
      sealUrl,
      floatUrl,
    ]);
  } finally {
    open.mockRestore();
  }
});

describe('daily Argo availability', () => {
  const fetchTags = vi.mocked(getSealCtdMapTags);
  function setup(client = createTestQueryClient()) {
    const view = (date = '20220225', region = 'POLAR') => (
      <QueryClientProvider client={client}>
        <DataImageWithArgoAndSealCTDMap
          src={`/${region}/${date}.gif`}
          productId="sealCtd-sealTracks"
          regionCode={region}
          date={dayjs(date)}
        />
      </QueryClientProvider>
    );
    const { rerender } = render(view());
    function load() {
      const image = screen.getByRole<HTMLImageElement>('img');
      Object.defineProperties(image, { naturalWidth: { value: 750 }, naturalHeight: { value: 780 } });
      image.setAttribute('width', '750');
      image.setAttribute('height', '780');
      fireEvent.load(image);
    }
    load();
    return {
      client,
      change(date: string, region?: string) {
        rerender(view(date, region));
        load();
      },
    };
  }

  beforeEach(() => {
    fetchTags.mockReset().mockResolvedValue(tags);
    vi.spyOn(window, 'open').mockReturnValue(null);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('only links indexed floats and keeps seal navigation independent', async () => {
    setup();
    const area = await screen.findByTitle(valid);
    expect(screen.queryByTitle('Argo wmoId 1901928')).toBeNull();
    expect(area).toHaveAttribute('coords', '650,315,8');
    for (const key of ['click', 'Enter', ' ']) {
      vi.mocked(window.open).mockClear();
      if (key === 'click') fireEvent.click(area);
      else fireEvent.keyDown(area, { key });
      expect(window.open).toHaveBeenCalledExactlyOnceWith(
        '/product/argo?wmoid=1901831&cycle=235&depth=0-2000m&date=20220225',
        '_blank',
        'noopener,noreferrer',
      );
    }
    fireEvent.click(screen.getByTitle(seal));
    expect(window.open).toHaveBeenLastCalledWith(
      '/product/seal-ctd-tags/10days?sealId=Q9901553&region=POLAR&date=20220225',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('opens a visible seal drawn over a float without a profile', async () => {
    // A real pair from 25 February 2022, with the seal dot covering the float.
    fetchTags.mockResolvedValue(`SealCTD 0.40401 0.07660 Q9901572
Argo 0.41068 0.07522 7900925 016 csiro R7900925_016.nc`);
    const { client } = setup();
    const area = await screen.findByTitle('Seal tag Q9901572');
    await waitFor(() => expect(client.isFetching()).toBe(0));
    vi.spyOn(screen.getByRole('img'), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 750, 780));

    // On the seal dot, although the hidden float's centre is nearer.
    fireEvent(area, new MouseEvent('pointermove', { bubbles: true, clientX: 542, clientY: 343 }));
    expect(area).toHaveAttribute('title', 'Seal tag Q9901572');
    fireEvent.click(area, { detail: 1, clientX: 542, clientY: 343 });
    expect(window.open).toHaveBeenCalledExactlyOnceWith(
      '/product/seal-ctd-tags/10days?sealId=Q9901572&region=POLAR&date=20220225',
      '_blank',
      'noopener,noreferrer',
    );

    // Past the seal dot, the float is still the nearest marker.
    fireEvent.click(area, { detail: 1, clientX: 546, clientY: 343 });
    expect(window.open).toHaveBeenCalledOnce();
  });

  it('opens a visible seal drawn over part of a float with a profile', async () => {
    fetchTags.mockResolvedValue(`SealCTD 0.61091 0.10960 Q9901580
  Argo 0.60574 0.11892 7900896 081 csiro R7900896_081.nc`);
    fetchProfiles.mockResolvedValue({ data: html.replaceAll('1901831', '7900896').replace('_235', '_81') });
    setup();
    const float = await screen.findByTitle('Argo wmoId 7900896');
    vi.spyOn(screen.getByRole('img'), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 750, 780));

    // On the seal dot, although the float's centre is nearer.
    fireEvent.click(float, { detail: 1, clientX: 622, clientY: 327 });
    expect(window.open).toHaveBeenLastCalledWith(
      '/product/seal-ctd-tags/10days?sealId=Q9901580&region=POLAR&date=20220225',
      '_blank',
      'noopener,noreferrer',
    );

    // Outside the seal dot, the float still opens.
    fireEvent.click(float, { detail: 1, clientX: 621, clientY: 324 });
    expect(window.open).toHaveBeenLastCalledWith(
      '/product/argo?wmoid=7900896&cycle=81&depth=0-2000m&date=20220225',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('reuses cached daily profiles and keeps the indexed cycle spelling in the URL', async () => {
    const client = createTestQueryClient();
    client.setQueryData(
      ['argoProfiles', '20220225'],
      [
        { worldMeteorologicalOrgId: '1901928', cycle: '038', depth: '0-2000m', date: '20220225', coords: [] },
        { worldMeteorologicalOrgId: '1901831', cycle: '235', depth: '0-400m', date: '20220225', coords: [] },
      ],
    );
    setup(client);
    fireEvent.click(await screen.findByTitle('Argo wmoId 1901928'));
    expect(window.open).toHaveBeenCalledExactlyOnceWith(
      '/product/argo?wmoid=1901928&cycle=038&depth=0-2000m&date=20220225',
      '_blank',
      'noopener,noreferrer',
    );
    expect(screen.queryByTitle(valid)).toBeNull();
    expect(fetchProfiles).not.toHaveBeenCalled();
  });

  it('matches numeric cycles but rejects malformed tags, wrong cycles and wrong days', async () => {
    fetchTags.mockResolvedValue(tags + '\nArgo 0 0 1901831x 235\nArgo 0 0 1901831 235x\nArgo 0 0 1901831 236');
    fetchProfiles.mockResolvedValue({
      data:
        html +
        html.replace('20220225', '20220224').replace('_235', '_236') +
        html.replaceAll('1901831', '1901928').replace('_235', '_38'),
    });
    setup();
    fireEvent.click(await screen.findByTitle('Argo wmoId 1901928'));
    expect(window.open).toHaveBeenCalledWith(
      '/product/argo?wmoid=1901928&cycle=38&depth=0-2000m&date=20220225',
      '_blank',
      'noopener,noreferrer',
    );
    expect(screen.getAllByTitle(valid)).toHaveLength(1);
  });

  it.each([
    ['failed', 'error'],
    ['empty', '<map></map>'],
    ['invalid', 'no data'],
    ['wrong cycle', html.replace('_235', '_236')],
    ['wrong day', html.replace('20220225', '20220226')],
    ['invalid cycle', html.replace('_235', '_235x')],
  ])('keeps only seals for a pending then %s index', async (_, scenario) => {
    const pending = deferred<{ data: string }>();
    fetchProfiles.mockReturnValue(pending.promise);
    const { client } = setup();
    fireEvent.click(await screen.findByTitle(seal));
    expect(window.open).toHaveBeenCalledOnce();
    expect(screen.queryAllByTitle(/^Argo/)).toHaveLength(0);
    if (scenario === 'error') pending.reject(new Error('index unavailable'));
    else pending.resolve({ data: scenario });
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryAllByTitle(/^Argo/)).toHaveLength(0);
    expect(screen.getByTitle(seal)).toBeInTheDocument();
  });

  it('drops stale areas and ignores late tags after region changes, sharing one daily index', async () => {
    const pending = deferred<string>();
    fetchTags.mockResolvedValueOnce(tags).mockReturnValueOnce(pending.promise).mockResolvedValueOnce('');
    const { change, client } = setup();
    await screen.findByTitle(valid);
    change('20220225', 'NSW');
    expect(screen.queryAllByTitle(/^(Argo|Seal)/)).toHaveLength(0);
    change('20220225', 'GAB');
    pending.resolve(tags);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryAllByTitle(/^(Argo|Seal)/)).toHaveLength(0);
    expect(fetchProfiles).toHaveBeenCalledOnce();
    expect(fetchTags).toHaveBeenCalledTimes(3);
  });

  it('ignores a late profile index after changing days', async () => {
    const pending = deferred<{ data: string }>();
    fetchProfiles.mockReturnValueOnce(pending.promise).mockResolvedValueOnce({ data: '' });
    const { change, client } = setup();
    await screen.findByTitle(seal);
    change('20220226');
    fireEvent.click(await screen.findByTitle(seal));
    expect(window.open).toHaveBeenCalledWith(
      '/product/seal-ctd-tags/10days?sealId=Q9901553&region=POLAR&date=20220226',
      '_blank',
      'noopener,noreferrer',
    );
    pending.resolve({ data: html });
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryAllByTitle(/^Argo/)).toHaveLength(0);
  });

  function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  it('removes a previous link while the new day loads, keeping the seal available', async () => {
    const pending = deferred<{ data: string }>();
    fetchProfiles.mockResolvedValueOnce({ data: html }).mockReturnValueOnce(pending.promise);
    const { change, client } = setup();
    await screen.findByTitle(valid);
    change('20220226');
    await screen.findByTitle(seal);
    expect(screen.queryByTitle(valid)).toBeNull();
    pending.resolve({ data: '<map></map>' });
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.queryByTitle(valid)).toBeNull();
  });

  it('skips the daily index when there are only seals', async () => {
    fetchTags.mockResolvedValue('SealCTD 0.28888 0.26949 Q9901553');
    setup();
    await screen.findByTitle(seal);
    expect(fetchProfiles).not.toHaveBeenCalled();
  });
});
