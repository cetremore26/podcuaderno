/** The account of the student (GET /api/v1/account): what "Mi cuenta" shows (CU-07, sketch B29). */
export interface Account {
  readonly email: string;
  /** ISO-8601 instant. */
  readonly createdAt: string;
  /** Null for an account created before consents were recorded. */
  readonly privacyPolicyVersion: string | null;
  readonly privacyPolicyAcceptedAt: string | null;
}
