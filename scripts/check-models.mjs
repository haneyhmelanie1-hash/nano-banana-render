const key = process.env.BANANA_SKILLS_API_KEY?.trim()
if (!key) throw new Error('Set BANANA_SKILLS_API_KEY')
const signal = AbortSignal.timeout(30000)
try {
  const response = await fetch("https://www.nananobanana.cn/api/skills/models", {
    headers: { Authorization: 'Bearer ' + key }, redirect: 'manual', signal
  })
  const body = await response.json().catch(error => {
    if (!(error instanceof SyntaxError)) throw error
  })
  const valid = body?.success === true && [body.image, body.video, body.audio].every(Array.isArray)
  if (!response.ok || !valid) {
    const code = /^[a-z_]{1,64}$/.test(body?.error || '') ? body.error : 'invalid_models_response'
    console.error('HTTP', response.status, code)
    process.exitCode = 1
  } else {
    console.log(JSON.stringify({ image: body.image.length, video: body.video.length, audio: body.audio.length }))
  }
} catch (error) {
  console.error(signal.aborted ? 'TimeoutError' : error.cause?.code || error.code || error.name)
  process.exitCode = 1
}
