// No processor or production lane has been qualified. Isolated tests replace
// this factory in their own process. There is deliberately no environment switch.
const disabled = Object.freeze({ enabled: false, targets: Object.freeze([]) })
exports.getPolicy = () => disabled
