import { EMAIL_LINK, publicPage } from '#services/public_page'

/** The public support page, served at /support. Apple needs it as the Support URL. */
export const SUPPORT_PAGE = publicPage(
  'T-Elite7 support',
  'Help with the phone app and the Windows app',
  `<p>T-Elite7 is a work system for managing stock, equipment, jobs and customers.</p>

<h2>Contact us</h2>
<p>Email ${EMAIL_LINK}. Please say which phone or PC you are using, what you were doing and what message you saw. A screenshot helps. Never send your password or PIN.</p>

<h2>Getting an account</h2>
<p>T-Elite7 is for staff who have been given an account, so there is no public sign-up. Ask your T-Elite7 administrator to add you.</p>

<h2>I can't sign in</h2>
<ul>
<li>Check your email address and password, and that you are connected to the internet.</li>
<li>After several wrong passwords, sign-in is paused for a while. Wait for the time shown, then try again.</li>
<li>If you have forgotten your password, ask your administrator to set a new one.</li>
</ul>

<h2>I forgot my phone app PIN</h2>
<p>On the PIN screen, tap "Forgot PIN? Sign in with your password".</p>

<h2>The scanner doesn't work</h2>
<p>Check that T-Elite7 is allowed to use the camera in your phone's settings. Hold the barcode steady in good light.</p>

<h2>Deleting your account</h2>
<p>Ask your administrator, or email us at the address above.</p>

<h2>Privacy</h2>
<p>Read the <a href="/privacy">T-Elite7 privacy policy</a>.</p>
`
)
