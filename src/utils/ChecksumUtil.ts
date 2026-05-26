export const ChecksumUtil = {
  async computeSHA256(text: string): Promise<string> {
    const encoder = new TextEncoder();
    const buffer = await crypto.subtle.digest('SHA-256', encoder.encode(text));
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  },

  async verify(text: string, expectedHash: string): Promise<boolean> {
    const computed = await ChecksumUtil.computeSHA256(text);
    return computed === expectedHash;
  },
};
