const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const nullable = (schema) => ({ anyOf: [schema, { type: 'null' }] })
const list = (items) => ({ type: 'array', items })
const str = { type: 'string' }
const int = { type: 'integer' }
const bool = { type: 'boolean' }

const check = nullable(
  obj({ result: { type: 'string', enum: ['pass', 'partial', 'fail'] }, unprompted: bool, edge: bool, teach: bool, level: int }),
)
const turn = { check, say: str, misconception: nullable(str), question: str }

export const PLAN = obj({ oneoff: bool, title: str, skills: list(obj({ name: str, about: str })), skill: int, question: str })
export const TURN = obj(turn)
export const DIAGNOSTIC = obj({ ...turn, skill: int, done: bool, levels: list(int), start: int, why: str })
export const QUICK = obj({ answer: str })
export const RESUME = obj({ topic: str, target: int, focus: str, skills: list(obj({ name: str, level: int, about: str })), misconceptions: list(str) })
