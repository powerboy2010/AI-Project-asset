/** Failed logins in a row before the account (username) is throttled. */
export const MAX_FAILED_LOGINS = 5;
/** How long a throttled username must wait. */
export const LOGIN_LOCK_MS = 5 * 60 * 1000;
/** Session lifetime (absolute). A working day plus margin. */
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
/** Only write lastSeenAt this often, to avoid a DB write on every request. */
export const SESSION_TOUCH_MS = 5 * 60 * 1000;
export const SESSION_COOKIE = "asset_session";
/** Minimum password length for user-chosen passwords. */
export const MIN_PASSWORD_LENGTH = 8;
