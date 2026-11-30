/**
 * Host half of the conversation-favorites bundle.
 *
 * The board, the per-Turn star, the selection collector, the Session lock and
 * the recycle-bin list all live in the browser half (`client.js`). Two things
 * cannot happen in a page:
 *
 *  - moving a Session out of DSH entirely. Archiving only hides a row in the
 *    sidebar's archived group, so a recycled Session would still show up
 *    there. Instead the Session's folder is moved into the plugin's own
 *    stash below `~/.dsh/chat-favorites-trash`, which the Host never scans.
 *  - putting it back. Restore moves the folder to the path recorded inside the
 *    stash, then asks the Host to rescan.
 *
 * Nothing is deleted until the user confirms "delete permanently": that action
 * removes the stashed folder only, so a running Session is never at risk.
 */
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'

export const name = 'dsh-chat-favorites'

export const inject = ['sessionPersistence', 'workspaceRegistry', 'sessions', 'webServer']

const SESSION_API = '/plugins/dsh-chat-favorites/session'
const TRASH_ROOT = join(homedir(), '.dsh', 'chat-favorites-trash')
const ORIGIN_FILE = '.chat-favorites-origin'

async function moveFolder(source, target) {
  await mkdir(dirname(target), { recursive: true })
  try {
    await rename(source, target)
  } catch (error) {
    /* A different volume cannot be renamed across; copy then drop the source. */
    await cp(source, target, { recursive: true })
    await rm(source, { recursive: true, force: true })
  }
}

async function stopActivity(ctx, sessionId) {
  try {
    await ctx.parallel('workspace/session-stop', { sessionId })
    await new Promise(resolve => setTimeout(resolve, 500))
  } catch (error) {
    /* nothing running, or the command is absent; the move below still decides */
  }
}

async function detachWorkspaceRecords(ctx, sessionId) {
  try {
    await ctx.workspaceRegistry.unarchiveSession(sessionId)
  } catch (error) {
    /* not archived */
  }
  try {
    await ctx.workspaceRegistry.unpinSession(sessionId)
  } catch (error) {
    /* not pinned */
  }
  try {
    for (const workspace of ctx.workspaceRegistry.list()) {
      if (Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(sessionId)) {
        await workspace.detachSession(sessionId)
      }
    }
  } catch (error) {
    /* a different registry shape; the folder move still hides the row */
  }
}

async function locateFolder(ctx, sessionId) {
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
  const located = ctx.sessionPersistence.locate(header)
  if (located === undefined || located === null || typeof located.path !== 'string') {
    throw new Error('session files not found')
  }
  return dirname(located.path)
}

async function stashSession(ctx, sessionId) {
  const folder = await locateFolder(ctx, sessionId)
  await detachWorkspaceRecords(ctx, sessionId)
  const target = join(TRASH_ROOT, sessionId)
  await rm(target, { recursive: true, force: true })
  await moveFolder(folder, target)
  await writeFile(join(target, ORIGIN_FILE), folder, 'utf8')
  ctx.emit('api-session/removed', sessionId)
}

async function unstashSession(ctx, sessionId) {
  const target = join(TRASH_ROOT, sessionId)
  let origin = ''
  try {
    origin = (await readFile(join(target, ORIGIN_FILE), 'utf8')).trim()
  } catch (error) {
    origin = ''
  }
  if (origin === '') throw new Error('the stash entry has no original path')
  await rm(origin, { recursive: true, force: true })
  await moveFolder(target, origin)
  await rm(join(origin, ORIGIN_FILE), { force: true })
  try {
    await ctx.parallel('workspace/refresh')
  } catch (error) {
    /* the page reloads after a restore anyway */
  }
}

async function dropStash(sessionId) {
  await rm(join(TRASH_ROOT, sessionId), { recursive: true, force: true })
}

async function readBody(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  const text = Buffer.concat(chunks).toString('utf8')
  return text === '' ? {} : JSON.parse(text)
}

async function runAction(ctx, action, sessionId) {
  if (action === 'trash') {
    await stashSession(ctx, sessionId)
    return
  }
  if (action === 'restore') {
    await unstashSession(ctx, sessionId)
    return
  }
  if (action === 'purge') {
    await dropStash(sessionId)
    return
  }
  throw new Error(`unknown action: ${action}`)
}

export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: SESSION_API,
    handler: async (request, response) => {
      if (request.method !== 'POST') {
        response.writeHead(405)
        response.end()
        return
      }
      try {
        const body = await readBody(request)
        const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
        const action = typeof body.action === 'string' ? body.action : ''
        if (sessionId === '') {
          response.writeHead(400, { 'content-type': 'application/json; charset=utf-8' })
          response.end(JSON.stringify({ ok: false, msg: 'missing session id' }))
          return
        }
        await runAction(ctx, action, sessionId)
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
  }), 'dsh-chat-favorites: session route')
}
