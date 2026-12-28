const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { start, stop, api, account, query } = require('./helper')

let a
let b
let admin
before(async () => {
  await start()
  a = (await account('User Satu', 'a@example.com')).accessToken
  b = (await account('User Dua', 'b@example.com')).accessToken
  admin = (await account('Admin Uji', 'admin@example.com', 'admin')).accessToken
})
after(stop)

const list = async token => (await api('GET', '/favorites', { token })).body.places.map(p => p.place_id)

test('REQ-FAV-006 tanpa sesi semua rute favorit ditolak 401', async () => {
  for (const [method, url] of [
    ['GET', '/favorites'], ['PUT', '/favorites/1'], ['PUT', '/favorites/1/note'], ['DELETE', '/favorites/1']
  ]) {
    assert.equal((await api(method, url)).status, 401)
  }
  assert.equal((await query('SELECT COUNT(*) AS n FROM favorite'))[0].n, 0)
})

test('REQ-FAV-001, 003, 005 simpan dua kali tetap satu entri', async () => {
  const results = await Promise.all([1, 2, 3].map(() => api('PUT', '/favorites/1', { token: a })))
  assert.deepEqual(results.map(r => r.status), [200, 200, 200])
  assert.deepEqual(await list(a), [1])
  assert.equal((await query('SELECT COUNT(*) AS n FROM favorite'))[0].n, 1)
})

test('REQ-FAV-004 favorit terpisah untuk setiap akun', async () => {
  assert.deepEqual(await list(b), [])
  await api('DELETE', '/favorites/1', { token: b })
  assert.deepEqual(await list(a), [1])
  // Kiriman user_id diabaikan. Yang dipakai selalu identitas dari sesi.
  await api('PUT', '/favorites/2', { token: b, body: { user_id: 1 } })
  assert.deepEqual([await list(a), await list(b)], [[1], [2]])
})

test('REQ-FAV-002 hapus favorit tanpa menghapus warungnya', async () => {
  assert.equal((await api('DELETE', '/favorites/1', { token: a })).status, 200)
  assert.deepEqual(await list(a), [])
  assert.equal((await api('GET', '/places/1')).status, 200)
})

test('ID tidak valid dan warung yang tidak ada ditolak', async () => {
  assert.equal((await api('PUT', '/favorites/abc', { token: a })).status, 400)
  assert.equal((await api('PUT', '/favorites/999', { token: a })).status, 404)
})

test('Cari dan filter favorit hanya mencakup favorit akun sendiri', async () => {
  const names = async (params, token = a) =>
    (await api('GET', '/favorites?' + new URLSearchParams(params), { token })).body.places.map(p => p.name)
  const create = async (name, address, menus) => {
    const place = await api('POST', '/admin/places', { token: admin, body: { name, address } })
    const id = place.body.place.place_id
    for (const [menu, price] of menus) {
      const body = { name: menu, price, verified_at: '2026-12-01', category_ids: [] }
      assert.equal((await api('POST', '/admin/places/' + id + '/menus', { token: admin, body })).status, 201)
    }
    return id
  }
  const one = await create('Uji Pagi', 'Jalan Melati', [['Lontong Uji', 9000], ['Iga Uji', 40000]])
  const two = await create('Uji Malam', 'Jalan Kenanga', [['Lontong Uji', 25000]])
  const three = await create('Uji Bukan Favorit', 'Jalan Melati', [['Lontong Uji', 8000]])
  const four = await create('Uji Tanpa Menu', 'Jalan Anggrek', [])
  for (const id of [one, two, four]) await api('PUT', '/favorites/' + id, { token: a })

  assert.deepEqual(await names({ q: 'lontong' }), ['Uji Malam', 'Uji Pagi'])
  assert.deepEqual(await names({ q: 'MELATI' }), ['Uji Pagi'])
  assert.deepEqual(await names({ maxPrice: '25000' }), ['Uji Malam', 'Uji Pagi'])
  assert.deepEqual(await names({ maxPrice: '15000' }), ['Uji Pagi'])
  // Iga ada di warung yang juga punya menu murah, tetapi iganya sendiri melewati batas.
  assert.deepEqual(await names({ q: 'iga', maxPrice: '15000' }), [])
  assert.deepEqual(await names({ q: 'iga' }), ['Uji Pagi'])
  assert.deepEqual(await names({ q: "' OR 1=1 --" }), [])
  assert.deepEqual(await names({ q: 'lontong' }, b), [])
  for (const query of ['maxPrice=20000', 'maxPrice=abc', 'q=' + 'a'.repeat(101)]) {
    assert.equal((await api('GET', '/favorites?' + query, { token: a })).status, 400)
  }
  for (const id of [one, two, three, four]) await api('DELETE', '/admin/places/' + id, { token: admin })
})

test('Catatan favorit bisa ditulis, diubah, dicari, dan dikosongkan', async () => {
  const note = (id, body, token = a) => api('PUT', '/favorites/' + id + '/note', { token, body })
  const saved = async (params = '') => (await api('GET', '/favorites' + params, { token: a })).body.places[0]?.note
  assert.equal((await note(1, { note: 'Belum disimpan' })).status, 404)
  await api('PUT', '/favorites/1', { token: a })
  assert.equal(await saved(), null)
  assert.equal((await note(1, { note: '  Sambalnya pedas  ' })).status, 200)
  assert.equal(await saved(), 'Sambalnya pedas')
  assert.equal((await note(1, { note: 'Bawa uang pas' })).status, 200)
  assert.equal(await saved('?q=uang'), 'Bawa uang pas')

  // Menyimpan ulang favorit tidak menghapus catatannya, dan akun lain tidak bisa mengubahnya.
  await api('PUT', '/favorites/1', { token: a })
  await api('DELETE', '/favorites/1', { token: b })
  assert.equal((await note(1, { note: 'Milik orang lain' }, b)).status, 404)
  assert.equal(await saved(), 'Bawa uang pas')

  assert.equal((await note(1, { note: 'a'.repeat(201) })).status, 400)
  assert.equal((await note(1, { note: 123 })).status, 400)
  assert.equal(await saved(), 'Bawa uang pas')
  assert.equal((await note(1, { note: '   ' })).status, 200)
  assert.equal(await saved(), null)
  await api('DELETE', '/favorites/1', { token: a })
})

test('Warung yang dihapus Admin hilang dari favorit', async () => {
  const created = await api('POST', '/admin/places', { token: admin, body: { name: 'Warung Uji', address: 'Jalan Uji' } })
  const id = created.body.place.place_id
  await api('PUT', '/favorites/' + id, { token: a })
  assert.equal((await api('DELETE', '/admin/places/' + id, { token: admin })).status, 200)
  assert.deepEqual(await list(a), [])
})
