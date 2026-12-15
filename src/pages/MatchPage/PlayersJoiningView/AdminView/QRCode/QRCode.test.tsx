import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { QRCode } from './QRCode';

describe('QRCode', () => {
  describe('when it is rendered', () => {
    it('shows the match key and a QR code pointing to the share link', () => {
      render(<QRCode matchKey="ABC123" />);

      expect(screen.getByText('ABC123')).toBeInTheDocument();

      const qrImage = screen.getByRole('img', { name: 'código QR' });
      const qrUrl = new URL(qrImage.getAttribute('src') ?? '');

      expect(qrUrl.searchParams.get('data')).toBe(`${window.location.href}#ABC123`);
    });
  });

  describe('when the key is copied', () => {
    it('writes the share link to the clipboard', async () => {
      const user = userEvent.setup();
      const writeText = vi.spyOn(navigator.clipboard, 'writeText');

      render(<QRCode matchKey="ABC123" />);

      await user.click(screen.getByRole('button'));

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(`${window.location.href}#ABC123`);
      });
    });
  });
});
