Check that a learner can sign in and navigate every main tab.

1. On the Sign-In screen, fill "Email address" with `qa+clerk_test@example.com` and tap "Continue with Email". Save a screenshot.
2. On the verification screen, fill "Verification code" with `424242` and tap "Verify and continue".
3. Wait for the "Learn" tab to load. Confirm the heading "Learn" and the French, German, and Spanish courses are visible. Save a screenshot.
4. Tap the "Modules" tab in the bottom tab bar. Confirm the "Modules" screen renders cleanly with no error. Save a screenshot.
5. Tap the "Account" tab in the bottom tab bar. Confirm the "Account" screen renders the profile, Subscription, and Appearance sections cleanly. Save a screenshot.

Out of scope for this lane: do not edit the profile name, do not open external browser checkout, do not sign out, and do not delete the account.

Pass condition: sign-in completes and all three main tabs (Learn, Modules, Account) render content without errors.
