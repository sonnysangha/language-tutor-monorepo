Check that a learner can browse a language course and open the free first lesson.

1. Sign in using `qa+clerk_test@example.com` and verification code `424242` (see App facts). Wait for the "Learn" tab to load. Save a screenshot.
2. Tap the "French" course card ("with Camille"). Wait for the "Modules" screen to open with the French modules. Save a screenshot.
3. Tap the first free lesson in Module 1 (it does not have a locked Pro badge). Wait for the lesson screen to load. Save a screenshot.
4. Confirm the lesson screen renders the lesson title, phrase/prompt content, and interactive controls with no crash or error state. Save a screenshot.

Out of scope for this lane: do not grant microphone permissions if an OS dialog blocks progress (dismiss or note it), do not open locked Pro lessons, do not sign out, and do not delete the account.

Pass condition: the French course opens its modules and the first free lesson loads cleanly without errors.
