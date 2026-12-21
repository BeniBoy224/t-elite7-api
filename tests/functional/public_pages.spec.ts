import { test } from '@japa/runner'
import { CONTACT_EMAIL, OPERATOR } from '#services/public_page'

test.group('Public pages', () => {
  test('anyone can open {path} as a web page, without signing in')
    .with([
      { path: '/privacy', title: 'T-Elite7 privacy policy' },
      { path: '/support', title: 'T-Elite7 support' },
    ])
    .run(async ({ client, assert }, { path, title }) => {
      const page = await client.get(path)
      page.assertStatus(200)
      assert.match(page.header('content-type')!, /^text\/html/)
      assert.include(page.text(), `<h1>${title}</h1>`)
      assert.include(page.text(), `mailto:${CONTACT_EMAIL}`)
    })

  test('the name and contact email are filled in', async ({ client, assert }) => {
    assert.notInclude(OPERATOR, 'TODO')
    assert.match(CONTACT_EMAIL, /^[^\s@]+@[^\s@]+\.[^\s@]+$/)
    const page = await client.get('/privacy')
    assert.include(page.text(), OPERATOR)
  })
})
