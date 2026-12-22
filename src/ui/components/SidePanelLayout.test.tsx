import { ThemeProvider } from '@mui/material/styles';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { renderWithTheme } from '~/test/render';
import { theme } from '~/ui/theme/theme';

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

  it('follows the screen when it gets narrower', () => {
    localStorage.setItem(KEY, '700');
    renderLayout();

    act(() => {
      window.innerWidth = 1000;
      window.dispatchEvent(new Event('resize'));
    });

    expect(divider()).toHaveAttribute('aria-valuenow', '500');
    expect(divider()).toHaveAttribute('aria-valuemax', '500');
  });

  it('leaves the page alone when there is no panel', () => {
    renderWithTheme(
      <SidePanelLayout resizeLabel="Largura do painel" storageKey={KEY}>
        <p>Conteúdo</p>
      </SidePanelLayout>,
    );

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    expect(screen.getByText('Conteúdo')).toBeInTheDocument();
  });

  it('resizes the panel when the divider is dragged, and keeps the width', () => {
    renderLayout();

    fireEvent.pointerDown(divider(), { button: 0, clientX: 400, pointerId: 1 });
    fireEvent.pointerMove(divider(), { clientX: 520, pointerId: 1 });

    expect(divider()).toHaveAttribute('aria-valuenow', '520');
    expect(localStorage.getItem(KEY)).toBeNull();

    fireEvent.pointerUp(divider(), { clientX: 520, pointerId: 1 });

    expect(localStorage.getItem(KEY)).toBe('520');
  });

  it('drops a drag when the panel goes away mid-drag', () => {
    const layout = (withPanel: boolean): ReactElement => (
      <ThemeProvider theme={theme}>
        <SidePanelLayout
          panel={withPanel ? <p>Painel</p> : undefined}
          resizeLabel="Largura do painel"
          storageKey={KEY}
        >
          <p>Conteúdo</p>
        </SidePanelLayout>
      </ThemeProvider>
    );
    const view = render(layout(true));

    fireEvent.pointerDown(divider(), { button: 0, clientX: 400, pointerId: 1 });
    fireEvent.pointerMove(divider(), { clientX: 600, pointerId: 1 });
    view.rerender(layout(false));
    view.rerender(layout(true));

    expect(divider()).toHaveAttribute('aria-valuenow', '400');

    fireEvent.pointerMove(divider(), { clientX: 700, pointerId: 1 });
    fireEvent.pointerUp(divider(), { clientX: 700, pointerId: 1 });

    expect(divider()).toHaveAttribute('aria-valuenow', '400');
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('keeps a dragged width within the screen when the screen shrinks mid-drag', () => {
    renderLayout();

    fireEvent.pointerDown(divider(), { button: 0, clientX: 400, pointerId: 1 });
    fireEvent.pointerMove(divider(), { clientX: 720, pointerId: 1 });
    act(() => {
      window.innerWidth = 1000;
      window.dispatchEvent(new Event('resize'));
    });
    fireEvent.pointerUp(divider(), { clientX: 720, pointerId: 1 });

    expect(localStorage.getItem(KEY)).toBe('500');
  });

  it('goes back to the default width on a double click', async () => {
    localStorage.setItem(KEY, '600');
    renderLayout();

    fireEvent.doubleClick(divider());

    expect(divider()).toHaveAttribute('aria-valuenow', '400');
  });
});
