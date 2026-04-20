// Social adapter (mock/skeleton)

async function post(platform, content, tokens) {
  if (tokens && tokens[platform]) {
    console.log(`[MOCK SOCIAL] Platform: ${platform}, Content: ${content}`)
    return { ok: true }
  }
  console.log(`[MOCK SOCIAL] No token for ${platform}, content: ${content}`)
  return { ok: true }
}

module.exports = { post }
