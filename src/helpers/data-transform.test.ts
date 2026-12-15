import { describe, expect, it } from 'vitest';

import { fileToBase64 } from './data-transform';

describe('fileToBase64', () => {
  describe('when the file can be read', () => {
    it('resolves a base64 data URL with the file content', async () => {
      const file = new File(['hello'], 'hello.txt', { type: 'text/plain' });

      await expect(fileToBase64(file)).resolves.toBe('data:text/plain;base64,aGVsbG8=');
    });
  });

  describe('when the file has no content', () => {
    it('resolves an empty base64 payload', async () => {
      const file = new File([], 'empty.txt', { type: 'text/plain' });

      await expect(fileToBase64(file)).resolves.toBe('data:text/plain;base64,');
    });
  });
});
