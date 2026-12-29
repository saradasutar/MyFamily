# MyFamily 24-hour inactivity (FE 1.1.02)

The frontend stores only a session token and the last genuine activity time on this browser/device. The server still validates the token on every protected request. Closing the browser/app does not renew the activity time or revoke the session. Manual logout, 24 hours of inactivity, changed/revoked credentials, disabled accounts, and storage clearing end access. The Android WebView must keep DOM storage enabled (the existing wrapper does). Do not save a password or OTP.

## Verify the deployed Google Apps Script

1. In MyFamily Admin → Family settings, choose the 24-hour inactivity timeout, keep the session until inactivity, and save. If the existing Apps Script accepts 1440 and the new bootstrap returns `settings.sessionIdleMinutes = 1440`, no code replacement is required.
2. If the live backend rejects 1440, **do not overwrite it from an older code snapshot**. In the current project, inspect its existing session constants, `validSessionIdleMinutes_`, `sessionIdleMinutes_`, token validation and login token expiry. Preserve all current security logic, hashed tokens, explicit revocation and account checks. Allow 1440 as an accepted idle setting, make 1440 the default, retain the existing shorter options if other clients use them, and ensure the existing hard session limit is not under 24 hours. Update the idle label to say “24 hours” for 1440. For the requested family policy, set the server's existing session idle property/settings to 1440 through the administrator's settings; never bypass authentication or expiry.
3. Deploy a new version of the **current** Apps Script and verify the public deployment. Verify actual server behavior on a test account: reopen at 6 hours, exercise a request just before 24 hours, confirm expiry at or beyond 24 hours without intervening activity. Also verify manual sign-out and revoked sessions fail server-side.
4. Server expiration is authoritative; a stricter server configuration or a revoked/hard-expired token can require sign-in earlier. FE 1.1.02 does not replace the private Apps Script or modify saved settings automatically.

The frontend tests use a simulated backend and cannot establish actual live server policy. No real expense or login is created by the tests.
