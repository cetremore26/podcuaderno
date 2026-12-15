import { expect, test, type APIRequestContext } from '@playwright/test';

/** Mailpit of the docker compose stack; without it the specs that read emails are skipped. */
export const MAILPIT_URL = process.env.MAILPIT_URL;

/** Skips the calling spec file when the full stack is not running. */
export function needsStack(): void {
  test.skip(!MAILPIT_URL, 'Needs the docker compose stack (E2E_BASE_URL and MAILPIT_URL).');
}

interface MailpitSearch {
  readonly messages: readonly { readonly ID: string }[];
}

/** Link found in the latest email to that address whose subject contains the text (Mailpit API). */
export async function linkFromEmail(
  request: APIRequestContext,
  email: string,
  subject: string,
  pathMarker: string,
): Promise<string> {
  let messageId = '';
  await expect
    .poll(
      async () => {
        const response = await request.get(`${MAILPIT_URL}/api/v1/search`, {
          params: { query: `to:"${email}" subject:"${subject}"` },
        });
        messageId = ((await response.json()) as MailpitSearch).messages[0]?.ID ?? '';
        return messageId;
      },
      { timeout: 20_000 },
    )
    .not.toBe('');
  const response = await request.get(`${MAILPIT_URL}/api/v1/message/${messageId}`);
  const message = (await response.json()) as { Text: string };
  const link = message.Text.split(/\s+/).find((word) => word.includes(pathMarker));
  expect(link, `${pathMarker} link in the email`).toBeTruthy();
  return link ?? '';
}

/** Deletes every email sent to that address (Mailpit API). */
export async function deleteEmailsTo(request: APIRequestContext, email: string): Promise<void> {
  const response = await request.delete(`${MAILPIT_URL}/api/v1/search`, {
    params: { query: `to:"${email}"` },
  });
  expect(response.ok(), 'emails deleted from Mailpit').toBe(true);
}
