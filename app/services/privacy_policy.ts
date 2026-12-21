import { createHash } from 'node:crypto'

/**
 * The public privacy policy, served at /privacy. Apple needs this address for
 * TestFlight and the App Store. If the apps or the API start collecting
 * something new, or a new company handles the data, update it here and change
 * LAST_UPDATED.
 */

/** Who is responsible for the data, and where people write to. Both are public. */
export const OPERATOR = 'TODO_OPERATOR'
export const CONTACT_EMAIL = 'TODO_CONTACT_EMAIL'
const LAST_UPDATED = '21 December 2026'

const STYLE = `
:root { color-scheme: light; }
body { margin: 0; background: #f3f3f3; color: #353535; font: 17px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
header { background: #2e2e2e; color: #fff; border-bottom: 4px solid #970101; }
header div, main { max-width: 44rem; margin: 0 auto; padding: 1.5rem 1.25rem; }
h1 { margin: 0; font-size: 1.8rem; line-height: 1.25; }
header p { margin: .4rem 0 0; color: #cdcdcd; }
main { background: #fff; padding-bottom: 3rem; }
h2 { margin: 2.2rem 0 .5rem; font-size: 1.25rem; line-height: 1.3; }
p, ul { margin: .6rem 0; }
ul { padding-left: 1.3rem; }
li { margin: .35rem 0; }
a { color: #970101; overflow-wrap: anywhere; }
`

/** Only our own style sheet may load: no scripts, pictures or outside files. */
export const PRIVACY_CSP =
  `default-src 'none'; style-src 'sha256-${createHash('sha256').update(STYLE).digest('base64')}'; ` +
  `base-uri 'none'; form-action 'none'; frame-ancestors 'none'`

// Cloudflare hides email addresses behind a script, which the policy above
// blocks. The email_off comments tell it to leave the address readable.
const EMAIL = `<!--email_off--><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a><!--/email_off-->`

export const PRIVACY_PAGE = `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>T-Elite7 privacy policy</title>
<style>${STYLE}</style>
</head>
<body>
<header><div>
<h1>T-Elite7 privacy policy</h1>
<p>Last updated ${LAST_UPDATED}</p>
</div></header>
<main>
<p>T-Elite7 is a work system for managing stock, equipment, jobs and customers. This policy covers the T-Elite7 phone app, the Windows app and the online service they connect to. It explains what personal information they use, why, where it is kept and what your rights are.</p>
<p>T-Elite7 is for staff who have been given an account. There is no public sign-up. It has no adverts and no advertising or analytics trackers, and we do not sell personal information.</p>

<h2>Who is responsible</h2>
<p>${OPERATOR} is responsible for the personal information in T-Elite7 (the "data controller"). For any question or request about it, email ${EMAIL}.</p>

<h2>What we collect about people who use T-Elite7</h2>
<ul>
<li><strong>Account details:</strong> your name, email address, what you are allowed to do in the system, and when you last signed in. An administrator enters these when they create your account.</li>
<li><strong>Passwords and shared PC PINs:</strong> stored only in a scrambled (hashed) form that we cannot read.</li>
<li><strong>Your work in the system:</strong> stock you check in or out, items you hold, jobs you are assigned to or complete, parts you use, and notes you write.</li>
<li><strong>Security records:</strong> sign-ins, failed sign-ins and changes to records, with the date, time and IP address. We also keep the type or name of the device used to sign in.</li>
</ul>

<h2>What we collect about customers</h2>
<ul>
<li><strong>Contact details:</strong> company name, contact name, email address, phone number, address and notes.</li>
<li><strong>Equipment and job records:</strong> machines, where they are, their service history and the work done on them.</li>
<li><strong>Signatures:</strong> when a job is finished, the person signing it off may give their name and draw a signature on the screen. We keep both with the job's service sheet, with the date and time.</li>
</ul>
<p>This comes from the customer, or from staff who deal with them.</p>

<h2>Camera, photos, Face ID and fingerprint</h2>
<ul>
<li><strong>Camera:</strong> used to scan barcodes and serial numbers, and to take product pictures. Scanning happens on your phone, and the camera image is not saved or sent to us. Only the code that was read is used.</li>
<li><strong>Photos:</strong> we only receive the pictures you choose or take for a product. We do not look through the rest of your photos. A picture file can contain extra details added by your phone, such as when or where it was taken. We do not use those details.</li>
<li><strong>Face ID or fingerprint:</strong> optional, and only for unlocking the app. Your phone does the check and tells the app yes or no. We never receive your face or fingerprint data.</li>
<li><strong>Phone app PIN:</strong> kept in your phone's secure storage and never sent to us.</li>
</ul>
<p>You can turn off camera, photo or Face ID access at any time in your phone's settings. The rest of the app will still work.</p>
<p>The apps also keep a few things on your device so they work properly, such as your email address and your sign-in.</p>
<p>Our server, including this web page, sets one short-lived technical cookie. It is not used to track you.</p>

<h2>Why we use it, and our legal reasons</h2>
<ul>
<li><strong>To run the business:</strong> tracking stock and equipment, planning and recording jobs, and looking after customers. Our legal reason is our legitimate interest in running the business properly, or carrying out a contract with you.</li>
<li><strong>To show that work was done and agreed:</strong> service records and signatures. Our legal reason is our legitimate interest in having a reliable record, or carrying out a contract with you.</li>
<li><strong>To keep the system secure:</strong> checking who is signing in, limiting repeated attempts and recording changes. Our legal reason is our legitimate interest in protecting the information.</li>
<li><strong>To meet the law:</strong> where we have to keep or provide records.</li>
</ul>
<p>Staff need an account to use T-Elite7, so we cannot provide access without a name and email address. We do not make decisions about people by automated means alone.</p>

<h2>Who can see it</h2>
<p>Staff with a T-Elite7 account can see the information their permissions allow, and some can export it to a file for work. We also use these companies to run the service:</p>
<ul>
<li><strong>DigitalOcean</strong> hosts the server, the database, and stored pictures and signatures.</li>
<li><strong>Cloudflare</strong> protects the connection between the apps and our server. Information passes through its network, including your IP address.</li>
</ul>
<p>They may use the information only to provide their service to us, and they must protect it to at least the standard described in this policy. We may also share information if the law requires it.</p>
<p>If you install the app through Apple's App Store or TestFlight, Apple handles your information under its own privacy policy.</p>

<h2>Where it is kept</h2>
<p>The server and database are in London, in the United Kingdom. DigitalOcean and Cloudflare are based in the United States and work internationally, so some information may be handled outside the UK. When that happens, it is protected by safeguards that UK data protection law recognises, such as approved contract terms.</p>
<p>Information is encrypted while it travels between the apps and the server. Access needs a sign-in and is limited by each person's permissions.</p>

<h2>How long we keep it</h2>
<ul>
<li><strong>Accounts:</strong> until the person no longer needs access and an administrator deletes the account.</li>
<li><strong>Stock, job, customer and service records, including signatures:</strong> for as long as we need them to support the equipment, deal with warranties or disputes, and meet legal duties. A person's name can stay on past work records after their account is deleted, so the history remains accurate.</li>
<li><strong>Security records:</strong> for as long as we need them to investigate problems and protect the system.</li>
<li><strong>Sign-ins:</strong> the phone app signs you out after 3 weeks without use. A Windows laptop set to keep you signed in does so after 90 days without use.</li>
</ul>
<p>Deleted information can remain in database backups for a short time before those are replaced.</p>

<h2>Your rights</h2>
<p>Under UK data protection law you can ask us to:</p>
<ul>
<li>give you a copy of the information we hold about you</li>
<li>correct anything that is wrong</li>
<li>delete your account or your information</li>
<li>limit how we use it, or stop using it where we rely on legitimate interests</li>
<li>give you information you provided in a form you can take elsewhere, in some cases.</li>
</ul>
<p>Email ${EMAIL}. It is free, and we will reply within one month. Sometimes we may need to keep certain records, for example to meet a legal duty. If so, we will tell you why.</p>

<h2>Complaints</h2>
<p>If you are unhappy with how we have used your information, please email us at the address above. We will confirm we have received your complaint within 30 days, look into it and tell you the outcome.</p>
<p>You can also complain to the UK's data protection regulator, the Information Commissioner's Office, at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk/make-a-complaint</a> or on 0303 123 1113.</p>

<h2>Children</h2>
<p>T-Elite7 is a workplace system. It is not meant for children.</p>

<h2>Changes to this policy</h2>
<p>If we change how T-Elite7 uses personal information, we will update this page and the date at the top.</p>
</main>
</body>
</html>
`
