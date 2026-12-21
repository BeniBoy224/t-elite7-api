import { createHash } from 'node:crypto'

/** Shared look and contact details of the public web pages (/privacy, /support). */

/** Who is responsible for the data, and where people write to. Both are public. */
export const OPERATOR = 'TODO_OPERATOR'
export const CONTACT_EMAIL = 'TODO_CONTACT_EMAIL'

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
export const PUBLIC_PAGE_CSP =
  `default-src 'none'; style-src 'sha256-${createHash('sha256').update(STYLE).digest('base64')}'; ` +
  `base-uri 'none'; form-action 'none'; frame-ancestors 'none'`

// Cloudflare hides email addresses behind a script, which the policy above
// blocks. The email_off comments tell it to leave the address readable.
export const EMAIL_LINK = `<!--email_off--><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a><!--/email_off-->`

export function publicPage(title: string, subtitle: string, body: string) {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${STYLE}</style>
</head>
<body>
<header><div>
<h1>${title}</h1>
<p>${subtitle}</p>
</div></header>
<main>
${body}</main>
</body>
</html>
`
}
