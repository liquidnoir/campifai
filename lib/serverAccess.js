// KUN til brug i server-kode. Må brugeren hente en udgivelse? Samme regler som hasReleaseAccess i lib/purchases.js,
// men slået op med service-nøglen, så browseren ikke kan påvirke svaret.
export async function userCanDownload(admin, userId, release) {
  if (release.publisher_id === userId) return true
  const { data: profile } = await admin.from('profiles').select('role').eq('id', userId).maybeSingle()
  if (profile?.role === 'admin') return true

  const { data: direct } = await admin
    .from('purchases').select('id').eq('user_id', userId).eq('scope', 'release').eq('release_id', release.id).limit(1)
  if (direct?.length) return true

  const { data: containing } = await admin.from('collection_releases').select('collection_id').eq('release_id', release.id)
  const ids = (containing || []).map((c) => c.collection_id)
  if (ids.length === 0) return false
  const { data: owned } = await admin
    .from('purchases').select('id').eq('user_id', userId).eq('scope', 'collection').in('collection_id', ids).limit(1)
  return Boolean(owned?.length)
}
