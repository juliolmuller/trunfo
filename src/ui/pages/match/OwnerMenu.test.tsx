import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildMatch } from '~/test/factories';
import { renderWithTheme } from '~/test/render';

import { OwnerMenu } from './OwnerMenu';
import { type MatchView } from './types';

vi.mock('~/data/firebase', () => ({ auth: {}, db: {} }));

describe('OwnerMenu', () => {
  const view: MatchView = {
    canManage: true,
    currentHand: null,
    hands: [],
    isOwner: true,
    match: buildMatch(),
    me: null,
    playerById: () => undefined,
    rows: [],
    user: null,
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens below the button, aligned to its right edge', () => {
    renderWithTheme(<OwnerMenu view={view} />);

    const button = screen.getByRole('button', { name: 'Ações do dono do jogo' });

    // jsdom has no layout: the button gets a place, and the menu a size.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(900, 100, 40, 40));
    fireEvent.click(button);

    expect(screen.getByRole('menu').parentElement).toHaveStyle({ left: '740px', top: '140px' });
  });
});
