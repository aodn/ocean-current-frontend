import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import News from './News';

it('keeps the 20 Gliders News links on the existing placeholder', () => {
  const { container } = render(
    <MemoryRouter>
      <News />
    </MemoryRouter>,
  );
  expect(container.querySelectorAll('a[href="/coming-soon?product=gliders"]')).toHaveLength(20);
});
