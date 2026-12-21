// Both sides must still permit access after blocking, unlinking or deletion.
function hasCurrentLink(profile, contactUid) {
  if (!profile || profile.deletionAt) return false
  if (Array.isArray(profile.blocked) && profile.blocked.includes(contactUid)) return false
  return Array.isArray(profile.links)
    ? profile.links.some((link) => link?.uid === contactUid)
    : profile.partnerUid === contactUid
}

module.exports = { hasCurrentLink }
