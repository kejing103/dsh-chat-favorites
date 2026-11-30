/**
 * Host half of the conversation-favorites bundle.
 *
 * The favorites board itself is rendered entirely by the browser half
 * (`client.js`): the sidebar entry, the board, the per-Turn star, the
 * selection collector, the Session lock and the recycle bin all read the
 * Session view the page already holds, and they persist in the page's own
 * storage.
 *
 * One thing cannot live in the page: deleting a Session for real. The recycle
 * bin can stop listing an entry, but the conversation files stay on disk. This
 * half owns that endpoint and runs the ordered teardown — stop the run, drop
 * the workspace records, drop the projection cache, remove the Session folder,
 * then tell the page to refresh.
 */
import { rm } from 'node:fs/promises'
import { dirname } from 'node:path'

export const name = 'dsh-chat-favorites'

/* The endpoint only exists while every service below is reachable; the page
   degrades to "purge failed" instead of pretending the files are gone.
   `storageDomain` is optional: it is probed at call time, because a hard
   dependency on it keeps the whole Host half from loading when that plugin is
   absent — which surfaces in the page as HTTP 405 from the static handler. */
export const inject = ['sessionPersistence', 'workspaceRegistry', 'sessions', 'webServer']

const PURGE_PATH = '/plugins/dsh-chat-favorites/purge'

async function stopActivity(ctx, sessionId) {
  try {
    await ctx.parallel('workspace/session-stop', { sessionId })
    /* Give the loop a moment to flush the log before the folder is removed. */
    await new Promise(resolve => setTimeout(resolve, 500))
  } catch (error) {
    /* No stop command, or nothing running: the delete below still decides. */
  }
}

async function detachWorkspaceRecords(ctx, sessionId) {
  try {
    await ctx.workspaceRegistry.unarchiveSession(sessionId)
  } catch (error) {
    /* already outside the archive */
  }
  try {
    await ctx.workspaceRegistry.unpinSession(sessionId)
  } catch (error) {
    /* not pinned */
  }
  try {
    const workspaces = ctx.workspaceRegistry.list()
    for (const workspace of workspaces) {
      if (Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(sessionId)) {
        await workspace.detachSession(sessionId)
      }
    }
  } catch (error) {
    /* the registry shape differs; the row removal below still lands */
  }
}

async function dropProjectionCache(ctx, sessionId) {
  try {
    const domain = typeof ctx.get === 'function' ? ctx.get('storageDomain') : undefined
    if (domain === undefined || domain === null || typeof domain.get !== 'function') return
    const cache = domain.get('session_projcache')
    if (cache === undefined || cache === null) return
    await cache.table('sessions').delete(sessionId)
  } catch (error) {
    /* a cold cache is harmless */
  }
}

async function purgeSession(ctx, sessionId) {
  const live = ctx.sessions.get(sessionId)
  let header
  if (live !== undefined && live !== null) {
    header = live.header
    await stopActivity(ctx, sessionId)
  } else {
    const stat = await ctx.sessionPersistence.stat(sessionId)
    if (stat === undefined || stat === null) throw new Error('session not found')
    header = stat.header
  }

  await detachWorkspaceRecords(ctx, sessionId)
  await dropProjectionCache(ctx, sessionId)

  const located = ctx.sessionPersistence.locate(header)
  if (located === undefined || located === null || typeof located.path !== 'string') {
    throw new Error('session files not found')
  }
  await rm(dirname(located.path), { recursive: true, force: true })

  ctx.emit('api-session/removed', sessionId)
}

async function readBody(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  const text = Buffer.concat(chunks).toString('utf8')
  if (text === '') return {}
  return JSON.parse(text)
}

export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: PURGE_PATH,
    handler: async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405)
        response.end()
        return
      }
      try {
        const body = await readBody(request)
        const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
        if (sessionId === '') {
          response.writeHead(400, { 'content-type': 'application/json; charset=utf-8' })
          response.end(JSON.stringify({ ok: false, msg: 'missing session id' }))
          return
        }
        await purgeSession(ctx, sessionId)
        response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
        response.end(JSON.stringify({ ok: true }))
      } catch (error) {
        response.writeHead(500, { 'content-type': 'application/json; charset=utf-8' })
        response.end(JSON.stringify({
          ok: false,
          msg: error instanceof Error ? error.message : String(error),
        }))
      }
    },
  }), 'dsh-chat-favorites: purge route')
}
