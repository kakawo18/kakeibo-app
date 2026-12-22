import { expect, test } from './fixtures';

/**
 * 日本語の書体は100個以上のファイルに分かれている。next/font の preload の指定を誤ると、
 * 使わない分まで起動のたびに全部読む（IBM Plex Sans JP に替えたとき、365件・約4MB になった）。
 */
test('書体を先読みしすぎない', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const preloads = html.match(/<link rel="preload"[^>]*as="font"/g) ?? [];
  expect(preloads.length).toBeLessThanOrEqual(10);
});
