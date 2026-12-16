import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import News from './News';

it('links all 20 Gliders references to maps and mission data', () => {
  const { container } = render(
    <MemoryRouter>
      <News />
    </MemoryRouter>,
  );
  const links = [
    ...container.querySelectorAll<HTMLAnchorElement>('a[href^="/product/gliders"], a[href^="/map/gliders"]'),
  ];
  expect(links).toHaveLength(20);
  expect(links.map((link) => link.getAttribute('href'))).toEqual(
    expect.arrayContaining([
      '/product/gliders?missionId=TwoRocks20240115%405.01&window=4d&date=2024012800',
      '/product/gliders?missionId=ForsterA20210329%405.01&window=30d&date=2021041400',
      '/product/gliders?view=ts&diagramId=sl_Cooktown20160322_nrt',
      '/map/gliders?year=2018&platform=sl&mode=delayed',
    ]),
  );
});
