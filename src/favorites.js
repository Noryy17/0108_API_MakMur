const express = require('express')
const db = require('./db')
const { requireUser } = require('./session')
const { PRICE_LIMITS, parseId, validateNote } = require('./catalog-validation')
const placeSummaries = require('./place-summary')

const favorites = express.Router()

// Semua rute wajib login. Pemilik favorit selalu diambil dari sesi, bukan dari kiriman aplikasi,
// jadi akun A tidak bisa melihat atau mengubah favorit akun B.
favorites.use(requireUser)

favorites.param('placeId', (req, res, next, value) => {
  req.placeId = parseId(value)
  if (req.placeId === null) return res.status(400).json({ message: 'ID tempat makan tidak valid.' })
  next()
})

// GET /api/favorites?q=&maxPrice=
// q dicocokkan dengan nama warung, alamat, catatan, dan nama menu.
// Kalau batas harga ikut aktif, nama menu dan harganya harus cocok pada menu yang sama.
favorites.get('/', async (req, res) => {
  const { q = '', maxPrice } = req.query
  if (typeof q !== 'string' || q.length > 100 || (maxPrice !== undefined && !PRICE_LIMITS.includes(maxPrice))) {
    return res.status(400).json({ message: 'Pencarian atau filter tidak valid.' })
  }
  const keyword = q.trim()
  const conditions = ['f.user_id = ?']
  const values = [req.user.user_id]
  const priceRule = maxPrice === undefined ? '' : ' AND x.price <= ?'
  const price = maxPrice === undefined ? [] : [Number(maxPrice)]
  if (price.length) {
    conditions.push('EXISTS (SELECT 1 FROM menu x WHERE x.place_id = p.place_id' + priceRule + ')')
    values.push(...price)
  }
  if (keyword) {
    conditions.push(
      '(LOCATE(?, p.name) > 0 OR LOCATE(?, p.address) > 0 OR LOCATE(?, f.note) > 0 OR ' +
      'EXISTS (SELECT 1 FROM menu x WHERE x.place_id = p.place_id AND LOCATE(?, x.name) > 0' + priceRule + '))'
    )
    values.push(keyword, keyword, keyword, keyword, ...price)
  }
  const places = await placeSummaries(
    'JOIN favorite f ON f.place_id = p.place_id', 'WHERE ' + conditions.join(' AND '), values
  )
  const [rows] = await db.execute('SELECT place_id, note FROM favorite WHERE user_id = ?', [req.user.user_id])
  const notes = new Map(rows.map(row => [row.place_id, row.note]))
  for (const place of places) place.note = notes.get(place.place_id) ?? null
  res.json({ places })
})

// Aman dikirim berkali-kali. Permintaan kedua tidak menambah baris baru.
favorites.put('/:placeId', async (req, res) => {
  try {
    await db.execute(
      'INSERT INTO favorite (user_id, place_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE place_id = VALUES(place_id)',
      [req.user.user_id, req.placeId]
    )
  } catch (error) {
    if (error.code !== 'ER_NO_REFERENCED_ROW_2') throw error
    return res.status(404).json({ message: 'Tempat makan ini sudah tidak ada.' })
  }
  res.json({ message: 'Disimpan ke favorit.' })
})

// Mengubah catatan pribadi. Hanya untuk warung yang sudah ada di favorit akun ini.
favorites.put('/:placeId/note', async (req, res) => {
  const { note, errors } = validateNote(req.body)
  if (Object.keys(errors).length) return res.status(400).json({ message: 'Periksa kembali isian kamu.', errors })
  const [result] = await db.execute(
    'UPDATE favorite SET note = ? WHERE user_id = ? AND place_id = ?', [note, req.user.user_id, req.placeId]
  )
  if (result.affectedRows === 0) return res.status(404).json({ message: 'Warung ini tidak ada di favorit kamu.' })
  res.json({ message: note ? 'Catatan disimpan.' : 'Catatan dihapus.' })
})

favorites.delete('/:placeId', async (req, res) => {
  await db.execute('DELETE FROM favorite WHERE user_id = ? AND place_id = ?', [req.user.user_id, req.placeId])
  res.json({ message: 'Dihapus dari favorit.' })
})

module.exports = favorites
