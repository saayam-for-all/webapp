# Profile address validation (#1967)

Personal Information verifies the street and city in the selected state and
country before updating `personalInfo` in local storage. It still does not write
profile addresses to a backend API. This adapts the proposal by KanishkKumar11 in
[PR #1969](https://github.com/saayam-for-all/webapp/pull/1969) to the current `test`
branch, which stores country/state ISO codes and uses the `profile` namespace.

## Service configuration

Set `VITE_ADDRESS_VERIFICATION_URL` in your deployment environment (or `.env.local`
for development) to the search endpoint of a Nominatim-compatible service approved
for handling profile addresses, for example a self-hosted instance or an application
proxy backed by an appropriate provider. Restart Vite after changing the variable;
production builds must receive it at build time. Do not put service credentials
in a `VITE_` variable: those values are public in the browser bundle.

There is intentionally no public-service default. The
[public Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/)
prohibits submitting personal or confidential data. Its public endpoint also has
an application-wide maximum of one request per second, requires identification
and attribution, and forbids autocomplete. A client-side limiter cannot enforce
an application-wide quota. Production service configuration is required before
this change can be deployed for real profile addresses.

The configured service must support browser requests (or use a same-origin proxy),
structured `street`, `city`, `state`, `countrycodes`, `postalcode`, `accept-language`,
`format=jsonv2`, `addressdetails=1`, and `limit=5` parameters, returning the
Nominatim JSON array including address components. No lookup occurs while typing.
Successful lookups are cached in memory for five minutes, with at most 20 entries.
Requests time out after ten seconds and are aborted when leaving the component.

## Matching and limitations

- A result must match the street, city/locality, state (name or ISO subdivision
  code), and country code. An entered house number must also match.
- Case, diacritics, common English road abbreviations, and house numbers before
  or after a street name are handled. Unicode street/city names and alphanumeric
  postal codes are accepted by the form.
- Simple English numbered roads from First through Twelfth are normalized before
  lookup and comparison (for example, Fifth Avenue becomes 5th Avenue). Compound
  names such as First Nations Road and Twenty-First Street are left unchanged.
- New York City and NYC are treated as New York only within New York state, US.
  Other city names are not loosely matched or stripped of the word "City".
  The user's original spelling is retained in the saved profile.
- The city is not rejected based on the incomplete `country-state-city` dataset.
- A supplied postal code is included in the structured search. Response matching
  checks the street and locality in the selected state and country. Apartment or
  address line 2 is saved locally and omitted from the search.
- Geocoder coverage and naming differences can prevent verification of a real
  address. A no-match response means the address could not be verified, rather
  than proving it does not exist. No-match and service-unavailable messages differ.
- Missing configuration or service failures keep the form editable for retry and
  leave saved data and the saved-address flag unchanged.
- New messages are in `profile.json`, with English, French, and Spanish strings.
  Other supported languages use the existing English fallback.

## Local verification

```sh
npm test -- --runInBand
npm run build
npx eslint src/pages/Profile/addressValidation.js src/pages/Profile/addressValidation.test.js src/pages/Profile/PersonalInformation.address.test.jsx src/pages/Profile/PersonalInformation.jsx
```

The component integration tests exercise real i18next resources and the actual
save handler, using mocked network responses. They cover saved-data preservation,
country/state codes and legacy names, translated errors, international input,
duplicate saves, cancellation, and retries. Utility tests cover response matching,
timeouts, malformed responses, and caching. Live browser verification uses public
landmark data only; fixture responses separately exercise pending/failure states.

## Validation evidence

- Full Jest run (November 23 follow-up): 90 suites, 1,263 tests, and 24 snapshots passed.
- Focused profile/address run: 81 tests passed.
- Production build passed; Vite reports a large-bundle warning.
- Changed JavaScript files have zero ESLint errors. The profile component retains
  its two existing warnings (mixed exports and an unnecessary hook dependency).
  Repository-wide lint reports 576 errors and 29 warnings in the existing baseline.
- Prettier and `git diff --check` passed.
- Signed-in testing in the actual local app covered required fields, a live public
  landmark lookup, city mismatch, pending-control locking, Cancel, persistence,
  missing service configuration, a simulated outage, stale-error clearing, and
  successful retry after recovery.
- Live testing used the Empire State Building address through a temporary local
  proxy restricted to known public landmark inputs, with upstream throttling and
  caching. Personal profile data was not sent to the public geocoder. Test data,
  endpoint overrides, and temporary browser instrumentation were restored/removed.

The November 23 regression tests also cover equivalent street/city spellings,
shared caching for those spellings, rejection of nearby but different addresses,
malformed candidates before a valid result, and responses arriving after abort.
The full lint result remains the documented baseline above.

### Follow-up live browser checks (November 23)

Testing used the actual signed-in production preview and a temporary local proxy
restricted to the Empire State Building public address. The proxy throttled and
cached live Nominatim responses; outage, delay, and timeout modes were simulated.

- Required empty fields prevented lookup (zero verification requests).
- `350 Fifth Avenue, New York City, NY` verified and saved through the form;
  the original entered spelling and ISO state/country codes survived a reload.
- A Phoenix city mismatch showed the mismatch message without overwriting the
  saved address or address flag. Cancel restored the saved values.
- A simulated HTTP 503 kept Save enabled and preserved saved data. Editing cleared
  the stale error; retry after recovery successfully saved `350 5th Ave, New York`.
- During a delayed response, inputs, Save, and Cancel were disabled and pending
  feedback was visible. The retry issued exactly one verification request.
- A response delayed beyond ten seconds produced the retryable unavailable
  message, re-enabled Save, and preserved the previous saved address.
- Leaving the form during a pending save aborted its request (`net::ERR_ABORTED`)
  without changing saved data. A native unsaved-changes confirmation required
  manual dismissal during an earlier navigation attempt; the cancellation check
  was then repeated successfully without a dirty edit.
- Original `personalInfo` and `addressFlag` values were restored and verified.
  The temporary proxy was stopped and the normal build configuration restored.

The browser blocked a translation-file request in Vite development mode, so live
checks used the bundled production preview. Authentication restoration after
reload waited for the app's existing backend initialization requests. Neither
workaround changes application behavior or the address-validation source.

The production endpoint is still unresolved. Without configuration, this proposed
implementation blocks saving and preserves existing data. This limitation should
be resolved before the draft PR is marked ready for merge.
