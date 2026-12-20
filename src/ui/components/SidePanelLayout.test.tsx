import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { renderWithTheme } from '~/test/render';

import { SidePanelLayout } from './SidePanelLayout';

const KEY = 'test.panel.width';

function renderLayout(): void {
  renderWithTheme(
    <SidePanelLayout
      panel={<p>Painel</p>}
      resizeLabel="Largura do painel"
      storageKey={KEY}
      defaultWidth={400}
      minWidth={300}
    >
      <p>Conteúdo</p>
    </SidePanelLayout>,
  );
}

function divider(): HTMLElement {
  return screen.getByRole('separator', { name: 'Largura do painel' });
}

describe('SidePanelLayout', () => {
  beforeEach(() => {
    window.innerWidth = 1440;
  });

  afterEach(() => localStorage.clear());

  it('shows the panel beside the page', () => {
    renderLayout();

    expect(screen.getByRole('complementary')).toHaveTextContent('Painel');
    expect(screen.getByText('Conteúdo')).toBeInTheDocument();
  });

  it('starts at the default width', () => {
    renderLayout();

    expect(divider()).toHaveAttribute('aria-valuenow', '400');
  });

  it('widens the panel with the right arrow and keeps the width on this device', async () => {
    renderLayout();

    divider().focus();
    await userEvent.keyboard('{ArrowRight}');

    expect(divider()).toHaveAttribute('aria-valuenow', '416');
    expect(localStorage.getItem(KEY)).toBe('416');
  });

  it('never narrows the panel below its minimum', async () => {
    renderLayout();

    divider().focus();
    await userEvent.keyboard('{Home}{ArrowLeft}');

    expect(divider()).toHaveAttribute('aria-valuenow', '300');
  });

  it('never widens the panel past half the screen', async () => {
    renderLayout();

    divider().focus();
    await userEvent.keyboard('{End}{ArrowRight}');

    expect(divider()).toHaveAttribute('aria-valuenow', '720');
  });

  it('goes back to the default width on a double click', async () => {
    localStorage.setItem(KEY, '600');
    renderLayout();

    fireEvent.doubleClick(divider());

    expect(divider()).toHaveAttribute('aria-valuenow', '400');
  });
});
