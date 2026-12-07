import type { Page } from '@playwright/test';
import {
  registerArgoMocks,
  registerCurrentMetersCalendarMocks,
  registerImageMapTooltipMocks,
  registerNewsImageMocks,
  registerSurfaceWavesMocks,
} from '../mocks';

export class MockApi {
  constructor(private readonly page: Page) {}

  async useImageMapTooltipMocks(): Promise<void> {
    if (process.env.E2E_SMOKE === 'true') {
      return;
    }

    await registerImageMapTooltipMocks(this.page);
  }

  async useSurfaceWavesMocks(): Promise<void> {
    await registerSurfaceWavesMocks(this.page);
  }

  async useCurrentMetersCalendarMocks(): Promise<void> {
    await registerCurrentMetersCalendarMocks(this.page);
  }

  async useArgoMocks(latestDate: string): Promise<void> {
    await registerArgoMocks(this.page, latestDate);
  }

  async useNewsImageMocks(): Promise<void> {
    await registerNewsImageMocks(this.page);
  }
}
