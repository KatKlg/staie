#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'fs'

function patch(path, replacements) {
  let content = readFileSync(path, 'utf-8')
  for (const [from, to] of replacements) {
    content = content.split(from).join(to)
  }
  writeFileSync(path, content)
  console.log(`patched ${path}`)
}

const configs = [
  ['src/stores/useBridgeStore.js', [
    ["{ id: 'bridge', name: 'staie', emoji: '🌊', description: 'Conversations for understanding', color: '#4f46e5' }", "{ id: 'deep', name: 'Deep', emoji: '🌊', description: 'Conversations for understanding', color: '#4f46e5' }"],
    ["selectedSpaceId: 'bridge'", "selectedSpaceId: 'deep'"],
  ]],
  ['src/stores/seedData.js', [
    ['spaceId: "bridge"', 'spaceId: "deep"'],
    ['bridgeTranslation:', 'neutralTranslation:'],
  ]],
  ['src/components/HomeSpace.jsx', [
    ["const bridgeSpace = spaces.find((s) => s.id === 'bridge')", "const deepSpace = spaces.find((s) => s.id === 'deep')"],
    ["const bridgeThreads = threads.filter((t) => t.spaceId === 'bridge')", "const deepThreads = threads.filter((t) => t.spaceId === 'deep')"],
    ['bridgeThreads.some((th) => th.id === t.threadId)', 'deepThreads.some((th) => th.id === t.threadId)'],
    ['{bridgeSpace?.color', '{deepSpace?.color'],
    ['{bridgeSpace?.emoji}', '{deepSpace?.emoji}'],
    ['{bridgeThreads.find((t) => t.id === lastBridgeTurn.threadId)?.name', '{deepThreads.find((t) => t.id === lastDeepTurn.threadId)?.name'],
    ['lastBridgeTurn', 'lastDeepTurn'],
    ["onClick={() => setSpace('bridge')}", "onClick={() => setSpace('deep')}"],
    ['{/* staie summary card */}', '{/* Deep summary card */}'],
    ['Bridge summary', 'Deep summary'],
    ['staie space', 'Deep space'],
  ]],
  ['src/components/KeyboardToolbar.jsx', [
    ['bridge: [', 'deep: ['],
    ['SPACE_DEFAULTS.bridge', 'SPACE_DEFAULTS.deep'],
  ]],
  ['src/lib/gemini.js', [
    ['- bridgeTranslation: one neutral sentence', '- neutralTranslation: one neutral sentence'],
    ['bridgeTranslation:', 'neutralTranslation:'],
    ["if (agentKey === 'bridge')", "if (agentKey === 'translation')"],
    ['For bridge: use curiosity', 'For deep: use curiosity'],
    ["bridge: `You are a casual staie assistant", "translation: `You are a casual staie assistant"],
  ]],
  ['src/lib/agentOrchestrator.js', [
    ["callGemini('bridge',", "callGemini('translation',"],
    ['bridgeTranslation: bridgeResult.translation || listenerResult.bridgeTranslation ||', 'neutralTranslation: translationResult.translation || listenerResult.neutralTranslation ||'],
    ['bridgeResult', 'translationResult'],
    ['Communication Bridge', 'Communication Staie'],
  ]],
  ['src/components/MessageBubble.jsx', [
    ['analysis?.bridgeTranslation', 'analysis?.neutralTranslation'],
    ['analysis.bridgeTranslation', 'analysis.neutralTranslation'],
  ]],
  ['src/components/MeaningPanel.jsx', [
    [', bridgeTranslation, suggestions', ', neutralTranslation, suggestions'],
    ['{bridgeTranslation && (', '{neutralTranslation && ('],
    ['{bridgeTranslation}', '{neutralTranslation}'],
    ['insertIntoReply(bridgeTranslation)', 'insertIntoReply(neutralTranslation)'],
  ]],
]

for (const [path, replacements] of configs) {
  patch(path, replacements)
}

console.log('done')
