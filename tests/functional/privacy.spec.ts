import { test } from '@japa/runner'
import { CONTACT_EMAIL, OPERATOR } from '#services/privacy_policy'

test.group('Privacy policy', () => {
  test('anyone can open it as a web page, without signing in', async ({ client, assert }) => {
    const page = await client.get('/privacy')
    page.assertStatus(200)
    assert.match(page.header('content-type')!, /^text\/html/)
    assert.include(page.text(), '<h1>T-Elite7 privacy policy</h1>')
  })

  test('says who is responsible and how to contact them', async ({ client, assert }) => {
    assert.notInclude(OPERATOR, 'TODO')
    assert.match(CONTACT_EMAIL, /^[^\s@]+@[^\s@]+\.[^\s@]+$/)
    const page = await client.get('/privacy')
    assert.include(page.text(), OPERATOR)
    assert.include(page.text(), `mailto:${CONTACT_EMAIL}`)
  })
})
