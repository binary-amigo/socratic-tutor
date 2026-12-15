// Every /api request on Vercel comes here. See vercel.json.
import { createHosted } from '../server/hosted.js'

export default createHosted(process.env)
