// Reusable visual vocabulary, shared by the callable and the client. A skill
// names a way of connecting. Specific opportunities and guidance are open-ended.
function cue(en, el, icon, colour, motion = 'orbit') {
  return { en, el, icon, colour, motion }
}

export const skills = {
  affection: cue('Affection', 'Τρυφερότητα', 'heart', 'red', 'heartbeat'),
  listen: cue('Listen', 'Άκουσε', 'ear', 'aqua', 'breathe'),
  discovery: cue('Discovery', 'Ανακάλυψη', 'compass', 'sky'),
  appreciation: cue('Appreciation', 'Εκτίμηση', 'flower', 'rose', 'breathe'),
  comfort: cue('Comfort', 'Παρηγοριά', 'moon', 'violet', 'breathe'),
  reconnect: cue('Reconnect', 'Επανασύνδεση', 'orbit', 'mint', 'drift'),
  clarity: cue('Clarity', 'Διευκρίνιση', 'feather', 'amber'),
  celebrate: cue('Celebrate', 'Γιόρτασε', 'sun', 'gold', 'spark'),
  reassurance: cue('Reassurance', 'Καθησυχασμός', 'shield', 'sky', 'breathe'),
  inspiration: cue('Inspiration', 'Έμπνευση', 'sparkle', 'amber', 'spark'),
  keep_company: cue('Keep company', 'Παρέα', 'cup', 'peach', 'drift'),
  playfulness: cue('Playfulness', 'Παιχνίδι', 'dice', 'violet', 'spark'),
  remember: cue('Remember', 'Θυμήσου', 'clock', 'aqua', 'drift'),
  give_space: cue('Give space', 'Δώσε χώρο', 'leaf', 'mint', 'breathe'),
  reciprocate: cue('Reciprocate', 'Ανταπόδοση', 'exchange', 'rose', 'drift'),
  new_direction: cue('New direction', 'Αλλαγή θέματος', 'fork', 'lilac'),
  explore_deeper: cue('Explore deeper', 'Εμβάθυνε', 'layers', 'sky', 'drift'),
  encouragement: cue('Encouragement', 'Ενθάρρυνση', 'star', 'rose', 'spark'),
  shared_curiosity: cue('Shared curiosity', 'Κοινή περιέργεια', 'telescope', 'aqua'),
  curiosity: cue('Curiosity', 'Περιέργεια', 'question', 'sky'),
  acknowledge: cue('Acknowledge', 'Αναγνώριση', 'check', 'lilac', 'breathe'),
  support: cue('Support', 'Στήριξη', 'hand', 'mint'),
  express: cue('Express', 'Έκφραση', 'message', 'violet'),
  connect: cue('Connect', 'Σύνδεση', 'orbit', 'lilac'),
}

export const skillIds = Object.keys(skills)
const byName = new Map(Object.entries(skills).flatMap(([id, entry]) =>
  [id, entry.en, entry.el].map(name => [name.toLowerCase(), id])))
export const skillFor = value => typeof value === 'string' ? byName.get(value.trim().toLowerCase()) : undefined

export function presentation(skill, language) {
  const id = skillFor(skill) || 'connect'
  const { en, el, icon, colour, motion } = skills[id]
  return { skill: id, label: language === 'el' ? el : en, icon, colour, motion }
}
