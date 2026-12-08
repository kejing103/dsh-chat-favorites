/**
 * Browser half of the conversation-favorites bundle.
 *
 * Registers four contributions:
 *   - `sidebar.panellist`               the star-in-card entry beside the other panels
 *   - `main` (key `chat-favorites`)     the board itself
 *   - `conversation.chat.assistant-actions`  the star inside a completed reply's action row
 *   - `shell.overlay`                   the selection collector behind right-click
 *
 * The board is page-local: it lives in `localStorage`, derives everything it
 * shows from the Session view the page already holds, and never talks to the
 * Host half.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-chat-favorites',
  factory(require) {
    'use strict'

    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } = React

    const NS = 'dsh-chat-favorites'
    const PANEL_KEY = 'chat-favorites'
    const ARCHIVE_PANEL_KEY = 'chat-archive'
    const STORAGE_KEY = 'dsh.chat.favorites.v1'
    const MAX_TEXT = 40000
    const CARD_PREVIEW = 160

    /* ------------------------------------------------------------------ locale */

    const zh = {
      'panel.title': '对话收藏夹',
      'panel.subtitle': '共 {n} 条收藏',
      'panel.subtitleFiltered': '匹配 {n} / {total} 条',
      'panel.search': '搜索标题或内容',
      'panel.import': '导入',
      'panel.empty.title': '还没有收藏',
      'panel.empty.tip': '在已完成回合的末尾点星标可收藏整轮问答；在对话里框选文字后右键可收藏选段。',
      'panel.empty.search': '没有匹配的收藏',
      'panel.empty.searchTip': '换个关键词试试。',
      'panel.pinned': '置顶',
      'card.turn': '整轮问答',
      'card.selection': '选中片段',
      'card.noPreview': '正文已加密',
      'card.noPreviewPlain': '这条收藏没有可显示的正文。',
      'card.untitled': '未命名收藏',
      'card.roleUser': '您',
      'card.roleAssistant': '大肥鱼',
      'menu.pin': '置顶',
      'menu.unpin': '取消置顶',
      'menu.rename': '重命名',
      'menu.lock': '加密',
      'menu.unlock': '取消加密',
      'menu.print': '打印',
      'menu.markdown': '导出 Markdown',
      'menu.delete': '删除',
      'menu.locked': '已加密',
      'turn.save': '收藏这一轮',
      'turn.unsave': '取消收藏这一轮',
      'turn.removed': '已取消收藏',
      'turn.empty': '这一轮没有可收藏的文字',
      'turn.saving': '已收藏这一轮',
      'selection.save': '收藏所选内容',
      'selection.copy': '复制所选内容',
      'selection.saved': '已收藏所选内容',
      'toast.locked': '已加密',
      'toast.unlocked': '已取消加密',
      'toast.imported': '已导入 {n} 条收藏。',
      'detail.back': '返回收藏夹',
      'detail.copy': '复制正文',
      'detail.print': '打印',
      'dialog.close': '关闭',
      'dialog.rename': '重命名收藏',
      'dialog.renameLabel': '新标题',
      'dialog.renamePlaceholder': '给这条收藏起个名字',
      'dialog.lock': '加密这条收藏',
      'dialog.lockTip': '加密后正文不可读，标题、来源和时间仍会显示。密码不会上传，也无法找回。',
      'dialog.unlock': '输入密码',
      'dialog.unlockTip': '这条收藏已加密，输入设置时的密码后显示正文。',
      'detail.lockTitle': '这条收藏已加密',
      'detail.lockTip': '输入设置时的密码后显示正文。',
      'dialog.password': '密码',
      'dialog.passwordConfirm': '确认密码',
      'dialog.delete': '删除收藏',
      'dialog.deleteTip': '删除后无法恢复。',
      'dialog.copied': '已复制',
      'action.cancel': '取消',
      'action.newSession': '打开新会话',
      'action.confirm': '确定',
      'action.save': '保存',
      'action.delete': '删除',
      'action.unlock': '解锁',
      'error.password': '密码不正确。',
      'error.emptyPassword': '请输入密码。',
      'error.short': '密码至少 4 位。',
      'error.mismatch': '两次输入的密码不一致。',
      'error.crypto': '这个页面无法使用加密接口。',
      'error.storage': '存储空间不足，收藏没有保存。',
      'error.print': '打印窗口没有打开，正文已复制到剪贴板。',
      'error.markdown': '导出失败。',
      'error.import': '没有可以导入的收藏。',
      'error.empty': '内容为空。',
      'error.titleEmpty': '标题不能为空。',
      'source.session': '会话 {id}',
      'source.turn': '第 {n} 轮',
      'session.lock': '加密会话',
      'session.unlock': '取消会话加密',
      'session.badgeLocked': '已上锁，打开需要密码',
      'session.badgeUnlocked': '已上锁，本次已解锁',
      'archive.title': '归档管理器',
      'archive.subtitle': '{n} 个已归档会话',
      'archive.empty.title': '没有已归档的会话',
      'archive.empty.tip': '在左侧会话上右键「归档」，归档后的会话会出现在这里。',
      'archive.chip': '已归档',
      'archive.meta': '会话 {id}',
      'archive.untitled': '未命名会话',
      'archive.menu.restore': '取消归档',
      'archive.menu.purge': '彻底删除',
      'archive.detail.title': '归档会话',
      'archive.detail.restore': '取消归档',
      'archive.detail.purge': '彻底删除',
      'archive.purge.title': '彻底删除会话',
      'archive.purge.tip': '输入下面的文字确认；确认后会删除磁盘上的会话文件，不可恢复。',
      'archive.purge.label': '确认文字',
      'archive.purge.expect': '彻底删除{title}',
      'archive.purge.mismatch': '确认文字不匹配。',
      'archive.restored': '已取消归档。',
      'archive.purged': '已彻底删除。',
      'error.archiveUnavailable': '拿不到宿主的归档能力，请重启 DeepSeek Harness 后再试。',
      'error.archiveRestore': '取消归档失败。',
      'error.archivePurge': '彻底删除失败：{msg}',
      'dialog.sessionLock': '给会话设置密码',
      'dialog.sessionLockTip': '设置后，打开这个会话需要先输入密码；密码只保存在本机。',
      'dialog.sessionUnlock': '输入会话密码',
      'dialog.sessionUnlockTip': '这个会话已加密，输入密码后进入。',
      'dialog.sessionStartup': '这个会话已加密',
      'dialog.sessionStartupTip': '输入密码后继续；也可以直接打开一个新会话。',
      'dialog.sessionUnlockRemove': '取消会话加密',
      'dialog.sessionUnlockRemoveTip': '输入密码确认后，这个会话将不再需要密码。',
    }

    const en = {
      'panel.title': 'Conversation favorites',
      'panel.subtitle': '{n} saved',
      'panel.subtitleFiltered': '{n} of {total}',
      'panel.search': 'Search titles and text',
      'panel.import': 'Import',
      'panel.empty.title': 'Nothing saved yet',
      'panel.empty.tip': 'Use the star at the end of a completed Turn to save the exchange, or select text in the conversation and right-click to save the excerpt.',
      'panel.empty.search': 'No matching favorites',
      'panel.empty.searchTip': 'Try a different word.',
      'panel.pinned': 'Pinned',
      'card.turn': 'Whole Turn',
      'card.selection': 'Selection',
      'card.noPreview': 'Body encrypted',
      'card.noPreviewPlain': 'This favorite has no visible text.',
      'card.untitled': 'Untitled favorite',
      'card.roleUser': 'You',
      'card.roleAssistant': 'Big Fish',
      'menu.pin': 'Pin',
      'menu.unpin': 'Unpin',
      'menu.rename': 'Rename',
      'menu.lock': 'Lock',
      'menu.unlock': 'Remove lock',
      'menu.print': 'Print',
      'menu.markdown': 'Export Markdown',
      'menu.delete': 'Delete',
      'menu.locked': 'Locked',
      'turn.save': 'Save this Turn',
      'turn.unsave': 'Remove this Turn from favorites',
      'turn.removed': 'Removed from favorites',
      'turn.empty': 'This Turn has no text to save',
      'turn.saving': 'This Turn is saved',
      'selection.save': 'Save this excerpt',
      'selection.copy': 'Copy this excerpt',
      'selection.saved': 'Excerpt saved',
      'toast.locked': 'Locked',
      'toast.unlocked': 'Lock removed',
      'toast.imported': 'Imported {n} favorites.',
      'dialog.close': 'Close',
      'detail.back': 'Back to favorites',
      'detail.copy': 'Copy text',
      'detail.print': 'Print',
      'dialog.rename': 'Rename favorite',
      'dialog.renameLabel': 'Title',
      'dialog.renamePlaceholder': 'Name this favorite',
      'dialog.lock': 'Lock this favorite',
      'dialog.lockTip': 'The body is hidden while locked; the title, source, and time stay visible. The password is not uploaded and cannot be recovered.',
      'dialog.unlock': 'Enter password',
      'dialog.unlockTip': 'This favorite is locked. Enter the password you set to read it.',
      'detail.lockTitle': 'This favorite is locked',
      'detail.lockTip': 'Enter the password you set to read it.',
      'dialog.password': 'Password',
      'dialog.passwordConfirm': 'Confirm password',
      'dialog.delete': 'Delete favorite',
      'dialog.deleteTip': 'This cannot be undone.',
      'dialog.copied': 'Copied',
      'action.cancel': 'Cancel',
      'action.newSession': 'Open a new session',
      'action.confirm': 'Confirm',
      'action.save': 'Save',
      'action.delete': 'Delete',
      'action.unlock': 'Unlock',
      'error.password': 'That password is not correct.',
      'error.emptyPassword': 'Enter the password.',
      'error.short': 'Use at least 4 characters.',
      'error.mismatch': 'The two passwords do not match.',
      'error.crypto': 'Encryption is unavailable in this page.',
      'error.storage': 'Storage is full; the favorite was not saved.',
      'error.print': 'The print window did not open; the text was copied instead.',
      'error.markdown': 'Could not export the file.',
      'error.import': 'Nothing was imported.',
      'error.empty': 'There is nothing to save.',
      'error.titleEmpty': 'The title cannot be empty.',
      'source.session': 'Session {id}',
      'source.turn': 'Turn {n}',
      'session.lock': 'Lock session',
      'session.unlock': 'Unlock session',
      'session.badgeLocked': 'Locked — a password is required',
      'session.badgeUnlocked': 'Locked — unlocked for this page',
      'archive.title': 'Archive manager',
      'archive.subtitle': '{n} archived',
      'archive.empty.title': 'No archived sessions',
      'archive.empty.tip': 'Right-click a session in the sidebar and choose Archive to park it here.',
      'archive.chip': 'Archived',
      'archive.meta': 'Session {id}',
      'archive.untitled': 'Untitled session',
      'archive.menu.restore': 'Unarchive',
      'archive.menu.purge': 'Delete permanently',
      'archive.detail.title': 'Archived session',
      'archive.detail.restore': 'Unarchive',
      'archive.detail.purge': 'Delete permanently',
      'archive.purge.title': 'Delete permanently',
      'archive.purge.tip': 'Type the text below to confirm; the session files are removed from disk and cannot be restored.',
      'archive.purge.label': 'Confirmation text',
      'archive.purge.expect': 'Delete {title} permanently',
      'archive.purge.mismatch': 'That text does not match.',
      'archive.restored': 'Session unarchived.',
      'archive.purged': 'Deleted permanently.',
      'error.archiveUnavailable': 'The archive service is unreachable; restart DeepSeek Harness and retry.',
      'error.archiveRestore': 'Unarchive failed.',
      'error.archivePurge': 'Permanent delete failed: {msg}',
      'dialog.sessionLock': 'Set a session password',
      'dialog.sessionLockTip': 'Opening this session will ask for this password. It stays on this machine.',
      'dialog.sessionUnlock': 'Session password',
      'dialog.sessionUnlockTip': 'This session is locked. Enter its password to open it.',
      'dialog.sessionStartup': 'This session is locked',
      'dialog.sessionStartupTip': 'Enter its password to continue, or open a new session instead.',
      'dialog.sessionUnlockRemove': 'Remove the session lock',
      'dialog.sessionUnlockRemoveTip': 'Enter the password to confirm; the session will no longer ask for one.',
    }

    let tr = (key) => key

    function fmt(key, params) {
      let text = tr(key)
      if (text === undefined || text === null) text = key
      if (params === undefined) return String(text)
      return String(text).replace(/\{(\w+)\}/g, (match, name) => (
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
      ))
    }

    /* ----------------------------------------------------------------- storage */

    function isRecord(value) {
      return value !== null && typeof value === 'object'
    }

    function readItem(value) {
      if (!isRecord(value)) return null
      if (typeof value.id !== 'string' || value.id === '') return null
      const lock = isRecord(value.lock) && typeof value.lock.ct === 'string' ? {
        v: 1,
        salt: String(value.lock.salt || ''),
        iv: String(value.lock.iv || ''),
        ct: String(value.lock.ct || ''),
      } : null
      return {
        id: value.id,
        kind: value.kind === 'selection' ? 'selection' : 'turn',
        title: typeof value.title === 'string' && value.title !== '' ? value.title : tr('card.untitled'),
        text: lock === null && typeof value.text === 'string' ? value.text : '',
        preview: lock === null && typeof value.preview === 'string' ? value.preview : '',
        sessionId: typeof value.sessionId === 'string' ? value.sessionId : '',
        sessionTitle: typeof value.sessionTitle === 'string' ? value.sessionTitle : '',
        turn: typeof value.turn === 'number' && Number.isFinite(value.turn) ? value.turn : null,
        createdAt: typeof value.createdAt === 'number' ? value.createdAt : Date.now(),
        updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : Date.now(),
        order: typeof value.order === 'number' && Number.isFinite(value.order) ? value.order : null,
        pinned: value.pinned === true,
        lock,
      }
    }

    function makeId() {
      return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
    }

    let cache = null
    const listeners = new Set()

    function loadState() {
      if (cache !== null) return cache
      let raw = null
      try {
        raw = window.localStorage.getItem(STORAGE_KEY)
      } catch (error) {
        raw = null
      }
      let items = []
      if (typeof raw === 'string' && raw !== '') {
        try {
          const parsed = JSON.parse(raw)
          if (isRecord(parsed) && Array.isArray(parsed.items)) {
            items = parsed.items.map(readItem).filter(item => item !== null)
          }
        } catch (error) {
          items = []
        }
      }
      cache = { items }
      return cache
    }

    function notify() {
      listeners.forEach((listener) => {
        try {
          listener()
        } catch (error) {
          /* one broken subscriber must not stop the others */
        }
      })
    }

    function persist() {
      const state = loadState()
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, items: state.items }))
        return true
      } catch (error) {
        return false
      }
    }

    function orderedItems() {
      const state = loadState()
      return state.items.slice().sort((left, right) => {
        if (left.pinned !== right.pinned) return left.pinned ? -1 : 1
        const leftOrder = left.order === null ? Number.MAX_SAFE_INTEGER : left.order
        const rightOrder = right.order === null ? Number.MAX_SAFE_INTEGER : right.order
        if (leftOrder !== rightOrder) return leftOrder - rightOrder
        return (right.createdAt || 0) - (left.createdAt || 0)
      })
    }

    const fav = {
      list() {
        return orderedItems()
      },
      subscribe(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      get(id) {
        return loadState().items.find(item => item.id === id) || null
      },
      hasTurn(sessionId, turn) {
        if (turn === null || turn === undefined) return null
        return loadState().items.find(item => (
          item.kind === 'turn' && item.sessionId === sessionId && item.turn === turn
        )) || null
      },
      add(input) {
        const state = loadState()
        const now = Date.now()
        const placed = state.items.map(item => item.order).filter(order => typeof order === 'number')
        const nextOrder = placed.length === 0 ? 0 : Math.min(...placed) - 1
        const item = readItem({
          id: makeId(),
          kind: input.kind,
          title: input.title,
          text: input.text,
          preview: input.preview,
          sessionId: input.sessionId || '',
          sessionTitle: input.sessionTitle || '',
          turn: typeof input.turn === 'number' ? input.turn : null,
          createdAt: typeof input.createdAt === 'number' ? input.createdAt : now,
          updatedAt: now,
          order: nextOrder,
          pinned: false,
          /* An imported card may already carry its ciphertext. */
          lock: input.lock === undefined ? null : input.lock,
        })
        /* keep the newest 500 so one runaway session cannot fill the quota;
           pinned cards survive eviction */
        state.items.unshift(item)
        while (state.items.length > 500) {
          let victim = -1
          for (let index = state.items.length - 1; index >= 0; index -= 1) {
            if (!state.items[index].pinned) {
              victim = index
              break
            }
          }
          if (victim < 0) victim = state.items.length - 1
          state.items.splice(victim, 1)
        }
        if (!persist()) {
          state.items = state.items.filter(candidate => candidate.id !== item.id)
          return { ok: false, error: fmt('error.storage') }
        }
        notify()
        return { ok: true, item }
      },
      update(id, patch) {
        const state = loadState()
        const index = state.items.findIndex(item => item.id === id)
        if (index < 0) return { ok: false, error: fmt('error.empty') }
        const previous = state.items[index]
        const next = readItem(Object.assign({}, previous, patch, { updatedAt: Date.now() }))
        state.items[index] = next
        if (!persist()) {
          state.items[index] = previous
          return { ok: false, error: fmt('error.storage') }
        }
        notify()
        return { ok: true, item: next }
      },
      remove(id) {
        const state = loadState()
        const next = state.items.filter(item => item.id !== id)
        if (next.length === state.items.length) return false
        state.items = next
        persist()
        notify()
        return true
      },
      removeByTurn(sessionId, turn) {
        const found = fav.hasTurn(sessionId, turn)
        return found === null ? false : fav.remove(found.id)
      },
      /** Persist one explicit display order (pinned cards keep their own group). */
      reorder(ids) {
        const state = loadState()
        const byId = new Map(state.items.map(item => [item.id, item]))
        let changed = false
        ids.forEach((id, index) => {
          const item = byId.get(id)
          if (item !== undefined && item.order !== index) {
            item.order = index
            changed = true
          }
        })
        if (!changed) return { ok: true }
        if (!persist()) return { ok: false, error: fmt('error.storage') }
        notify()
        return { ok: true }
      },
    }

    /* ------------------------------------------------------------------ crypto */

    function toBase64(bytes) {
      const view = new Uint8Array(bytes)
      let binary = ''
      for (let index = 0; index < view.length; index += 1) {
        binary += String.fromCharCode(view[index])
      }
      return window.btoa(binary)
    }

    function fromBase64(text) {
      const binary = window.atob(text)
      const out = new Uint8Array(binary.length)
      for (let index = 0; index < binary.length; index += 1) {
        out[index] = binary.charCodeAt(index)
      }
      return out
    }

    function cryptoAvailable() {
      return typeof window.crypto === 'object' && window.crypto !== null
        && typeof window.crypto.subtle === 'object' && window.crypto.subtle !== null
        && typeof window.crypto.subtle.importKey === 'function'
    }

    const LOCK_ITERATIONS = 150000

    async function deriveKey(password, salt) {
      const encoder = new TextEncoder()
      const base = await window.crypto.subtle.importKey(
        'raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'],
      )
      return window.crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: LOCK_ITERATIONS, hash: 'SHA-256' },
        base,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
      )
    }

    async function lockText(plain, password) {
      if (!cryptoAvailable()) throw new Error(fmt('error.crypto'))
      const salt = window.crypto.getRandomValues(new Uint8Array(16))
      const iv = window.crypto.getRandomValues(new Uint8Array(12))
      const key = await deriveKey(password, salt)
      const cipher = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain),
      )
      return { v: 1, salt: toBase64(salt), iv: toBase64(iv), ct: toBase64(cipher) }
    }

    async function unlockText(lock, password) {
      if (!cryptoAvailable()) throw new Error(fmt('error.crypto'))
      const key = await deriveKey(password, fromBase64(lock.salt))
      const plain = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromBase64(lock.iv) }, key, fromBase64(lock.ct),
      )
      return new TextDecoder().decode(plain)
    }

    /* ------------------------------------------------------------------- utils */

    function escapeHtml(text) {
      return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
    }

    function blockText(block) {
      if (typeof block === 'string') return block
      if (!isRecord(block)) return ''
      if (typeof block.text === 'string') return block.text
      if (typeof block.value === 'string') return block.value
      if (isRecord(block.content)) return blockText(block.content)
      return ''
    }

    function contentText(content) {
      if (typeof content === 'string') return content
      if (!Array.isArray(content)) return ''
      return content.map(blockText).filter(part => part !== '').join('\n\n')
    }

    function collapse(text) {
      return String(text).replace(/\s+/g, ' ').trim()
    }

    function makeTitle(text) {
      const lines = String(text).split(/\r?\n/)
      let line = ''
      for (const candidate of lines) {
        const trimmed = candidate.trim()
        if (trimmed === '') continue
        if (/^(【|\*\*)(您|助手|大肥鱼|User|Big Fish|Assistant)(】|\*\*)$/.test(trimmed)) continue
        if (/^(```|---|\*\*\*|___)/.test(trimmed)) continue
        line = trimmed
        break
      }
      const clean = collapse(plainText(line))
      return (clean === '' ? tr('card.untitled') : clean).slice(0, 48)
    }

    function makePreview(text) {
      return collapse(plainText(text)).slice(0, CARD_PREVIEW)
    }

    function stamp(value) {
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      const pad = (part) => String(part).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    function shortSession(sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return ''
      return sessionId.slice(0, 8)
    }

    /** One human-readable origin line: conversation title, Turn, saved time. */
    function sourceLine(item) {
      const parts = []
      if (item.sessionTitle !== '') parts.push(item.sessionTitle)
      else if (item.sessionId !== '') parts.push(fmt('source.session', { id: shortSession(item.sessionId) }))
      if (item.kind === 'turn' && item.turn !== null) parts.push(fmt('source.turn', { n: item.turn }))
      if (item.kind === 'selection') parts.push(fmt('card.selection'))
      parts.push(stamp(item.createdAt))
      return parts.join(' · ')
    }

    /** One short origin label for a card footer chip. */
    function sourceChip(item) {
      if (item.sessionTitle !== '') return item.sessionTitle
      if (item.sessionId !== '') return fmt('source.session', { id: shortSession(item.sessionId) })
      return item.kind === 'turn' ? fmt('card.turn') : fmt('card.selection')
    }

    function copyText(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).catch(() => copyFallback(text))
        return
      }
      copyFallback(text)
    }

    function copyFallback(text) {
      try {
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.cssText = 'position:fixed;left:-9999px;top:0;'
        document.body.append(area)
        area.select()
        document.execCommand('copy')
        area.remove()
      } catch (error) {
        /* nothing else to try */
      }
    }

    /* ----------------------------------------------------------------- markdown */

    /* Ordered from most to least specific so a fence wins over emphasis. */
    const INLINE_PATTERN = /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\n]+\*|_[^_\n]+_|\[[^\]\n]+\]\([^)\s]+\))/g

    function resetInline() {
      INLINE_PATTERN.lastIndex = 0
    }

    /** Render one line of inline Markdown as React children. */
    function inlineNodes(text, keyPrefix) {
      const nodes = []
      let lastIndex = 0
      let part = 0
      let match
      resetInline()
      while ((match = INLINE_PATTERN.exec(text)) !== null) {
        if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index))
        const token = match[0]
        const key = `${keyPrefix}-${part}`
        part += 1
        if (token.startsWith('`')) {
          nodes.push(h('code', { className: 'cf-md-code-inline', key }, token.slice(1, -1)))
        } else if (token.startsWith('**') || token.startsWith('__')) {
          nodes.push(h('strong', { key }, token.slice(2, -2)))
        } else if (token.startsWith('~~')) {
          nodes.push(h('del', { key }, token.slice(2, -2)))
        } else if (token.startsWith('[')) {
          const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token)
          nodes.push(link === null
            ? token
            : h('a', {
              key,
              className: 'cf-md-link',
              href: link[2],
              target: '_blank',
              rel: 'noreferrer noopener',
            }, link[1]))
        } else {
          nodes.push(h('em', { key }, token.slice(1, -1)))
        }
        lastIndex = match.index + token.length
      }
      if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
      return nodes
    }

    const CJK = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/

    /* The role labels this board writes into a saved Turn. */
    const ROLE_LINE = /^\*\*(您|助手|大肥鱼|User|Big Fish|Assistant)\*\*$/

    /** Strip Markdown syntax for a title or a one-line preview. */
    function plainText(markdown) {
      return String(markdown === undefined || markdown === null ? '' : markdown)
        .replace(/```[^\n]*\n?/g, ' ')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/^\s*[-*+]\s+/gm, '')
        .replace(/^\s*\d+[.)]\s+/gm, '')
        .replace(/^\s*>\s?/gm, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/(\*\*|__|~~|`)/g, '')
        .replace(/(^|\s)\*([^*\n]+)\*(?=\s|$)/g, '$1$2')
        .replace(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/gm, ' ')
    }

    function normalizeMarkdown(text) {
      return String(text)
        .replace(/\r\n?/g, '\n')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/^\n+/, '')
        .replace(/\n+$/, '')
    }

    /** Serialize a selected DOM fragment back to Markdown, so a selection keeps
        its headings, lists, quotes, emphasis, links, and code fences. */
    function serializeMarkdown(node, options) {
      const opts = options || {}
      if (node === null || node === undefined) return ''
      if (node.nodeType === 3) {
        const text = node.nodeValue || ''
        return opts.pre === true ? text : text.replace(/\s+/g, ' ')
      }
      if (node.nodeType === 11) {
        return Array.from(node.childNodes).map(child => serializeMarkdown(child, opts)).join('')
      }
      if (node.nodeType !== 1) return ''
      const tag = node.tagName ? node.tagName.toUpperCase() : ''
      const children = () => Array.from(node.childNodes).map(child => serializeMarkdown(child, opts)).join('')
      if (tag === 'BR') return '\n'
      if (tag === 'STRONG' || tag === 'B') {
        const inner = children().trim()
        return inner === '' ? '' : `**${inner}**`
      }
      if (tag === 'EM' || tag === 'I') {
        const inner = children().trim()
        return inner === '' ? '' : `*${inner}*`
      }
      if (tag === 'DEL' || tag === 'S') {
        const inner = children().trim()
        return inner === '' ? '' : `~~${inner}~~`
      }
      if (tag === 'CODE') {
        if (opts.pre === true) return children()
        const inner = node.textContent || ''
        return inner === '' ? '' : '`' + inner + '`'
      }
      if (tag === 'PRE') {
        const codeNode = typeof node.querySelector === 'function' ? node.querySelector('code') : null
        const className = codeNode !== null && typeof codeNode.className === 'string' ? codeNode.className : ''
        const match = /language-([\w+#.-]+)/.exec(className)
        const lang = match === null ? '' : match[1]
        const code = (node.textContent || '').replace(/\n$/, '')
        if (code === '') return ''
        return `\n\`\`\`${lang}\n${code}\n\`\`\`\n`
      }
      if (tag === 'A') {
        const inner = children().trim()
        const href = typeof node.getAttribute === 'function' ? node.getAttribute('href') : ''
        return href !== '' && inner !== '' ? `[${inner}](${href})` : inner
      }
      if (/^H[1-6]$/.test(tag)) {
        const level = Number(tag.charAt(1))
        const inner = children().trim()
        return inner === '' ? '' : `\n${'#'.repeat(level)} ${inner}\n`
      }
      if (tag === 'LI') {
        const inner = children().trim()
        return inner === '' ? '' : `\n- ${inner}`
      }
      if (tag === 'BLOCKQUOTE') {
        const inner = children().trim()
        if (inner === '') return ''
        return `\n${inner.split('\n').map(line => `> ${line}`).join('\n')}\n`
      }
      if (tag === 'HR') return '\n---\n'
      if (tag === 'TABLE') {
        const rows = typeof node.querySelectorAll === 'function' ? Array.from(node.querySelectorAll('tr')) : []
        if (rows.length === 0) return ''
        const lines = rows.map((row) => {
          const cells = Array.from(row.querySelectorAll('th,td')).map(cell => (cell.textContent || '').trim())
          return '| ' + cells.join(' | ') + ' |'
        })
        const headerCells = rows[0].querySelectorAll('th,td')
        lines.splice(1, 0, '| ' + Array.from(headerCells).map(() => '---').join(' | ') + ' |')
        return `\n${lines.join('\n')}\n`
      }
      if (tag === 'P' || tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE'
        || tag === 'UL' || tag === 'OL' || tag === 'DL' || tag === 'FIGCAPTION') {
        const inner = children().trim()
        return inner === '' ? '' : `\n${inner}\n`
      }
      return children()
    }

    function selectionMarkdown(selection) {
      if (selection === null || selection.rangeCount === 0) return ''
      let fragment = null
      try {
        fragment = selection.getRangeAt(0).cloneContents()
      } catch (error) {
        return ''
      }
      if (fragment === null) return ''
      try {
        return normalizeMarkdown(serializeMarkdown(fragment))
      } catch (error) {
        return ''
      }
    }

    /** CommonMark soft breaks: a single newline joins its lines. */
    function joinSoftLines(lines) {
      let out = ''
      lines.forEach((line, index) => {
        if (index === 0) {
          out = line.trim()
          return
        }
        const text = line.trim()
        if (text === '') return
        const previous = out.slice(-1)
        const next = text.slice(0, 1)
        out += (CJK.test(previous) || CJK.test(next) ? '' : ' ') + text
      })
      return out
    }

    /** Split Markdown into block records; unknown constructs stay paragraphs. */
    function parseMarkdown(text) {
      const lines = String(text === undefined || text === null ? '' : text).replace(/\r\n?/g, '\n').split('\n')
      const blocks = []
      let index = 0
      const bullet = /^\s*[-*+]\s+/
      const ordered = /^\s*\d+[.)]\s+/
      while (index < lines.length) {
        const line = lines[index]
        if (line.trim() === '') {
          index += 1
          continue
        }
        const fence = /^```\s*([\w+#.-]*)\s*$/.exec(line)
        if (fence !== null) {
          const body = []
          index += 1
          while (index < lines.length && !/^```/.test(lines[index])) {
            body.push(lines[index])
            index += 1
          }
          if (index < lines.length) index += 1
          blocks.push({ type: 'code', lang: fence[1], code: body.join('\n') })
          continue
        }
        const heading = /^(#{1,4})\s+(.*)$/.exec(line)
        if (heading !== null) {
          blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] })
          index += 1
          continue
        }
        if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
          blocks.push({ type: 'hr' })
          index += 1
          continue
        }
        if (/^\s*>\s?/.test(line)) {
          const body = []
          while (index < lines.length && /^\s*>\s?/.test(lines[index])) {
            body.push(lines[index].replace(/^\s*>\s?/, ''))
            index += 1
          }
          blocks.push({ type: 'quote', lines: body })
          continue
        }
        if (bullet.test(line) || ordered.test(line)) {
          const isOrdered = ordered.test(line)
          const marker = isOrdered ? ordered : bullet
          const items = []
          while (index < lines.length && marker.test(lines[index])) {
            let item = lines[index].replace(marker, '')
            index += 1
            while (index < lines.length && /^\s{2,}\S/.test(lines[index]) && !marker.test(lines[index])) {
              item += '\n' + lines[index].trim()
              index += 1
            }
            items.push(item)
          }
          blocks.push({ type: 'list', ordered: isOrdered, items })
          continue
        }
        const tableDivider = index + 1 < lines.length
          ? /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)+\|?\s*$/.test(lines[index + 1])
          : false
        if (line.includes('|') && tableDivider) {
          const splitRow = (row) => row
            .replace(/^\s*\|/, '')
            .replace(/\|\s*$/, '')
            .split('|')
            .map(cell => cell.trim())
          const header = splitRow(line)
          index += 2
          const rows = []
          while (index < lines.length && lines[index].trim() !== '' && lines[index].includes('|')) {
            rows.push(splitRow(lines[index]))
            index += 1
          }
          blocks.push({ type: 'table', header, rows })
          continue
        }
        const body = []
        while (
          index < lines.length
          && lines[index].trim() !== ''
          && !/^(#{1,4}\s|```|>|\s*([-*+]|\d+[.)])\s)/.test(lines[index])
        ) {
          body.push(lines[index])
          index += 1
        }
        blocks.push({ type: 'para', lines: body })
      }
      return blocks
    }

    function renderMarkdownBlock(block, key) {
      if (block.type === 'heading') {
        const level = Math.min(block.level + 2, 6)
        return h('h' + level, { className: 'cf-md-heading', key }, inlineNodes(block.text, key))
      }
      if (block.type === 'code') {
        return h('div', { className: 'cf-md-codeblock', key },
          block.lang === '' ? null : h('span', { className: 'cf-md-lang' }, block.lang),
          h('pre', { className: 'cf-md-pre' }, h('code', { className: 'cf-md-code' }, block.code)))
      }
      if (block.type === 'hr') return h('hr', { className: 'cf-md-hr', key })
      if (block.type === 'quote') {
        return h('blockquote', { className: 'cf-md-quote', key }, block.lines.flatMap((line, lineIndex) => (
          lineIndex === 0
            ? inlineNodes(line, key + '-' + lineIndex)
            : [h('br', { key: 'br' + lineIndex }), ...inlineNodes(line, key + '-' + lineIndex)]
        )))
      }
      if (block.type === 'list') {
        const tag = block.ordered ? 'ol' : 'ul'
        return h(tag, { className: 'cf-md-list', key }, block.items.map((item, itemIndex) => {
          const task = /^\[([ xX])\]\s+([\s\S]*)$/.exec(item)
          const itemKey = key + '-' + itemIndex
          if (task !== null) {
            return h('li', { key: itemIndex, className: 'cf-md-task' },
              h('span', {
                className: 'cf-md-check' + (task[1].toLowerCase() === 'x' ? ' is-done' : ''),
                'aria-hidden': 'true',
              }, '✓'),
              h('span', null, inlineNodes(task[2], itemKey)))
          }
          return h('li', { key: itemIndex }, inlineNodes(item, itemKey))
        }))
      }
      if (block.type === 'table') {
        return h('table', { className: 'cf-md-table', key },
          h('thead', null, h('tr', null, block.header.map((cell, cellIndex) => h(
            'th', { key: cellIndex }, inlineNodes(cell, key + '-h' + cellIndex),
          )))),
          h('tbody', null, block.rows.map((row, rowIndex) => h('tr', { key: rowIndex }, row.map((cell, cellIndex) => h(
            'td', { key: cellIndex }, inlineNodes(cell, key + '-' + rowIndex + '-' + cellIndex),
          ))))))
      }
      const soft = joinSoftLines(block.lines)
      if (ROLE_LINE.test(soft.trim())) {
        return h('p', { className: 'cf-md-role', key }, soft.replace(/\*\*/g, '').trim())
      }
      return h('p', { className: 'cf-md-para', key }, inlineNodes(soft, key))
    }

    /** Which role label a block carries, if any. */
    function roleOfBlock(block) {
      if (block.type !== 'para') return null
      const soft = joinSoftLines(block.lines).trim()
      if (!ROLE_LINE.test(soft)) return null
      const label = soft.replace(/\*\*/g, '').trim()
      return label === '您' || label === 'User' ? 'user' : 'assistant'
    }

    /** Group blocks under their role labels so the user side can become a bubble. */
    function splitMarkdownSections(blocks) {
      const sections = []
      let current = { role: null, blocks: [] }
      blocks.forEach((block) => {
        const role = roleOfBlock(block)
        if (role !== null) {
          if (current.blocks.length > 0 || current.role !== null) sections.push(current)
          current = { role, blocks: [] }
          return
        }
        current.blocks.push(block)
      })
      if (current.blocks.length > 0 || current.role !== null) sections.push(current)
      return sections
    }

    function MarkdownView(props) {
      const sections = useMemo(() => splitMarkdownSections(parseMarkdown(props.text)), [props.text])
      return h('div', { className: 'cf-md' }, sections.map((section, index) => {
        const key = 'sec' + index
        const content = section.blocks.map((block, blockIndex) => renderMarkdownBlock(block, key + '-' + blockIndex))
        if (section.role === 'user') {
          return h('div', { key, className: 'cf-md-section is-user' },
            h('div', { className: 'cf-md-bubble' }, content))
        }
        return h('div', { key, className: 'cf-md-section' }, content)
      }))
    }

    function inlineToHtml(text) {
      let out = ''
      let lastIndex = 0
      let match
      resetInline()
      while ((match = INLINE_PATTERN.exec(text)) !== null) {
        if (match.index > lastIndex) out += escapeHtml(text.slice(lastIndex, match.index))
        const token = match[0]
        if (token.startsWith('`')) {
          out += '<code>' + escapeHtml(token.slice(1, -1)) + '</code>'
        } else if (token.startsWith('**') || token.startsWith('__')) {
          out += '<strong>' + escapeHtml(token.slice(2, -2)) + '</strong>'
        } else if (token.startsWith('~~')) {
          out += '<del>' + escapeHtml(token.slice(2, -2)) + '</del>'
        } else if (token.startsWith('[')) {
          const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token)
          out += link === null
            ? escapeHtml(token)
            : '<a href="' + escapeHtml(link[2]) + '">' + escapeHtml(link[1]) + '</a>'
        } else {
          out += '<em>' + escapeHtml(token.slice(1, -1)) + '</em>'
        }
        lastIndex = match.index + token.length
      }
      if (lastIndex < text.length) out += escapeHtml(text.slice(lastIndex))
      return out
    }

    /** Markdown to HTML for the exported document; class names mirror the page,
        so MARKDOWN_CSS styles both surfaces identically. */
    function blockToHtml(block) {
      if (block.type === 'heading') {
        const level = Math.min(block.level + 2, 6)
        return `<h${level} class="cf-md-heading">${inlineToHtml(block.text)}</h${level}>`
      }
      if (block.type === 'code') {
        const lang = block.lang === '' ? '' : `<span class="cf-md-lang">${escapeHtml(block.lang)}</span>`
        return `<div class="cf-md-codeblock">${lang}<pre class="cf-md-pre"><code class="cf-md-code">${escapeHtml(block.code)}</code></pre></div>`
      }
      if (block.type === 'hr') return '<hr class="cf-md-hr">'
      if (block.type === 'quote') {
        return `<blockquote class="cf-md-quote">${block.lines.map(inlineToHtml).join('<br>')}</blockquote>`
      }
      if (block.type === 'list') {
        const tag = block.ordered ? 'ol' : 'ul'
        return `<${tag} class="cf-md-list">${block.items.map((item) => {
          const task = /^\[([ xX])\]\s+([\s\S]*)$/.exec(item)
          if (task !== null) {
            const done = task[1].toLowerCase() === 'x'
            return `<li class="cf-md-task"><span class="cf-md-check${done ? ' is-done' : ''}">${done ? '✓' : ''}</span>${inlineToHtml(task[2])}</li>`
          }
          return `<li>${inlineToHtml(item)}</li>`
        }).join('')}</${tag}>`
      }
      if (block.type === 'table') {
        const head = `<tr>${block.header.map(cell => `<th>${inlineToHtml(cell)}</th>`).join('')}</tr>`
        const body = block.rows.map(row => `<tr>${row.map(cell => `<td>${inlineToHtml(cell)}</td>`).join('')}</tr>`).join('')
        return `<table class="cf-md-table"><thead>${head}</thead><tbody>${body}</tbody></table>`
      }
      return `<p class="cf-md-para">${inlineToHtml(joinSoftLines(block.lines))}</p>`
    }

    function markdownToHtml(text) {
      const sections = splitMarkdownSections(parseMarkdown(text))
      if (sections.length === 0) return ''
      const body = sections.map((section) => {
        const inner = section.blocks.map(blockToHtml).join('\n')
        if (section.role === 'user') {
          return `<div class="cf-md-section is-user"><div class="cf-md-bubble">${inner}</div></div>`
        }
        return `<div class="cf-md-section">${inner}</div>`
      }).join('\n')
      return `<div class="cf-md">${body}</div>`
    }

    /* -------------------------------------------------------------------- print */

    /* ------------------------------------------------------- markdown export */

    function yamlQuote(value) {
      const text = String(value === undefined || value === null ? '' : value)
      return '"' + text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n') + '"'
    }

    function markdownFileName(title) {
      const base = collapse(plainText(title)).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 60)
      return (base === '' ? 'favorite' : base) + '.md'
    }

    /** A self-contained Markdown document. A locked card exports its ciphertext,
        so moving a favorite off this machine never needs the password. */
    function buildMarkdownDocument(item, plain) {
      const lines = [
        '---',
        `title: ${yamlQuote(item.title)}`,
        `kind: ${item.kind === 'selection' ? 'selection' : 'turn'}`,
      ]
      if (item.sessionTitle !== '') lines.push(`session: ${yamlQuote(item.sessionTitle)}`)
      if (typeof item.turn === 'number') lines.push(`turn: ${item.turn}`)
      lines.push(`created: ${new Date(item.createdAt).toISOString()}`)
      if (item.lock === null) {
        lines.push('encrypted: false', '---', '')
        return lines.join('\n') + (typeof plain === 'string' ? plain : item.text) + '\n'
      }
      lines.push(
        'encrypted: true',
        'cipher: AES-GCM',
        'kdf: PBKDF2-SHA256',
        `iterations: ${LOCK_ITERATIONS}`,
        `salt: ${item.lock.salt}`,
        `iv: ${item.lock.iv}`,
        '---',
        '',
        '```base64',
        item.lock.ct,
        '```',
        '',
      )
      return lines.join('\n')
    }

    function downloadMarkdown(item, plain, onFallback) {
      const text = buildMarkdownDocument(item, plain)
      try {
        const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = markdownFileName(item.title)
        link.rel = 'noopener'
        link.style.display = 'none'
        document.body.append(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 30000)
        return true
      } catch (error) {
        if (typeof onFallback === 'function') onFallback()
        return false
      }
    }

    /* ------------------------------------------------------- markdown import */

    function parseFrontMatter(text) {
      const normalized = String(text).replace(/\r\n?/g, '\n')
      if (!normalized.startsWith('---\n')) return { meta: {}, body: normalized }
      const end = normalized.indexOf('\n---\n', 4)
      if (end < 0) return { meta: {}, body: normalized }
      const meta = {}
      normalized.slice(4, end).split('\n').forEach((line) => {
        const match = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line.trim())
        if (match === null) return
        let value = match[2].trim()
        if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
          value = value.slice(1, -1)
            .replace(/\\n/g, '\n')
            .replace(/\\"/g, '"')
            .replace(/\\\\/g, '\\')
        }
        meta[match[1]] = value
      })
      return { meta, body: normalized.slice(end + 5) }
    }

    function extractCipherText(body) {
      const fence = /```[a-zA-Z0-9]*\n([\s\S]*?)```/.exec(body)
      const raw = fence === null ? body : fence[1]
      return raw.split('\n')
        .map(line => line.trim())
        .filter(line => line !== '' && line.charAt(0) !== '>')
        .join('')
    }

    /** Read one document back into a saved entry. A locked one keeps its
        ciphertext; the password is asked for only when the card is opened. */
    function itemFromMarkdown(source) {
      const parsed = parseFrontMatter(source)
      const meta = parsed.meta
      const body = parsed.body.trim()
      const encrypted = meta.encrypted === 'true'
      const kind = meta.kind === 'selection' ? 'selection' : 'turn'
      const sessionTitle = (meta.session || '').trim()
      const turn = /^\d+$/.test(meta.turn || '') ? Number(meta.turn) : null
      const created = Date.parse(meta.created || '')
      const createdAt = Number.isNaN(created) ? undefined : created
      if (encrypted) {
        const salt = (meta.salt || '').trim()
        const iv = (meta.iv || '').trim()
        const cipher = extractCipherText(body)
        if (salt === '' || iv === '' || cipher === '') return null
        return {
          kind,
          title: (meta.title || '').trim() || tr('card.untitled'),
          text: '',
          preview: '',
          sessionTitle,
          turn,
          createdAt,
          lock: { v: 1, salt, iv, ct: cipher },
        }
      }
      if (body === '') return null
      return {
        kind,
        title: (meta.title || '').trim() || makeTitle(body),
        text: body,
        preview: makePreview(body),
        sessionTitle,
        turn,
        createdAt,
        lock: null,
      }
    }
    /* ------------------------------------------------------------------ export */

    function buildPrintBody(item, plain) {
      const meta = sourceLine(item)
      return '<article class="doc">'
        + `<h1 class="doc-title">${escapeHtml(item.title)}</h1>`
        + `<p class="doc-meta">${escapeHtml(meta)}</p>`
        + markdownToHtml(plain)
        + '</article>'
    }

    /* Printed from the main window: an Electron shell routes window.print() to
       the system print dialog, where "Microsoft Print to PDF" writes the file. */
    const PRINT_STYLE = [
      '@page{size:A4;margin:16mm}',
      '#cf-print-root{display:none}',
      '@media print{',
      'html,body{background:#fff}',
      'body>*:not(#cf-print-root){display:none!important}',
      '#cf-print-root{display:block!important;padding:0;',
      '-webkit-print-color-adjust:exact;print-color-adjust:exact}',
      '#cf-print-root .doc{max-width:none;margin:0;padding:0}',
      '#cf-print-root .doc-title{font-size:22px;line-height:1.35;font-weight:600;margin:0 0 8px}',
      '#cf-print-root .doc-meta{font-size:12px;line-height:18px;color:#6b6b6b;',
      'margin:0 0 22px;padding-bottom:12px;border-bottom:1px solid #e2e2e2}',
      '}',
    ].join('')

    function printDocument(item, plain, onFallback) {
      const fallback = () => {
        copyText(plain)
        if (typeof onFallback === 'function') onFallback()
      }
      const previous = document.getElementById('cf-print-root')
      if (previous !== null) previous.remove()
      const previousStyle = document.getElementById('cf-print-style')
      if (previousStyle !== null) previousStyle.remove()

      const root = document.createElement('div')
      root.id = 'cf-print-root'
      root.innerHTML = buildPrintBody(item, plain)
      const style = document.createElement('style')
      style.id = 'cf-print-style'
      style.textContent = PRINT_STYLE

      let cleaned = false
      const cleanup = () => {
        if (cleaned) return
        cleaned = true
        root.remove()
        style.remove()
        window.removeEventListener('afterprint', cleanup)
      }

      document.body.append(root)
      document.head.append(style)
      window.addEventListener('afterprint', cleanup, { once: true })
      try {
        window.print()
      } catch (error) {
        cleanup()
        fallback()
        return false
      }
      window.setTimeout(cleanup, 1500)
      return true
    }

    /* --------------------------------------------------------------------- svg */

    function StarGlyph(props) {
      const filled = props && props.filled === true
      return h('svg', {
        width: 15, height: 15, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: filled ? 'currentColor' : 'none',
        stroke: 'currentColor', strokeWidth: filled ? 0 : 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      }, h('path', {
        d: 'M12 3.6 14.5 9 20.4 9.7 16.2 13.7 17.2 19.5 12 16.8 6.8 19.5 7.8 13.7 3.6 9.7 9.5 9Z',
      }))
    }

    function PinGlyph() {
      return h('svg', {
        width: 12, height: 12, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
      }, h('path', { d: 'M9 4h6l-1 5 3.5 3.5H6.5L10 9 9 4Z' }), h('path', { d: 'M12 12.5V20' }))
    }

    function LockGlyph(props) {
      const size = props && typeof props.size === 'number' ? props.size : 12
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
      }, h('rect', { x: 5, y: 10.5, width: 14, height: 9.5, rx: 2.4 }), h('path', { d: 'M8.4 10.5V8a3.6 3.6 0 0 1 7.2 0v2.5' }))
    }

    function CloseGlyph() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round',
      }, h('path', { d: 'M6 6l12 12M18 6 6 18' }))
    }

    function BackGlyph() {
      return h('svg', {
        width: 18, height: 18, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
      }, h('path', { d: 'M14.5 5.5 8 12l6.5 6.5' }))
    }

    function CopyGlyph() {
      return h('svg', {
        width: 15, height: 15, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('rect', { x: 9, y: 9, width: 11, height: 11, rx: 2.4 }),
      h('path', { d: 'M15 6.5V5.6A2.6 2.6 0 0 0 12.4 3H5.6A2.6 2.6 0 0 0 3 5.6v6.8A2.6 2.6 0 0 0 5.6 15h.9' }))
    }

    function PrintGlyph() {
      return h('svg', {
        width: 15, height: 15, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M7 9V4h10v5' }),
      h('rect', { x: 4, y: 9, width: 16, height: 7, rx: 2 }),
      h('path', { d: 'M7 14h10v6H7z' }))
    }

    function PencilGlyph() {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M4 20h4L19 9l-4-4L4 16z' }),
      h('path', { d: 'M13.5 6.5l4 4' }))
    }

    function TrashGlyph() {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M4.5 7h15' }),
      h('path', { d: 'M9.5 7V5.2h5V7' }),
      h('path', { d: 'M6.5 7l.9 12.2h9.2L17.5 7' }))
    }

    function FileDownGlyph() {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M13.5 3.5H7.2v17h9.6V6.5z' }),
      h('path', { d: 'M13.5 3.5v3h3.3' }),
      h('path', { d: 'M12 10.5v6' }),
      h('path', { d: 'M9.6 14.2 12 16.6l2.4-2.4' }))
    }

    function LockClosedGlyph() {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('rect', { x: 5.5, y: 11, width: 13, height: 9.2, rx: 2.4 }),
      h('path', { d: 'M8.6 11V8a3.4 3.4 0 0 1 6.8 0v3' }),
      h('path', { d: 'M12 14.6v2.2' }))
    }

    function LockOpenGlyph() {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('rect', { x: 3.4, y: 11.4, width: 10.6, height: 8.8, rx: 2.2 }),
      /* The shackle swings out past the body and never comes back down: an
         unmistakably open lock, not a shifted closed one. */
      h('path', { d: 'M9.4 11.4V8.2a3.7 3.7 0 0 1 7.4 0' }),
      h('path', { d: 'M8.7 14.9v2.3' }))
    }

    function ImportGlyph() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M12 3.5v10.5' }),
      h('path', { d: 'M8 10.5 12 14.5 16 10.5' }),
      h('path', { d: 'M5 19.5h14' }))
    }

    function PanelIcon(props) {
      const size = props && typeof props.size === 'number' && props.size > 0 ? props.size : 16
      const active = !!(props && props.active)
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: active ? 1.9 : 1.6,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', {
        d: 'M12 3.4 14.29 8.84 20.18 9.34 15.71 13.21 17.05 18.96 12 15.9 6.95 18.96 8.29 13.21 3.82 9.34 9.71 8.84Z',
        fill: active ? 'currentColor' : 'none',
      }))
    }

    /* ------------------------------------------------------------------- modal */

    function Modal(props) {
      const titleId = 'cf-dialog-title'
      useEffect(() => {
        const onKey = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            props.onClose()
          }
        }
        document.addEventListener('keydown', onKey, true)
        return () => document.removeEventListener('keydown', onKey, true)
      }, [props.onClose])
      return h('div', {
        className: props.veil === 'opaque' ? 'cf-scrim is-opaque' : 'cf-scrim',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) props.onClose()
        },
      }, h('div', {
        className: 'cf-dialog',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': titleId,
      },
      h('div', { className: 'cf-dialog-head' },
        h('h2', { className: 'cf-dialog-title', id: titleId }, props.title),
        h('button', {
          type: 'button', className: 'cf-icon-btn', onClick: props.onClose,
          'aria-label': fmt('dialog.close'), title: fmt('dialog.close'),
        }, h(CloseGlyph))),
      h('div', { className: 'cf-dialog-body' }, props.children),
      props.footer ? h('div', { className: 'cf-dialog-foot' }, props.footer) : null))
    }

    function Field(props) {
      return h('label', { className: 'cf-field' },
        h('span', { className: 'cf-field-label' }, props.label),
        h('input', {
          className: 'cf-input',
          type: props.type || 'text',
          value: props.value,
          placeholder: props.placeholder || '',
          autoComplete: props.autoComplete || 'off',
          autoFocus: props.autoFocus === true,
          onChange: (event) => props.onChange(event.target.value),
          onKeyDown: props.onEnter
            ? (event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                props.onEnter()
              }
            }
            : undefined,
        }))
    }

    function ErrorLine(props) {
      if (!props.text) return null
      return h('p', { className: 'cf-error', role: 'alert' }, props.text)
    }

    /* ------------------------------------------------------------------ cards */

    function Card(props) {
      const item = props.item
      const dragging = props.dragging === true
      /* Freeze the stagger slot at mount: a reorder changes `index`, and
         changing the animation delay would restart the entrance animation. */
      const seedIndex = useRef(props.index)
      /* The entrance animation runs once. After it settles the card opts out of
         `animation`, so removing a rule later (drag end) cannot replay it. */
      const [entered, setEntered] = useState(props.instant === true)
      useEffect(() => {
        if (entered) return undefined
        const timer = window.setTimeout(() => setEntered(true), 900)
        return () => window.clearTimeout(timer)
      }, [entered])
      const onMenu = (event) => {
        event.preventDefault()
        event.stopPropagation()
        props.onMenu(item, event.clientX, event.clientY)
      }
      const offset = props.dragOffset
      const style = {
        '--cf-i': String(Math.min(typeof seedIndex.current === 'number' ? seedIndex.current : 0, 12)),
      }
      if (dragging && offset) {
        style.position = 'absolute'
        style.left = `${offset.left}px`
        style.top = `${offset.top}px`
        style.width = `${offset.width}px`
        style.height = `${offset.height}px`
        style.margin = 0
        style.transform = `translate3d(${offset.dx}px, ${offset.dy}px, 0) scale(1.04)`
        style.transition = 'none'
        style.zIndex = 6
        style.cursor = 'grabbing'
        style.pointerEvents = 'none'
      }
      return h('article', {
        className: 'cf-card'
          + (item.pinned ? ' is-pinned' : '')
          + (item.lock ? ' is-locked' : '')
          + (dragging ? ' is-dragging' : '')
          + (entered ? ' is-entered' : ''),
        tabIndex: 0,
        role: 'button',
        'aria-label': item.title,
        title: item.title,
        'data-cf-id': item.id,
        style,
        onClick: (event) => props.onOpen(item, event.currentTarget),
        onPointerDown: (event) => props.onDragStart(event, item),
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            props.onOpen(item, event.currentTarget)
          }
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault()
            const rect = event.currentTarget.getBoundingClientRect()
            props.onMenu(item, rect.left + 24, rect.top + 24)
          }
        },
        onContextMenu: onMenu,
      },
      h('div', { className: 'cf-card-head' },
        h('span', { className: 'cf-card-title' }, item.title),
        item.pinned ? h('span', { className: 'cf-card-badge', title: fmt('panel.pinned') }, h(PinGlyph)) : null,
        item.lock ? h('span', { className: 'cf-card-badge', title: fmt('menu.locked') }, h(LockGlyph)) : null),
      h('p', { className: 'cf-card-preview' + (item.lock ? ' is-locked' : '') }, item.lock
        ? fmt('card.noPreview')
        : (item.preview === '' ? fmt('card.noPreviewPlain') : item.preview)),
      h('div', { className: 'cf-card-foot' },
        h('span', { className: 'cf-chip', title: sourceLine(item) }, sourceChip(item)),
        h('span', { className: 'cf-card-time' }, stamp(item.createdAt))))
    }

    /* --------------------------------------------------------------- card menu */

    function CardMenu(props) {
      const item = props.item
      const ref = useRef(null)
      useEffect(() => {
        const onPointer = (event) => {
          if (ref.current && ref.current.contains(event.target)) return
          props.onClose()
        }
        const onKey = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            props.onClose()
          }
        }
        document.addEventListener('pointerdown', onPointer, true)
        document.addEventListener('keydown', onKey, true)
        window.addEventListener('blur', props.onClose)
        return () => {
          document.removeEventListener('pointerdown', onPointer, true)
          document.removeEventListener('keydown', onKey, true)
          window.removeEventListener('blur', props.onClose)
        }
      }, [props.onClose])

      const width = 220
      const height = 268
      const left = Math.max(8, Math.min(props.x, window.innerWidth - width - 8))
      const top = Math.max(8, Math.min(props.y, window.innerHeight - height - 8))
      const rows = [
        {
          key: 'pin',
          icon: PinGlyph,
          label: item.pinned ? fmt('menu.unpin') : fmt('menu.pin'),
          run: () => props.action('pin', item),
        },
        { key: 'rename', icon: PencilGlyph, label: fmt('menu.rename'), run: () => props.action('rename', item) },
        item.lock
          ? { key: 'unlock', icon: LockGlyph, label: fmt('menu.unlock'), run: () => props.action('unlock', item) }
          : { key: 'lock', icon: LockGlyph, label: fmt('menu.lock'), run: () => props.action('lock', item) },
        { key: 'print', icon: PrintGlyph, label: fmt('menu.print'), run: () => props.action('print', item) },
        { key: 'markdown', icon: FileDownGlyph, label: fmt('menu.markdown'), run: () => props.action('markdown', item) },
        { key: 'delete', icon: TrashGlyph, label: fmt('menu.delete'), danger: true, run: () => props.action('delete', item) },
      ]
      return h('div', {
        className: 'cf-menu', role: 'menu', ref,
        style: { position: 'fixed', left: `${left}px`, top: `${top}px`, width: `${width}px` },
      }, rows.map(row => h('button', {
        key: row.key,
        type: 'button',
        role: 'menuitem',
        className: 'cf-menu-item' + (row.danger ? ' is-danger' : ''),
        onClick: () => {
          props.onClose()
          row.run()
        },
      }, h('span', { className: 'cf-menu-icon' }, h(row.icon)), h('span', { className: 'cf-menu-label' }, row.label))))
    }

    /* ------------------------------------------------------------------- board */

    function FavoritesPanel() {
      const [items, setItems] = useState(() => fav.list())
      const [query, setQuery] = useState('')
      const [menu, setMenu] = useState(null)
      const [dialog, setDialog] = useState(null)
      const [toast, setToast] = useState(null)
      const [error, setError] = useState('')
      const [secret, setSecret] = useState('')
      const [view, setView] = useState('list')
      const [detail, setDetail] = useState(null)
      const [dragOrder, setDragOrder] = useState(null)
      const [drag, setDrag] = useState(null)

      const stageRef = useRef(null)
      const paneRef = useRef(null)
      const zoomAnimRef = useRef(null)
      const importRef = useRef(null)
      const gridRef = useRef(null)
      const rectsRef = useRef(new Map())
      const dragRef = useRef(null)
      const droppedRef = useRef(null)
      const dragOrderRef = useRef(null)
      const suppressClickRef = useRef(false)
      const closeTimerRef = useRef(null)
      const visibleRef = useRef([])
      const itemsRef = useRef([])
      const detailRef = useRef(null)

      useEffect(() => fav.subscribe(() => setItems(fav.list())), [])

      useEffect(() => {
        if (toast === null) return undefined
        const timer = window.setTimeout(() => setToast(null), 4000)
        return () => window.clearTimeout(timer)
      }, [toast])

      useEffect(() => () => {
        if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
      }, [])

      const filtered = useMemo(() => {
        const needle = query.trim().toLowerCase()
        if (needle === '') return items
        return items.filter(item => (
          item.title.toLowerCase().includes(needle)
          || (item.lock === null && item.text.toLowerCase().includes(needle))
        ))
      }, [items, query])

      const visible = useMemo(() => {
        if (dragOrder === null) return filtered
        const byId = new Map(items.map(item => [item.id, item]))
        return dragOrder.map(id => byId.get(id)).filter(item => item !== undefined)
      }, [dragOrder, filtered, items])

      const orderKey = visible.map(item => item.id).join('|')

      useLayoutEffect(() => {
        visibleRef.current = visible
        itemsRef.current = items
        detailRef.current = detail
      })

      /* Cards swap places through a FLIP correction, so a dragged card pushes
         its neighbours aside instead of teleporting them. */
      useLayoutEffect(() => {
        const grid = gridRef.current
        if (grid === null || typeof grid.querySelectorAll !== 'function') return
        const live = new Map()
        grid.querySelectorAll('[data-cf-id]').forEach((node) => {
          const id = node.getAttribute('data-cf-id')
          if (id === null) return
          const left = node.offsetLeft
          const top = node.offsetTop
          live.set(id, { left, top })
          const previous = rectsRef.current.get(id)
          if (previous === undefined) return
          const dx = previous.left - left
          const dy = previous.top - top
          if (dx === 0 && dy === 0) return
          if (typeof node.animate !== 'function') return
          if (typeof node.getAnimations === 'function') {
            node.getAnimations().forEach((animation) => {
              if (animation.id === 'cf-flip') animation.cancel()
            })
          }
          const animation = node.animate(
            [{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
            { duration: 320, easing: 'cubic-bezier(.32, .72, 0, 1)' },
          )
          animation.id = 'cf-flip'
        })
        rectsRef.current = live
      }, [orderKey])

      /* Importing never asks for a password: a locked document is stored as its
         ciphertext and asks when the card is opened. */
      const importFiles = useCallback(async (files) => {
        if (files.length === 0) return
        let added = 0
        let failed = 0
        for (const file of files) {
          if (typeof file.size === 'number' && file.size > 2 * 1024 * 1024) {
            failed += 1
            continue
          }
          let text = ''
          try {
            text = typeof file.text === 'function' ? await file.text() : ''
          } catch (error) {
            failed += 1
            continue
          }
          const parsed = itemFromMarkdown(text)
          if (parsed === null) {
            failed += 1
            continue
          }
          const result = fav.add(parsed)
          if (result.ok) added += 1
          else failed += 1
        }
        if (added > 0) setToast(fmt('toast.imported', { n: added }))
        else setToast(fmt('error.import'))
      }, [])

      const resetDialog = useCallback(() => {
        setDialog(null)
        setError('')
        setSecret('')
      }, [])

      const openDialog = useCallback((next) => {
        setDialog(next)
        setError('')
        setSecret('')
      }, [])

      const rectToTarget = useCallback((element) => {
        const stage = stageRef.current
        if (stage === null || element === null || element === undefined
          || typeof element.getBoundingClientRect !== 'function') return null
        const stageRect = stage.getBoundingClientRect()
        if (stageRect.width <= 0 || stageRect.height <= 0) return null
        const cardRect = element.getBoundingClientRect()
        return {
          ox: cardRect.left - stageRect.left,
          oy: cardRect.top - stageRect.top,
          sx: Math.max(0.12, Math.min(1, cardRect.width / stageRect.width)),
          sy: Math.max(0.08, Math.min(1, cardRect.height / stageRect.height)),
        }
      }, [])

      /* Explicit keyframes: a CSS-visibility swap sometimes skipped the first
         interpolation, and a second open animated from the previous rectangle.
         Play each open from its own measured rectangle instead. */
      const playOpen = useCallback((target) => {
        const pane = paneRef.current
        if (pane === null) return
        if (zoomAnimRef.current !== null) {
          zoomAnimRef.current.cancel()
          zoomAnimRef.current = null
        }
        pane.style.visibility = 'visible'
        pane.style.pointerEvents = 'auto'
        pane.style.transform = 'none'
        pane.style.opacity = '1'
        pane.style.borderRadius = '0px'
        if (target === null || typeof pane.animate !== 'function') return
        const animation = pane.animate(
          [
            {
              transform: `translate3d(${target.ox}px, ${target.oy}px, 0) scale(${target.sx}, ${target.sy})`,
              opacity: '0.35',
              borderRadius: '14px',
            },
            { transform: 'translate3d(0px, 0px, 0) scale(1, 1)', opacity: '1', borderRadius: '0px' },
          ],
          { duration: 480, easing: 'cubic-bezier(.32, .72, 0, 1)', fill: 'forwards' },
        )
        animation.onfinish = () => {
          pane.style.transform = 'none'
          pane.style.opacity = '1'
          pane.style.borderRadius = '0px'
          animation.cancel()
          if (zoomAnimRef.current === animation) zoomAnimRef.current = null
        }
        zoomAnimRef.current = animation
      }, [])

      const playClose = useCallback((target, done) => {
        const pane = paneRef.current
        if (pane === null) {
          done()
          return
        }
        if (zoomAnimRef.current !== null) {
          zoomAnimRef.current.cancel()
          zoomAnimRef.current = null
        }
        pane.style.pointerEvents = 'none'
        if (target === null || typeof pane.animate !== 'function') {
          pane.style.visibility = 'hidden'
          pane.style.opacity = '0'
          done()
          return
        }
        const animation = pane.animate(
          [
            { transform: 'translate3d(0px, 0px, 0) scale(1, 1)', opacity: '1', borderRadius: '0px' },
            {
              transform: `translate3d(${target.ox}px, ${target.oy}px, 0) scale(${target.sx}, ${target.sy})`,
              opacity: '0',
              borderRadius: '14px',
            },
          ],
          { duration: 420, easing: 'cubic-bezier(.32, .72, 0, 1)', fill: 'forwards' },
        )
        animation.onfinish = () => {
          pane.style.visibility = 'hidden'
          pane.style.opacity = '0'
          animation.cancel()
          if (zoomAnimRef.current === animation) zoomAnimRef.current = null
          done()
        }
        zoomAnimRef.current = animation
      }, [])

      const openDetail = useCallback((item, plain, locked, element) => {
        if (closeTimerRef.current !== null) {
          window.clearTimeout(closeTimerRef.current)
          closeTimerRef.current = null
        }
        const target = rectToTarget(element)
        setDetail({ item, plain, locked })
        setView('detail')
        playOpen(target)
      }, [playOpen, rectToTarget])

      const closeDetail = useCallback(() => {
        const current = detailRef.current
        const grid = gridRef.current
        let target = null
        if (grid !== null && current !== null && typeof grid.querySelector === 'function') {
          const card = grid.querySelector('[data-cf-id="' + current.item.id + '"]')
          if (card !== null) target = rectToTarget(card)
        }
        /* Reveal the list at once; the sheet shrinks over a visible board. */
        setView('list')
        playClose(target, () => setDetail(null))
      }, [playClose, rectToTarget])

      const openItem = useCallback((item, element) => {
        if (item === null) return
        if (suppressClickRef.current) return
        if (item.lock) openDetail(item, null, true, element)
        else openDetail(item, item.text, false, element)
      }, [openDetail])

      const unlockDetail = useCallback(async (password) => {
        const current = detailRef.current
        if (current === null || current.locked !== true) return { ok: false, error: fmt('error.empty') }
        if (password === '') return { ok: false, error: fmt('error.emptyPassword') }
        if (!cryptoAvailable()) return { ok: false, error: fmt('error.crypto') }
        try {
          const plain = await unlockText(current.item.lock, password)
          setDetail({ item: current.item, plain, locked: false })
          return { ok: true }
        } catch (failure) {
          return { ok: false, error: fmt('error.password') }
        }
      }, [])

      const beginDrag = useCallback((event, item) => {
        if (event.button !== 0) return
        if (suppressClickRef.current) return
        if (query.trim() !== '') return
        if (event.target instanceof Element && event.target.closest('button, a, input, textarea')) return
        const card = event.currentTarget
        const rect = card && typeof card.getBoundingClientRect === 'function'
          ? card.getBoundingClientRect()
          : { left: 0, top: 0, width: 0, height: 0 }
        dragRef.current = {
          id: item.id,
          item,
          startX: event.clientX,
          startY: event.clientY,
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          active: false,
        }
      }, [query])

      useEffect(() => {
        const pinnedOf = (id) => {
          const item = itemsRef.current.find(candidate => candidate.id === id)
          return item === undefined ? false : item.pinned
        }

        /* Containment, not nearest-centre: a nearest-centre hit flips between
           two neighbours as the pointer sits between them, which made the
           board flicker back and forth. */
        const targetIdAt = (x, y) => {
          const grid = gridRef.current
          if (grid === null || typeof grid.querySelectorAll !== 'function') return null
          const gridRect = grid.getBoundingClientRect()
          let hit = null
          grid.querySelectorAll('[data-cf-id]').forEach((node) => {
            const id = node.getAttribute('data-cf-id')
            if (id === null || (dragRef.current !== null && dragRef.current.id === id)) return
            const width = node.offsetWidth
            const height = node.offsetHeight
            if (width === 0 || height === 0) return
            const left = gridRect.left + node.offsetLeft
            const top = gridRect.top + node.offsetTop
            if (x >= left && x <= left + width && y >= top && y <= top + height) hit = id
          })
          return hit
        }

        const moveWithin = (order, sourceId, targetId) => {
          const from = order.indexOf(sourceId)
          const to = order.indexOf(targetId)
          if (from < 0 || to < 0 || from === to) return null
          if (pinnedOf(sourceId) !== pinnedOf(targetId)) return null
          const without = order.filter(id => id !== sourceId)
          const targetIndex = without.indexOf(targetId)
          const insertAt = from < to ? targetIndex + 1 : targetIndex
          without.splice(insertAt, 0, sourceId)
          return without
        }

        const setOrder = (next) => {
          dragOrderRef.current = next
          setDragOrder(next)
        }

        const dragState = (current, dx, dy) => ({
          id: current.id,
          item: current.item,
          dx,
          dy,
          left: current.left,
          top: current.top,
          width: current.width,
          height: current.height,
        })

        const onMove = (event) => {
          const current = dragRef.current
          if (current === null) return
          const dx = event.clientX - current.startX
          const dy = event.clientY - current.startY
          current.dx = dx
          current.dy = dy
          if (!current.active) {
            if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
            current.active = true
            setOrder(visibleRef.current.map(item => item.id))
            setDrag(dragState(current, dx, dy))
            return
          }
          setDrag(dragState(current, dx, dy))
          const targetId = targetIdAt(event.clientX, event.clientY)
          if (targetId === null) {
            current.overId = null
            return
          }
          /* Reorder once per entered target; the pointer then sits over the
             placeholder, which no longer hits anything. */
          if (current.overId === targetId) return
          const order = dragOrderRef.current === null
            ? visibleRef.current.map(item => item.id)
            : dragOrderRef.current
          const next = moveWithin(order, current.id, targetId)
          if (next === null) {
            current.overId = null
            return
          }
          current.overId = targetId
          setOrder(next)
        }

        const onUp = () => {
          const current = dragRef.current
          dragRef.current = null
          setDrag(null)
          if (current === null || !current.active) return
          /* The card remounts where the placeholder was; skip its entrance. */
          droppedRef.current = current.id
          suppressClickRef.current = true
          window.setTimeout(() => { suppressClickRef.current = false }, 0)
          const order = dragOrderRef.current
          dragOrderRef.current = null
          setDragOrder(null)
          if (order !== null) {
            const result = fav.reorder(order)
            if (!result.ok) setToast(result.error)
          }
        }

        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
        window.addEventListener('pointercancel', onUp)
        return () => {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          window.removeEventListener('pointercancel', onUp)
        }
      }, [])

      const runAction = useCallback((action, item) => {
        if (action === 'pin') {
          const result = fav.update(item.id, { pinned: !item.pinned })
          if (!result.ok) setToast(result.error)
          return
        }
        if (action === 'rename') {
          openDialog({ kind: 'rename', item, value: item.title })
          return
        }
        if (action === 'lock') {
          openDialog({ kind: 'lock', item, password: '', confirm: '' })
          return
        }
        if (action === 'unlock') {
          openDialog({ kind: 'unlock', item, purpose: 'unlock' })
          return
        }
        if (action === 'print') {
          if (item.lock) openDialog({ kind: 'unlock', item, purpose: 'print' })
          else {
            printDocument(item, item.text, () => setToast(fmt('error.print')))
          }
          return
        }
        if (action === 'markdown') {
          /* The save dialog is the only feedback; no toast on success. */
          downloadMarkdown(item, item.lock === null ? item.text : null, () => setToast(fmt('error.markdown')))
          return
        }
        if (action === 'delete') {
          openDialog({ kind: 'delete', item })
        }
      }, [openDialog, openItem])

      const submitUnlock = useCallback(async () => {
        if (dialog === null || dialog.kind !== 'unlock') return
        if (secret === '') {
          setError(fmt('error.emptyPassword'))
          return
        }
        if (!cryptoAvailable()) {
          setError(fmt('error.crypto'))
          return
        }
        try {
          const plain = await unlockText(dialog.item.lock, secret)
          if (dialog.purpose === 'print') {
            printDocument(dialog.item, plain, () => setToast(fmt('error.print')))
            resetDialog()
            return
          }
          const result = fav.update(dialog.item.id, {
            lock: null, text: plain, preview: makePreview(plain),
          })
          resetDialog()
          if (!result.ok) setToast(result.error)
          else setToast(fmt('toast.unlocked'))
        } catch (failure) {
          setError(fmt('error.password'))
        }
      }, [dialog, secret, resetDialog])

      const submitLock = useCallback(async (password, confirm) => {
        if (dialog === null || dialog.kind !== 'lock') return
        if (password.length < 4) {
          setError(fmt('error.short'))
          return
        }
        if (password !== confirm) {
          setError(fmt('error.mismatch'))
          return
        }
        const plain = dialog.item.text
        if (plain === '') {
          setError(fmt('error.empty'))
          return
        }
        try {
          const lock = await lockText(plain, password)
          const result = fav.update(dialog.item.id, { lock, text: '', preview: '' })
          resetDialog()
          if (!result.ok) setToast(result.error)
          else setToast(fmt('toast.locked'))
        } catch (failure) {
          setError(String(failure && failure.message ? failure.message : fmt('error.crypto')))
        }
      }, [dialog, resetDialog])

      const grid = () => {
        if (visible.length === 0) {
          const searching = query.trim() !== ''
          return h('div', { className: 'cf-empty' },
            h('div', { className: 'cf-empty-glyph' }, h(StarGlyph)),
            h('p', { className: 'cf-empty-title' }, searching ? fmt('panel.empty.search') : fmt('panel.empty.title')),
            h('p', { className: 'cf-empty-tip' }, searching ? fmt('panel.empty.searchTip') : fmt('panel.empty.tip')))
        }
        return h('div', {
          className: 'cf-grid',
          ref: gridRef,
          'data-dragging': drag === null ? 'false' : 'true',
        }, visible.map((item, index) => (drag !== null && drag.id === item.id
          ? h('div', {
            key: item.id,
            className: 'cf-card-placeholder',
            'data-cf-id': item.id,
            style: { height: `${drag.height}px` },
          })
          : h(Card, {
            key: item.id,
            item,
            index,
            instant: droppedRef.current === item.id,
            onOpen: openItem,
            onDragStart: beginDrag,
            onMenu: (target, x, y) => setMenu({ item: target, x, y }),
          }))))
      }

      const showDetail = view === 'detail' && detail !== null

      return h('div', { className: 'cf-board' },
        h('div', { className: 'cf-stage', 'data-view': view, ref: stageRef },
          h('section', {
            className: 'cf-pane cf-pane-list',
            'aria-hidden': showDetail ? 'true' : 'false',
          },
          h('div', { className: 'cf-head' },
            h('div', { className: 'cf-head-row' },
              h('h1', { className: 'cf-title' }, fmt('panel.title')),
              h('span', { className: 'cf-count' }, query.trim() === ''
                ? fmt('panel.subtitle', { n: items.length })
                : fmt('panel.subtitleFiltered', { n: filtered.length, total: items.length })),
              h('button', {
                type: 'button',
                className: 'cf-import',
                title: fmt('panel.import'),
                onClick: () => {
                  const input = importRef.current
                  if (input !== null) input.click()
                },
              }, h(ImportGlyph), h('span', null, fmt('panel.import')))),
            h('input', {
              className: 'cf-search',
              type: 'search',
              value: query,
              placeholder: fmt('panel.search'),
              'aria-label': fmt('panel.search'),
              onChange: (event) => setQuery(event.target.value),
            })),
          h('div', { className: 'cf-scroll' }, grid())),

          h('section', {
            className: 'cf-pane cf-pane-detail',
            ref: paneRef,
            'aria-hidden': showDetail ? 'false' : 'true',
          },
          detail === null ? null : h(DetailPane, {
            item: detail.item,
            plain: detail.plain,
            locked: detail.locked,
            onBack: closeDetail,
            onUnlock: unlockDetail,
            onCopy: () => {
              if (detail.plain === null) return
              copyText(detail.plain)
              setToast(fmt('dialog.copied'))
            },
            onPrint: () => {
              if (detail.plain === null) return
              printDocument(detail.item, detail.plain, () => setToast(fmt('error.print')))
            },
          }))),

        menu === null ? null : h(CardMenu, {
          item: menu.item,
          x: menu.x,
          y: menu.y,
          action: runAction,
          onClose: () => setMenu(null),
        }),

        dialog === null ? null : h(DialogHost, {
          dialog,
          error,
          secret,
          setSecret,
          setError,
          onClose: resetDialog,
          onSubmitUnlock: submitUnlock,
          onSubmitLock: submitLock,
          onRename: (value) => {
            if (value.trim() === '') {
              setError(fmt('error.titleEmpty'))
              return
            }
            const result = fav.update(dialog.item.id, { title: value.trim() })
            resetDialog()
            if (!result.ok) setToast(result.error)
          },
          onDelete: () => {
            const removed = fav.remove(dialog.item.id)
            resetDialog()
            if (!removed) setToast(fmt('error.empty'))
          },
        }),

        h('input', {
          ref: importRef,
          type: 'file',
          accept: '.md,.markdown,.txt,text/markdown',
          multiple: true,
          style: { display: 'none' },
          onChange: (event) => {
            const input = event.currentTarget
            const files = Array.from(input.files || [])
            input.value = ''
            importFiles(files)
          },
        }),

        drag === null ? null : h('div', {
          className: 'cf-ghost',
          style: {
            left: `${drag.left}px`,
            top: `${drag.top}px`,
            width: `${drag.width}px`,
            height: `${drag.height}px`,
            transform: `translate3d(${drag.dx}px, ${drag.dy}px, 0)`,
          },
        }, h(Card, {
          item: drag.item,
          index: 0,
          onOpen: () => {},
          onDragStart: () => {},
          onMenu: () => {},
        })),

        toast === null ? null : h('div', { className: 'cf-toast', role: 'status' }, toast))
    }

    function LockGate(props) {
      const [password, setPassword] = useState('')
      const [error, setError] = useState('')
      const [busy, setBusy] = useState(false)

      const submit = async () => {
        if (busy) return
        setBusy(true)
        setError('')
        const result = await props.onUnlock(password)
        setBusy(false)
        if (result.ok) setPassword('')
        else setError(result.error)
      }

      return h('div', { className: 'cf-gate' },
        h('div', { className: 'cf-gate-card' },
          h('span', { className: 'cf-gate-icon' }, h(LockGlyph, { size: 20 })),
          h('h3', { className: 'cf-gate-title' }, fmt('detail.lockTitle')),
          h('p', { className: 'cf-gate-tip' }, fmt('detail.lockTip')),
          h(Field, {
            label: fmt('dialog.password'),
            type: 'password',
            value: password,
            autoComplete: 'new-password',
            autoFocus: true,
            onChange: (next) => {
              setPassword(next)
              setError('')
            },
            onEnter: submit,
          }),
          h(ErrorLine, { text: error }),
          h('div', { className: 'cf-gate-actions' },
            h('button', {
              type: 'button',
              className: 'cf-btn is-primary',
              disabled: busy,
              onClick: submit,
            }, fmt('action.unlock')))))
    }

    function DetailPane(props) {
      const item = props.item
      const backRef = useRef(null)
      const locked = props.locked === true
      /* A card that opened locked reveals its body after unlocking: that body
         is a fresh element, so a fade here never overlaps the zoom. */
      const openedLocked = useRef(locked)
      const reveal = !locked && openedLocked.current === true

      useEffect(() => {
        const node = backRef.current
        if (node && typeof node.focus === 'function') node.focus()
      }, [])

      useEffect(() => {
        const onKey = (event) => {
          if (event.key === 'Escape') props.onBack()
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [props.onBack])

      return h('div', { className: 'cf-detail-sheet' },
        h('header', { className: 'cf-detail-head' },
          h('button', {
            type: 'button',
            className: 'cf-back',
            ref: backRef,
            onClick: props.onBack,
            title: fmt('detail.back'),
            'aria-label': fmt('detail.back'),
          }, h(BackGlyph)),
          h('h2', { className: 'cf-detail-title', title: item.title }, item.title),
          locked ? null : h('div', { className: 'cf-detail-tools' },
            h('button', {
              type: 'button',
              className: 'cf-icon-btn',
              onClick: props.onCopy,
              title: fmt('detail.copy'),
              'aria-label': fmt('detail.copy'),
            }, h(CopyGlyph)),
            h('button', {
              type: 'button',
              className: 'cf-icon-btn',
              onClick: props.onPrint,
              title: fmt('detail.print'),
              'aria-label': fmt('detail.print'),
            }, h(PrintGlyph)))),
        locked
          ? h('div', { className: 'cf-detail-body cf-detail-gate' }, h(LockGate, { onUnlock: props.onUnlock }))
          : h('div', { className: 'cf-detail-body' + (reveal ? ' is-reveal' : '') },
            h('p', { className: 'cf-meta' }, sourceLine(item)),
            h(MarkdownView, { text: props.plain === null ? '' : props.plain })))
    }

    function DialogHost(props) {
      const dialog = props.dialog
      if (dialog.kind === 'rename') {
        return h(RenameDialog, {
          item: dialog.item,
          initial: dialog.value,
          error: props.error,
          setError: props.setError,
          onCancel: props.onClose,
          onSave: props.onRename,
        })
      }

      if (dialog.kind === 'lock') {
        return h(LockDialog, {
          error: props.error,
          setError: props.setError,
          onCancel: props.onClose,
          onSubmit: props.onSubmitLock,
        })
      }

      if (dialog.kind === 'unlock') {
        return h(Modal, {
          title: fmt('dialog.unlock'),
          onClose: props.onClose,
          footer: h(React.Fragment, null,
            h('button', { type: 'button', className: 'cf-btn', onClick: props.onClose }, fmt('action.cancel')),
            h('button', {
              type: 'button', className: 'cf-btn is-primary',
              onClick: () => props.onSubmitUnlock(),
            }, fmt('action.unlock'))),
        },
        h('p', { className: 'cf-hint' }, fmt('dialog.unlockTip')),
        h(Field, {
          label: fmt('dialog.password'),
          type: 'password',
          value: props.secret,
          autoComplete: 'new-password',
          autoFocus: true,
          onChange: props.setSecret,
          onEnter: () => props.onSubmitUnlock(),
        }),
        h(ErrorLine, { text: props.error }))
      }

      return h(Modal, {
        title: fmt('dialog.delete'),
        onClose: props.onClose,
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'cf-btn', onClick: props.onClose }, fmt('action.cancel')),
          h('button', { type: 'button', className: 'cf-btn is-danger', onClick: props.onDelete }, fmt('action.delete'))),
      },
      h('p', { className: 'cf-hint' }, fmt('dialog.deleteTip')),
      h('p', { className: 'cf-delete-title' }, dialog.item.title))
    }

    function RenameDialog(props) {
      const [value, setValue] = useState(props.initial)
      return h(Modal, {
        title: fmt('dialog.rename'),
        onClose: props.onCancel,
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'cf-btn', onClick: props.onCancel }, fmt('action.cancel')),
          h('button', {
            type: 'button', className: 'cf-btn is-primary',
            onClick: () => props.onSave(value),
          }, fmt('action.save'))),
      },
      h(Field, {
        label: fmt('dialog.renameLabel'),
        value,
        autoFocus: true,
        placeholder: fmt('dialog.renamePlaceholder'),
        onChange: (next) => {
          setValue(next)
          props.setError('')
        },
        onEnter: () => props.onSave(value),
      }),
      h(ErrorLine, { text: props.error }))
    }

    function LockDialog(props) {
      const [password, setPassword] = useState('')
      const [confirm, setConfirm] = useState('')
      const submit = () => props.onSubmit(password, confirm)
      return h(Modal, {
        title: fmt('dialog.lock'),
        onClose: props.onCancel,
        footer: h(React.Fragment, null,
          h('button', { type: 'button', className: 'cf-btn', onClick: props.onCancel }, fmt('action.cancel')),
          h('button', { type: 'button', className: 'cf-btn is-primary', onClick: submit }, fmt('action.confirm'))),
      },
      h('p', { className: 'cf-hint' }, fmt('dialog.lockTip')),
      h(Field, {
        label: fmt('dialog.password'),
        type: 'password',
        value: password,
        autoComplete: 'new-password',
        autoFocus: true,
        onChange: (next) => {
          setPassword(next)
          props.setError('')
        },
      }),
      h(Field, {
        label: fmt('dialog.passwordConfirm'),
        type: 'password',
        value: confirm,
        autoComplete: 'new-password',
        onChange: (next) => {
          setConfirm(next)
          props.setError('')
        },
        onEnter: submit,
      }),
      h(ErrorLine, { text: props.error }))
    }

    /* --------------------------------------------------------------- turn star */

    /**
     * The Turn footer hands over a resolved TurnLocation, while other callers
     * may hand over the Turn number itself; accept both shapes.
     */
    function turnNumberOf(value) {
      if (typeof value === 'number' && Number.isFinite(value)) return value
      if (!isRecord(value)) return null
      if (typeof value.turn === 'number' && Number.isFinite(value.turn)) return value.turn
      return null
    }

    function turnKeys(snapshot, turnNumber) {
      if (!isRecord(snapshot) || !snapshot.locations || !snapshot.nodes) return []
      let keys = []
      try {
        keys = snapshot.locations.getTurn(turnNumber) || []
      } catch (error) {
        keys = []
      }
      if (keys.length > 0) return keys
      if (!Array.isArray(snapshot.order)) return []
      return snapshot.order.filter((key) => {
        const node = snapshot.nodes.get(key)
        if (!isRecord(node) || !isRecord(node.location)) return false
        const location = node.location
        if (typeof location.turn === 'number') return location.turn === turnNumber
        if (isRecord(location.turn) && typeof location.turn.turn === 'number') {
          return location.turn.turn === turnNumber
        }
        return false
      })
    }

    function collectTurn(snapshot, turnNumber) {
      const keys = turnKeys(snapshot, turnNumber)
      const userParts = []
      const assistantParts = []
      for (const key of keys) {
        const node = snapshot.nodes.get(key)
        if (!isRecord(node) || !isRecord(node.data)) continue
        if (node.kind === 'user') {
          const text = contentText(node.data.content).trim()
          if (text !== '') userParts.push(text)
          continue
        }
        if (node.kind === 'assistant-step') {
          const blocks = Array.isArray(node.data.blocks) ? node.data.blocks : []
          const text = blocks
            .filter(block => isRecord(block) && block.kind === 'text' && typeof block.text === 'string')
            .map(block => block.text.trim())
            .filter(part => part !== '')
            .join('\n\n')
          if (text !== '') assistantParts.push(text)
        }
      }
      const sections = []
      if (userParts.length > 0) sections.push(`**${tr('card.roleUser')}**\n\n${userParts.join('\n\n')}`)
      if (assistantParts.length > 0) sections.push(`**${tr('card.roleAssistant')}**\n\n${assistantParts.join('\n\n')}`)
      return {
        text: sections.join('\n\n').slice(0, MAX_TEXT),
        hasAssistant: assistantParts.length > 0,
      }
    }

    /**
     * Resolve the Turn that owns one finalized assistant message, so the star
     * can live in the message action row (copy / duration) instead of taking a
     * row of its own.
     */
    function findTurnByMessage(snapshot, messageId) {
      if (messageId === undefined || messageId === null) return null
      if (!isRecord(snapshot) || !snapshot.nodes || !Array.isArray(snapshot.order)) return null
      for (const key of snapshot.order) {
        const node = snapshot.nodes.get(key)
        if (!isRecord(node) || !isRecord(node.data)) continue
        const data = node.data
        if (!isRecord(data.finalNode) || data.finalNode.messageId !== messageId) continue
        if (typeof data.turn === 'number') return data.turn
        const location = node.location
        if (isRecord(location)) {
          if (typeof location.turn === 'number') return location.turn
          const nested = turnNumberOf(location.turn)
          if (nested !== null) return nested
        }
      }
      return null
    }

    function AssistantFavorite(props) {
      if (typeof props.useChat !== 'function' || typeof props.useSessions !== 'function') return null
      return h(AssistantFavoriteInner, props)
    }

    function AssistantFavoriteInner(props) {
      const useChat = props.useChat
      const useSessions = props.useSessions
      const sessionId = typeof props.sessionId === 'string' ? props.sessionId : ''
      const messageId = props.messageId === undefined ? null : props.messageId
      /* The conversation title is the saved fragment's source label. */
      const sessionTitle = useSessions((state) => {
        if (!isRecord(state) || !isRecord(state.byId)) return ''
        const row = state.byId[sessionId]
        return isRecord(row) && typeof row.displayTitle === 'string' ? row.displayTitle : ''
      })
      const nodes = useChat(state => state.nodes)
      const order = useChat(state => state.order)
      const locations = useChat(state => state.locations)
      const turn = useMemo(
        () => findTurnByMessage({ nodes, order }, messageId),
        [nodes, order, messageId],
      )
      const [savedId, setSavedId] = useState(() => {
        if (turn === null) return null
        const found = fav.hasTurn(sessionId, turn)
        return found === null ? null : found.id
      })
      const [flash, setFlash] = useState('')
      const timer = useRef(null)

      useEffect(() => {
        if (turn === null) {
          setSavedId(null)
          return undefined
        }
        const sync = () => {
          const found = fav.hasTurn(sessionId, turn)
          setSavedId(found === null ? null : found.id)
        }
        sync()
        return fav.subscribe(sync)
      }, [sessionId, turn])

      useEffect(() => () => {
        if (timer.current !== null) window.clearTimeout(timer.current)
      }, [])

      if (turn === null) return null

      const announce = (message) => {
        setFlash(message)
        if (timer.current !== null) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setFlash(''), 2000)
      }

      const onClick = () => {
        if (savedId !== null) {
          fav.remove(savedId)
          announce(fmt('turn.removed'))
          return
        }
        const collected = collectTurn({ nodes, locations, order }, turn)
        if (collected.text === '') {
          announce(fmt('turn.empty'))
          return
        }
        const result = fav.add({
          kind: 'turn',
          sessionId,
          sessionTitle,
          turn,
          title: makeTitle(collected.text),
          text: collected.text,
          preview: makePreview(collected.text),
        })
        if (!result.ok) {
          announce(result.error)
          return
        }
        announce(fmt('turn.saving'))
      }

      const label = savedId === null ? fmt('turn.save') : fmt('turn.unsave')
      return h('span', { className: 'cf-act-wrap' },
        h('button', {
          type: 'button',
          className: 'cf-act' + (savedId === null ? '' : ' is-on'),
          title: label,
          'aria-label': label,
          'aria-pressed': savedId === null ? 'false' : 'true',
          onClick,
        }, h(StarGlyph, { filled: savedId !== null })),
        flash === '' ? null : h('span', { className: 'cf-act-flash' }, flash))
    }

    /* ------------------------------------------------------ selection collector */

    function SelectionCollector() {
      const [menu, setMenu] = useState(null)
      const [flash, setFlash] = useState('')
      const ref = useRef(null)

      useEffect(() => {
        if (flash === '') return undefined
        const timer = window.setTimeout(() => setFlash(''), 2000)
        return () => window.clearTimeout(timer)
      }, [flash])

      useEffect(() => {
        const close = () => setMenu(null)
        const onContextMenu = (event) => {
          const target = event.target instanceof Element ? event.target : null
          if (target === null) return
          if (target.closest('input, textarea, [contenteditable="true"], .cf-ctx')) return
          const selection = document.getSelection()
          if (selection === null || selection.rangeCount === 0) return
          const text = String(selection.toString()).trim()
          if (text === '') return
          const anchorNode = selection.anchorNode
          const anchorElement = anchorNode === null
            ? null
            : (anchorNode.nodeType === 1 ? anchorNode : anchorNode.parentElement)
          if (anchorElement === null || !anchorElement.closest('[data-conversation-scroll]')) return
          event.preventDefault()
          event.stopPropagation()
          /* Keep the DOM's structure as Markdown; fall back to the plain text. */
          const markdown = selectionMarkdown(selection)
          const body = markdown === '' ? text : markdown
          setMenu({ x: event.clientX, y: event.clientY, text: body.slice(0, MAX_TEXT) })
        }
        const onPointerDown = (event) => {
          if (ref.current && ref.current.contains(event.target)) return
          setMenu(null)
        }
        const onKey = (event) => {
          if (event.key === 'Escape') setMenu(null)
        }
        document.addEventListener('contextmenu', onContextMenu, true)
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKey, true)
        window.addEventListener('blur', close)
        window.addEventListener('resize', close)
        return () => {
          document.removeEventListener('contextmenu', onContextMenu, true)
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKey, true)
          window.removeEventListener('blur', close)
          window.removeEventListener('resize', close)
        }
      }, [])

      const width = 216
      const height = 104
      const left = Math.max(8, Math.min(menu === null ? 0 : menu.x, window.innerWidth - width - 8))
      const top = Math.max(8, Math.min(menu === null ? 0 : menu.y, window.innerHeight - height - 8))
      const save = () => {
        if (menu === null) return
        const result = fav.add({
          kind: 'selection',
          sessionId: '',
          title: makeTitle(menu.text),
          text: menu.text,
          preview: makePreview(menu.text),
        })
        setMenu(null)
        const selection = document.getSelection()
        if (selection !== null) selection.removeAllRanges()
        setFlash(result.ok ? fmt('selection.saved') : result.error)
      }

      const nodes = []
      if (menu !== null) {
        nodes.push(h('div', {
          className: 'cf-ctx',
          ref,
          role: 'menu',
          style: { position: 'fixed', left: `${left}px`, top: `${top}px`, width: `${width}px` },
        },
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'cf-menu-item',
          onClick: save,
        }, h('span', { className: 'cf-menu-icon' }, h(StarGlyph)), h('span', { className: 'cf-menu-label' }, `${fmt('selection.save')} (${menu.text.length})`)),
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'cf-menu-item',
          onClick: () => {
            copyText(menu.text)
            setMenu(null)
            setFlash(fmt('dialog.copied'))
          },
        }, h('span', { className: 'cf-menu-icon' }, h(CopyGlyph)), h('span', { className: 'cf-menu-label' }, fmt('selection.copy')))))
      }
      if (flash !== '') {
        nodes.push(h('div', { className: 'cf-toast', role: 'status' }, flash))
      }
      if (nodes.length === 0) return null
      return h(React.Fragment, null, nodes)
    }

    /* ----------------------------------------------------------- session locks */

    const SESSION_LOCK_KEY = 'dsh.chat.session-locks.v1'
    /* The password is never stored: the lock holds a verifier string that only
       the right password decrypts. */
    const SESSION_LOCK_VERIFIER = 'dsh-chat-favorites/session-lock'

    function readSessionLocks() {
      const empty = {}
      let raw = null
      try {
        raw = window.localStorage.getItem(SESSION_LOCK_KEY)
      } catch (error) {
        return empty
      }
      if (raw === null) return empty
      let parsed = null
      try {
        parsed = JSON.parse(raw)
      } catch (error) {
        return empty
      }
      if (!isRecord(parsed)) return empty
      const locks = {}
      Object.keys(parsed).forEach((sessionId) => {
        const lock = parsed[sessionId]
        if (isRecord(lock)
          && typeof lock.salt === 'string'
          && typeof lock.iv === 'string'
          && typeof lock.ct === 'string') {
          locks[sessionId] = { v: 1, salt: lock.salt, iv: lock.iv, ct: lock.ct }
        }
      })
      return locks
    }

    let sessionLocks = readSessionLocks()
    /* Unlocked for this page load only: a reload asks again. */
    const unlockedSessions = new Set()
    const sessionLockListeners = new Set()

    function notifySessionLocks() {
      sessionLockListeners.forEach((listener) => {
        try {
          listener()
        } catch (error) {
          /* one broken subscriber must not freeze the others */
        }
      })
    }

    function subscribeSessionLocks(listener) {
      sessionLockListeners.add(listener)
      return () => {
        sessionLockListeners.delete(listener)
      }
    }

    function writeSessionLocks(next) {
      try {
        window.localStorage.setItem(SESSION_LOCK_KEY, JSON.stringify(next))
        return true
      } catch (error) {
        return false
      }
    }

    async function addSessionLock(sessionId, password) {
      let lock = null
      try {
        lock = await lockText(SESSION_LOCK_VERIFIER, password)
      } catch (error) {
        return { ok: false, error: fmt('error.crypto') }
      }
      const next = Object.assign({}, sessionLocks)
      next[sessionId] = lock
      if (!writeSessionLocks(next)) return { ok: false, error: fmt('error.storage') }
      sessionLocks = next
      /* Locking does not unlock: the next open of this row asks for the password. */
      unlockedSessions.delete(sessionId)
      notifySessionLocks()
      return { ok: true }
    }

    async function checkSessionPassword(sessionId, password) {
      const lock = sessionLocks[sessionId]
      if (lock === undefined) return { ok: false, error: fmt('error.empty') }
      if (!cryptoAvailable()) return { ok: false, error: fmt('error.crypto') }
      try {
        const plain = await unlockText(lock, password)
        if (plain !== SESSION_LOCK_VERIFIER) return { ok: false, error: fmt('error.password') }
        /* A correct password is the unlock: the row shows its open lock now. */
        unlockedSessions.add(sessionId)
        notifySessionLocks()
        return { ok: true }
      } catch (error) {
        return { ok: false, error: fmt('error.password') }
      }
    }

    function dropSessionLock(sessionId) {
      const next = Object.assign({}, sessionLocks)
      delete next[sessionId]
      if (!writeSessionLocks(next)) return false
      sessionLocks = next
      unlockedSessions.delete(sessionId)
      notifySessionLocks()
      return true
    }

    /** The Session row the sidebar marks as selected, if any. */
    function selectedSessionId() {
      const row = document.querySelector('[data-row-key^="session:"][aria-selected="true"]')
      if (row === null) return null
      const key = row.getAttribute('data-row-key') || ''
      const sessionId = key.slice('session:'.length)
      return sessionId === '' ? null : sessionId
    }

    /* No navigation API is exposed to a panel, so the New Session control is
       clicked directly. Selectors go from structural to localized. */
    /* Set in apply(): the layout's own "start a Session" action. */
    let navigationApi = null

    const NEW_SESSION_SELECTORS = [
      'button[class*="newSession"]',
      '[data-windows-titlebar] button[class*="brand"]',
      'button[class*="brand"][aria-keyshortcuts]',
      'button[aria-label*="新建"]',
      'button[aria-label*="New session"]',
      'button[aria-label*="New chat"]',
    ]

    function openNewSessionView() {
      /* The Workspace UI's own action is exact; the DOM click is only a fallback
         for builds that do not expose it. */
      if (navigationApi !== null && typeof navigationApi.startSession === 'function') {
        try {
          navigationApi.startSession()
          return true
        } catch (error) {
          /* fall through to the controls below */
        }
      }
      for (const selector of NEW_SESSION_SELECTORS) {
        const button = document.querySelector(selector)
        if (button !== null && typeof button.click === 'function') {
          button.click()
          return true
        }
      }
      return false
    }

    /** Put every unlocked Session back behind its password; if the user is
        sitting in one of them, leave it for a fresh Session instead. */
    function relockSessions() {
      if (unlockedSessions.size === 0) return false
      const openId = selectedSessionId()
      const escapeLockedView = openId !== null
        && sessionLocks[openId] !== undefined
        && unlockedSessions.has(openId)
      unlockedSessions.clear()
      notifySessionLocks()
      if (escapeLockedView) openNewSessionView()
      return true
    }

    /* One gate at a time, shared by the row menu and the click guard. */
    const sessionGate = {
      value: null,
      listeners: new Set(),
      open(next) {
        sessionGate.value = next
        sessionGate.listeners.forEach((listener) => listener())
      },
      close() {
        sessionGate.value = null
        sessionGate.listeners.forEach((listener) => listener())
      },
      subscribe(listener) {
        sessionGate.listeners.add(listener)
        return () => {
          sessionGate.listeners.delete(listener)
        }
      },
    }

    /** Session rows carry `data-row-key="session:<id>"`; the guard reads it. */
    function shouldGateSession(sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return false
      if (sessionLocks[sessionId] === undefined) return false
      return !unlockedSessions.has(sessionId)
    }

    function lockedSessionFor(target) {
      if (!(target instanceof Element)) return null
      if (target.closest('.cf-scrim, .cf-menu, .cf-ctx')) return null
      const row = target.closest('[data-row-key^="session:"]')
      if (row === null) return null
      const key = row.getAttribute('data-row-key') || ''
      const sessionId = key.slice('session:'.length)
      if (sessionId === '') return null
      if (!shouldGateSession(sessionId)) return null
      return row
    }

    function SessionLockMenu(props) {
      const [, bump] = useState(0)
      useEffect(() => subscribeSessionLocks(() => bump((value) => value + 1)), [])
      const useMenuOpenState = props.useMenuOpenState
      const menuState = typeof useMenuOpenState === 'function' ? useMenuOpenState() : null
      const setMenuOpen = menuState === null || typeof menuState[1] !== 'function' ? () => {} : menuState[1]
      const sessionId = props.sessionId
      const locked = sessionLocks[sessionId] !== undefined
      return h('button', {
        type: 'button',
        role: 'menuitem',
        className: 'cf-session-menu-item',
        onClick: (event) => {
          event.preventDefault()
          event.stopPropagation()
          setMenuOpen(false)
          sessionGate.open({ sessionId, mode: locked ? 'unlock-remove' : 'lock', replay: null })
        },
      },
      /* The glyph shows what the row does: a closed lock means "add a password",
         an open one means "drop the password". */
      h('span', { className: 'cf-session-menu-icon' }, h(locked ? LockOpenGlyph : LockClosedGlyph)),
      h('span', null, locked ? fmt('session.unlock') : fmt('session.lock')))
    }

    /** The 16px cell before a Session title: a closed lock, or an open one while
        this page already unlocked the row. */
    function SessionLockBadge(props) {
      const [, bump] = useState(0)
      useEffect(() => subscribeSessionLocks(() => bump((value) => value + 1)), [])
      const sessionId = props.sessionId
      if (sessionLocks[sessionId] === undefined) return null
      const unlocked = unlockedSessions.has(sessionId)
      const label = unlocked ? fmt('session.badgeUnlocked') : fmt('session.badgeLocked')
      return h('span', {
        className: 'cf-lock-badge',
        'data-unlocked': unlocked ? 'true' : 'false',
        role: 'img',
        'aria-label': label,
        title: label,
      }, h(unlocked ? LockOpenGlyph : LockClosedGlyph))
    }

    /** The Session the page is showing, reported by the conversation header. */
    let currentSessionId = null
    let leavingSessionId = null
    let coverNode = null

    function showCover() {
      if (coverNode !== null) return
      if (typeof document === 'undefined' || document.body === undefined || document.body === null) return
      const cover = document.createElement('div')
      cover.className = 'cf-cover'
      document.body.append(cover)
      coverNode = cover
    }

    function hideCover() {
      if (coverNode === null) return
      if (typeof coverNode.remove === 'function') coverNode.remove()
      coverNode = null
    }

    /* A locked Session must never be readable. Cover the frame, then leave for a
       fresh Session; the cover lifts only after another Session is on screen. */
    function leaveLockedSession(sessionId) {
      if (sessionGate.value !== null) return false
      if (!shouldGateSession(sessionId)) return false
      if (leavingSessionId === sessionId) return false
      leavingSessionId = sessionId
      showCover()
      if (openNewSessionView()) {
        window.setTimeout(() => {
          /* Nothing moved: uncover and ask for the password instead. */
          if (leavingSessionId === sessionId) {
            hideCover()
            leavingSessionId = null
            sessionGate.open({ sessionId, mode: 'startup', replay: null })
          }
        }, 3000)
        return true
      }
      hideCover()
      leavingSessionId = null
      sessionGate.open({ sessionId, mode: 'startup', replay: null })
      return true
    }

    /** Mounted once per open Session: leaves at once when it is locked. */
    function SessionLockProbe(props) {
      useEffect(() => {
        const sessionId = typeof props.sessionId === 'string' ? props.sessionId : ''
        if (sessionId === '') return
        currentSessionId = sessionId
        if (!shouldGateSession(sessionId)) {
          if (leavingSessionId !== null && leavingSessionId !== sessionId) {
            leavingSessionId = null
            hideCover()
          }
          return
        }
        leaveLockedSession(sessionId)
      }, [props.sessionId])
      return null
    }

    function SessionLockGate() {
      const [, bump] = useState(0)
      const [password, setPassword] = useState('')
      const [confirm, setConfirm] = useState('')
      const [error, setError] = useState('')
      const [busy, setBusy] = useState(false)

      useEffect(() => sessionGate.subscribe(() => {
        setPassword('')
        setConfirm('')
        setError('')
        setBusy(false)
        bump((value) => value + 1)
      }), [])

      /* Stop a locked Session from opening by row click or Enter. */
      useEffect(() => {
        const guard = (event) => {
          if (sessionGate.value !== null) return
          const row = lockedSessionFor(event.target)
          if (row === null) return
          event.preventDefault()
          event.stopPropagation()
          if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
          const key = row.getAttribute('data-row-key') || ''
          sessionGate.open({ sessionId: key.slice('session:'.length), mode: 'unlock', replay: row })
        }
        const onClick = (event) => guard(event)
        const onKeyDown = (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          guard(event)
        }
        document.addEventListener('click', onClick, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('click', onClick, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [])

      /* DSH restores the last open Session at startup without any click, so the
         row guard never runs. The conversation header reports the Session it is
         showing; the sidebar row is only a fallback, because a collapsed
         sidebar renders no rows at all. */
      useEffect(() => {
        const check = () => {
          const sessionId = currentSessionId !== null ? currentSessionId : selectedSessionId()
          if (sessionId === null) return
          leaveLockedSession(sessionId)
        }
        const timer = window.setTimeout(check, 400)
        const observer = typeof MutationObserver === 'function'
          ? new MutationObserver(() => check())
          : null
        if (observer !== null) {
          observer.observe(document.body, {
            subtree: true,
            attributes: true,
            attributeFilter: ['aria-selected'],
          })
        }
        const onVisible = () => {
          if (document.visibilityState === 'visible') check()
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
          window.clearTimeout(timer)
          if (observer !== null) observer.disconnect()
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [])

      /* Lock again once the window stops being in front of the user: minimized,
         hidden, or going away. */
      useEffect(() => {
        const onVisibility = () => {
          if (document.visibilityState === 'hidden') relockSessions()
        }
        const onLeaving = () => relockSessions()
        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('pagehide', onLeaving)
        window.addEventListener('beforeunload', onLeaving)
        return () => {
          document.removeEventListener('visibilitychange', onVisibility)
          window.removeEventListener('pagehide', onLeaving)
          window.removeEventListener('beforeunload', onLeaving)
        }
      }, [])

      const gate = sessionGate.value
      if (gate === null) return null

      const mode = gate.mode
      const startup = mode === 'startup'
      const title = mode === 'lock'
        ? fmt('dialog.sessionLock')
        : (mode === 'unlock-remove'
          ? fmt('dialog.sessionUnlockRemove')
          : (startup ? fmt('dialog.sessionStartup') : fmt('dialog.sessionUnlock')))
      const tip = mode === 'lock'
        ? fmt('dialog.sessionLockTip')
        : (mode === 'unlock-remove'
          ? fmt('dialog.sessionUnlockRemoveTip')
          : (startup ? fmt('dialog.sessionStartupTip') : fmt('dialog.sessionUnlockTip')))

      /* A startup gate cannot simply close: the page already shows the Session
         underneath. Leaving means opening a fresh Session instead, and the old
         Session stays "current" for a moment — suppress it so the gate does not
         pop straight back. */
      const leaveGate = () => {
        const sessionId = gate.sessionId
        sessionGate.close()
        if (!startup) return
        suppressedSessionId = sessionId
        window.setTimeout(() => {
          if (suppressedSessionId === sessionId) suppressedSessionId = null
        }, 4000)
        const switched = openNewSessionView()
        if (!switched) {
          /* Nowhere to go: keep the transcript hidden and ask again. */
          suppressedSessionId = null
          sessionGate.open({ sessionId, mode: 'startup', replay: null })
        }
      }

      const submit = async () => {
        if (busy) return
        if (password === '') {
          setError(fmt('error.emptyPassword'))
          return
        }
        if (mode === 'lock') {
          if (password.length < 4) {
            setError(fmt('error.short'))
            return
          }
          if (password !== confirm) {
            setError(fmt('error.mismatch'))
            return
          }
          setBusy(true)
          const result = await addSessionLock(gate.sessionId, password)
          setBusy(false)
          if (!result.ok) {
            setError(result.error)
            return
          }
          sessionGate.close()
          return
        }
        setBusy(true)
        const result = await checkSessionPassword(gate.sessionId, password)
        setBusy(false)
        if (!result.ok) {
          setError(result.error)
          return
        }
        if (mode === 'unlock' || mode === 'startup') {
          const replay = gate.replay
          sessionGate.close()
          if (replay !== null && replay !== undefined && typeof replay.click === 'function') replay.click()
          return
        }
        dropSessionLock(gate.sessionId)
        sessionGate.close()
      }

      return h(Modal, {
        title,
        onClose: leaveGate,
        veil: startup ? 'opaque' : 'dim',
        footer: startup
          ? h(React.Fragment, null,
            h('button', {
              type: 'button',
              className: 'cf-btn',
              onClick: leaveGate,
            }, fmt('action.newSession')),
            h('button', {
              type: 'button',
              className: 'cf-btn is-primary',
              disabled: busy,
              onClick: submit,
            }, fmt('action.unlock')))
          : h(React.Fragment, null,
            h('button', {
              type: 'button',
              className: 'cf-btn',
              onClick: leaveGate,
            }, fmt('action.cancel')),
            h('button', {
              type: 'button',
              className: 'cf-btn is-primary',
              disabled: busy,
              onClick: submit,
            }, fmt(mode === 'lock' ? 'action.save' : (mode === 'unlock-remove' ? 'action.confirm' : 'action.unlock')))),
      },
      h('p', { className: 'cf-hint' }, tip),
      h(Field, {
        label: fmt('dialog.password'),
        type: 'password',
        value: password,
        autoComplete: 'new-password',
        autoFocus: true,
        onChange: (next) => {
          setPassword(next)
          setError('')
        },
        onEnter: mode === 'lock' ? undefined : submit,
      }),
      mode === 'lock'
        ? h(Field, {
          label: fmt('dialog.passwordConfirm'),
          type: 'password',
          value: confirm,
          autoComplete: 'new-password',
          onChange: (next) => {
            setConfirm(next)
            setError('')
          },
          onEnter: submit,
        })
        : null,
      h(ErrorLine, { text: error }))
    }

    /* -------------------------------------------------------- archive manager */

    const ARCHIVE_PURGE_PATH = '/plugins/dsh-chat-favorites/purge'
    /* Set in apply(): the Workspace controller unarchives a row. */
    let workspaceApi = null

    function clockText(stamp) {
      const date = new Date(stamp)
      const pad = (value) => String(value).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    /* The Host half owns the real teardown; the page only asks it to run. */
    async function purgeArchivedSession(sessionId) {
      if (typeof fetch !== 'function') return { ok: false, msg: 'fetch' }
      let response = null
      try {
        response = await fetch(ARCHIVE_PURGE_PATH, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        })
      } catch (error) {
        return { ok: false, msg: 'network' }
      }
      let data = {}
      try {
        data = await response.json()
      } catch (error) {
        data = {}
      }
      if (!response.ok || data.ok !== true) {
        const msg = typeof data.msg === 'string' && data.msg !== '' ? data.msg : `HTTP ${response.status}`
        return { ok: false, msg }
      }
      return { ok: true }
    }

    function ArchiveGlyph() {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('rect', { x: 3.6, y: 4.2, width: 16.8, height: 4.4, rx: 1.6 }),
      h('path', { d: 'M5.2 8.6v9.4a1.8 1.8 0 0 0 1.8 1.8h10a1.8 1.8 0 0 0 1.8-1.8V8.6' }),
      h('path', { d: 'M9.8 12.4h4.4' }))
    }

    function ArchiveIcon(props) {
      const size = props && typeof props.size === 'number' && props.size > 0 ? props.size : 16
      const active = !!(props && props.active)
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: active ? 1.9 : 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('rect', { x: 3.6, y: 4.2, width: 16.8, height: 4.4, rx: 1.6 }),
      h('path', { d: 'M5.2 8.6v9.4a1.8 1.8 0 0 0 1.8 1.8h10a1.8 1.8 0 0 0 1.8-1.8V8.6' }),
      h('path', { d: 'M9.8 12.4h4.4' }))
    }

    /** Reads the Host archive set and offers unarchive / permanent delete. */
    function ArchivePanel(props) {
      const archivedIds = props.useWorkspaces((state) => state.archivedSessionIds)
      const byId = props.useSessions((state) => state.byId)
      const [menu, setMenu] = useState(null)
      const [purge, setPurge] = useState(null)
      const [confirmText, setConfirmText] = useState('')
      const [detail, setDetail] = useState(null)
      const [notice, setNotice] = useState('')

      useEffect(() => {
        if (menu === null && detail === null && purge === null) return undefined
        const onKey = (event) => {
          if (event.key !== 'Escape') return
          setMenu(null)
          setDetail(null)
          setPurge(null)
        }
        const onPointer = (event) => {
          if (menu === null) return
          const target = event.target
          if (target instanceof Element && target.closest('.cf-menu') !== null) return
          setMenu(null)
        }
        document.addEventListener('keydown', onKey, true)
        document.addEventListener('mousedown', onPointer, true)
        return () => {
          document.removeEventListener('keydown', onKey, true)
          document.removeEventListener('mousedown', onPointer, true)
        }
      }, [menu, detail, purge])

      useEffect(() => {
        if (notice === '') return undefined
        const timer = window.setTimeout(() => setNotice(''), 2800)
        return () => window.clearTimeout(timer)
      }, [notice])

      const ids = Array.isArray(archivedIds) ? archivedIds : []
      const rows = ids.map((id) => {
        const sessionId = String(id)
        const summary = byId === undefined || byId === null ? undefined : byId[sessionId]
        const title = summary !== undefined && summary !== null && typeof summary.displayTitle === 'string'
          ? summary.displayTitle
          : ''
        return { sessionId, title }
      })
      const expectText = purge === null
        ? ''
        : fmt('archive.purge.expect', { title: purge.title === '' ? fmt('archive.untitled') : purge.title })

      const restore = async (item) => {
        setMenu(null)
        setDetail(null)
        if (workspaceApi === null || typeof workspaceApi.unarchiveSession !== 'function') {
          setNotice(fmt('error.archiveUnavailable'))
          return
        }
        try {
          await workspaceApi.unarchiveSession(item.sessionId)
          setNotice(fmt('archive.restored'))
        } catch (error) {
          setNotice(fmt('error.archiveRestore'))
        }
      }

      const startPurge = (item) => {
        setMenu(null)
        setDetail(null)
        setConfirmText('')
        setPurge(item)
      }

      const confirmPurge = async () => {
        if (purge === null) return
        if (confirmText.trim() !== expectText) {
          setNotice(fmt('archive.purge.mismatch'))
          return
        }
        const target = purge
        setPurge(null)
        setConfirmText('')
        const result = await purgeArchivedSession(target.sessionId)
        setNotice(result.ok ? fmt('archive.purged') : fmt('error.archivePurge', { msg: result.msg }))
      }

      return h('div', { className: 'cf-board' },
        h('div', { className: 'cf-head' },
          h('div', { className: 'cf-head-row' },
            h('h1', { className: 'cf-title' }, fmt('archive.title')),
            h('span', { className: 'cf-count' }, fmt('archive.subtitle', { n: rows.length })))),
        rows.length === 0
          ? h('div', { className: 'cf-empty' },
            h('p', { className: 'cf-empty-title' }, fmt('archive.empty.title')),
            h('p', { className: 'cf-empty-tip' }, fmt('archive.empty.tip')))
          : h('div', { className: 'cf-scroll' },
            h('div', { className: 'cf-grid' }, rows.map(item => h('article', {
              key: item.sessionId,
              className: 'cf-card cf-card-trash',
              tabIndex: 0,
              onClick: () => setDetail(item),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setDetail(item)
                }
              },
              onContextMenu: (event) => {
                event.preventDefault()
                event.stopPropagation()
                const width = 208
                const height = 100
                const x = Math.min(event.clientX, window.innerWidth - width - 8)
                const y = Math.min(event.clientY, window.innerHeight - height - 8)
                setMenu({ item, x: Math.max(8, x), y: Math.max(8, y) })
              },
            },
            h('div', { className: 'cf-card-head' },
              h('span', { className: 'cf-chip' }, fmt('archive.chip')),
              h('span', { className: 'cf-card-time' }, item.sessionId.slice(0, 8))),
            h('h2', { className: 'cf-card-title' }, item.title === '' ? fmt('archive.untitled') : item.title),
            h('p', { className: 'cf-card-preview' }, fmt('archive.meta', { id: item.sessionId.slice(0, 8) })))))),

        menu === null ? null : h('div', {
          className: 'cf-menu',
          role: 'menu',
          style: { position: 'fixed', left: `${menu.x}px`, top: `${menu.y}px`, width: '208px' },
        },
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'cf-menu-item',
          onClick: () => { void restore(menu.item) },
        }, h('span', { className: 'cf-menu-icon' }, h(ImportGlyph)), h('span', { className: 'cf-menu-label' }, fmt('archive.menu.restore'))),
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'cf-menu-item is-danger',
          onClick: () => { startPurge(menu.item) },
        }, h('span', { className: 'cf-menu-icon' }, h(TrashGlyph)), h('span', { className: 'cf-menu-label' }, fmt('archive.menu.purge')))),

        detail === null ? null : h(Modal, {
          title: fmt('archive.detail.title'),
          onClose: () => setDetail(null),
          footer: h(React.Fragment, null,
            h('button', {
              type: 'button', className: 'cf-btn', onClick: () => { void restore(detail) },
            }, fmt('archive.detail.restore')),
            h('button', {
              type: 'button', className: 'cf-btn is-danger', onClick: () => startPurge(detail),
            }, fmt('archive.detail.purge'))),
        },
        h('h3', { className: 'cf-detail-title' }, detail.title === '' ? fmt('archive.untitled') : detail.title),
        h('p', { className: 'cf-hint' }, fmt('archive.meta', { id: detail.sessionId.slice(0, 8) }))),

        purge === null ? null : h(Modal, {
          title: fmt('archive.purge.title'),
          onClose: () => { setPurge(null); setConfirmText('') },
          footer: h(React.Fragment, null,
            h('button', {
              type: 'button', className: 'cf-btn', onClick: () => { setPurge(null); setConfirmText('') },
            }, fmt('action.cancel')),
            h('button', {
              type: 'button',
              className: 'cf-btn is-danger',
              disabled: confirmText.trim() !== expectText,
              onClick: confirmPurge,
            }, fmt('archive.detail.purge'))),
        },
        h('p', { className: 'cf-hint' }, fmt('archive.purge.tip')),
        h('p', { className: 'cf-hint cf-hint-strong' }, expectText),
        h(Field, {
          label: fmt('archive.purge.label'),
          value: confirmText,
          autoFocus: true,
          onChange: (next) => {
            setConfirmText(next)
            setNotice('')
          },
          onEnter: confirmPurge,
        }),
        h(ErrorLine, { text: notice })),

        notice === '' ? null : h('div', { className: 'cf-toast' }, notice))
    }

    /* ------------------------------------------------------------------- style */

    /* One source of truth: the page and the exported document share these. */
    const MARKDOWN_CSS = `.cf-md{display:flex;flex-direction:column;gap:24px;font-size:15px;line-height:26px;color:var(--dsw-alias-label-primary,#111);word-break:break-word}
.cf-md-section{display:flex;flex-direction:column;gap:16px;min-width:0}
.cf-md-section>*{margin:0;max-width:100%}
.cf-md-section.is-user{align-items:flex-end}
.cf-md-bubble{display:flex;flex-direction:column;gap:12px;max-width:min(calc(var(--dsh-chat-content-width,748px) * 0.702),82%);padding:10px 16px;border-radius:var(--dsw-radius-xl,16px);background:var(--dsw-specific-bubble,rgba(55,120,189,.10))}
.cf-md-bubble>*{margin:0;max-width:100%}
.cf-md-bubble .cf-md-para{font-size:15px;line-height:24px}
.cf-md-para{margin:0}
.cf-md-heading{font-weight:600;line-height:1.45}
h3.cf-md-heading{font-size:19px}
h4.cf-md-heading{font-size:17px}
h5.cf-md-heading,h6.cf-md-heading{font-size:16px}
.cf-md-list{margin:0;padding-left:24px}
.cf-md-list li{margin:6px 0}
.cf-md-list li:first-child{margin-top:0}
.cf-md-list li:last-child{margin-bottom:0}
.cf-md-task{list-style:none;display:flex;align-items:flex-start;gap:8px;margin-left:-22px}
.cf-md-check{flex:0 0 auto;width:16px;height:16px;margin-top:4px;border-radius:4px;border:1.4px solid var(--dsw-alias-border-l2,rgba(0,0,0,.3));display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;color:transparent}
.cf-md-check.is-done{background:var(--dsw-alias-brand-primary,#3778bd);border-color:var(--dsw-alias-brand-primary,#3778bd);color:#fff}
.cf-md-table{width:100%;border-collapse:collapse;font-size:13.5px;line-height:21px}
.cf-md-table th,.cf-md-table td{border:0;border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.12));padding:9px 12px;text-align:left;vertical-align:top}
.cf-md-table th{border-bottom-color:var(--dsw-alias-border-l2,rgba(0,0,0,.22));font-weight:600}
.cf-md-table th:first-child,.cf-md-table td:first-child{padding-left:0}
.cf-md-table th:last-child,.cf-md-table td:last-child{padding-right:0}
.cf-md-quote{border-left:2px solid var(--dsw-alias-label-caption,var(--dsw-alias-border-l2,rgba(0,0,0,.2)));padding-left:14px;color:var(--dsw-alias-label-secondary,#5c5c5c)}
.cf-md-role{display:none}
.cf-md-codeblock{border-radius:8px;background:var(--dsw-alias-bg-skeleton,#f5f6f7);overflow:hidden}
.cf-md-lang{display:block;padding:6px 14px;font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-tertiary,#8a8a8a);border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08))}
.cf-md-pre{margin:0;padding:14px 16px;border-radius:0;background:transparent;overflow:auto}
.cf-md-code{font-family:var(--dsw-font-mono,Consolas,"Courier New",monospace);font-size:13px;line-height:1.65;white-space:pre}
.cf-md-code-inline{font-family:var(--dsw-font-mono,Consolas,"Courier New",monospace);font-size:0.92em;padding:1px 5px;border-radius:4px;background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06))}
.cf-md-hr{border:0;border-top:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.1))}
.cf-md-link{color:var(--dsw-alias-brand-primary,#3778bd);text-decoration:none}
.cf-md-link:hover{text-decoration:underline}`

    const CSS = `
.cf-board{--cf-ease:cubic-bezier(.32,.72,0,1);--cf-ease-out:cubic-bezier(.25,.46,.45,.94);height:100%;min-height:0;display:flex;flex-direction:column;overflow:hidden;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#111)}
.cf-stage{position:relative;flex:1 1 auto;min-height:0;overflow:hidden}
.cf-pane{position:absolute;inset:0;display:flex;flex-direction:column;min-height:0;background:var(--dsw-alias-bg-base,#fff)}
.cf-pane-list{opacity:1;visibility:visible;transition:opacity 280ms var(--cf-ease),visibility 0s linear 0s}
.cf-pane-detail{background:transparent;opacity:0;visibility:hidden;pointer-events:none;border-radius:14px;transform-origin:top left;will-change:transform,opacity}
.cf-detail-sheet{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,#fff);border-radius:inherit;overflow:hidden}
.cf-stage[data-view='detail'] .cf-pane-list{opacity:.5;visibility:hidden;pointer-events:none;transition:opacity 280ms var(--cf-ease),visibility 0s linear 480ms}
.cf-head{flex:0 0 auto;display:flex;flex-direction:column;gap:12px;padding:24px 24px 12px;width:100%;max-width:960px;margin:0 auto;box-sizing:border-box}
.cf-head-row{display:flex;align-items:baseline;gap:10px}
.cf-import{margin-left:auto;align-self:center;display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 10px;border-radius:8px;border:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.12));background:transparent;color:var(--dsw-alias-label-secondary,#6b6b6b);font:inherit;font-size:12px;line-height:1;cursor:pointer;transition:background .16s var(--cf-ease-out),color .16s var(--cf-ease-out),border-color .16s var(--cf-ease-out)}
.cf-import span{white-space:nowrap}
@media (hover:hover){.cf-import:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.04));color:var(--dsw-alias-label-primary,#111);border-color:var(--dsw-alias-border-l2,rgba(0,0,0,.2))}}
.cf-import:active{transform:scale(.97)}
.cf-title{margin:0;font-size:17px;font-weight:600;line-height:1.35;letter-spacing:.1px}
.cf-count{font-size:12px;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.cf-search{width:100%;box-sizing:border-box;appearance:none;font:inherit;font-size:13px;line-height:1.4;padding:7px 10px;border-radius:8px;color:var(--dsw-alias-label-primary,#111);background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.1))}
.cf-search::placeholder{color:var(--dsw-alias-label-secondary,#8a8a8a)}
.cf-search:focus,.cf-search:focus-visible{outline:0 !important;outline-offset:0;border-color:var(--dsw-alias-state-business-primary,#3778bd);box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary,#3778bd)}
.cf-scroll{flex:1 1 auto;min-height:0;overflow:auto;padding:4px 24px 40px;width:100%;max-width:960px;margin:0 auto;box-sizing:border-box}
.cf-grid{position:relative;display:grid;grid-template-columns:repeat(auto-fill,minmax(228px,1fr));gap:12px}
.cf-card{display:flex;flex-direction:column;gap:8px;padding:12px 13px;border-radius:10px;background:var(--dsw-alias-bg-layer-1,#fff);border:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.1));cursor:pointer;touch-action:pan-y;transition:border-color .2s var(--cf-ease-out),box-shadow .2s var(--cf-ease-out),transform .18s var(--cf-ease-out);animation:cf-rise 460ms var(--cf-ease) backwards;animation-delay:calc(var(--cf-i,0) * 24ms)}
@keyframes cf-rise{from{opacity:0;transform:translate3d(0,10px,0) scale(.985)}to{opacity:1;transform:none}}
.cf-card:hover{border-color:var(--dsw-alias-border-l2,rgba(0,0,0,.2));box-shadow:0 2px 8px rgba(0,0,0,.06)}
.cf-card:active{transform:scale(.982)}
.cf-card:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3778bd));outline-offset:1px}
.cf-card.is-dragging{animation:none;box-shadow:0 18px 40px rgba(0,0,0,.22);border-color:var(--dsw-alias-border-l2,rgba(0,0,0,.2))}
.cf-card.is-entered{animation:none}
.cf-card-placeholder{border-radius:10px;border:0.5px dashed var(--dsw-alias-border-l1,rgba(0,0,0,.14));background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.03));box-sizing:border-box}
.cf-ghost{position:fixed;z-index:80;pointer-events:none;margin:0;will-change:transform}
.cf-ghost .cf-card{height:100%;box-sizing:border-box;box-shadow:0 18px 40px rgba(0,0,0,.24);cursor:grabbing;animation:none}
.cf-grid[data-dragging='true'] .cf-card{user-select:none}
.cf-card.is-pinned{border-color:var(--dsw-alias-brand-primary,#3778bd)}
.cf-card-head{display:flex;align-items:center;gap:5px}
.cf-card-title{flex:1 1 auto;min-width:0;font-size:13px;font-weight:600;line-height:1.45;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.cf-card-badge{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:16px;height:16px;color:var(--dsw-alias-brand-primary,#3778bd)}
.cf-card.is-locked .cf-card-badge{color:var(--dsw-alias-state-warn-primary,#b7791f)}
.cf-card-preview{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary,#6b6b6b);overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;word-break:break-word;min-height:3.6em}
.cf-card-preview.is-locked{display:flex;align-items:center;justify-content:center;text-align:center;color:var(--dsw-alias-label-secondary,#7a7a7a);letter-spacing:.2px}
.cf-card-foot{display:flex;align-items:center;gap:8px;margin-top:auto}
.cf-chip{font-size:10.5px;line-height:1.6;padding:1px 6px;border-radius:999px;color:var(--dsw-alias-label-secondary,#6b6b6b);background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06))}
.cf-card-time{margin-left:auto;font-size:10.5px;color:var(--dsw-alias-label-secondary,#8a8a8a);white-space:nowrap}
.cf-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:64px 16px;text-align:center;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.cf-empty-glyph{display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:12px;color:var(--dsw-alias-brand-primary,#3778bd);background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.1))}
.cf-empty-title{margin:4px 0 0;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary,#111)}
.cf-empty-tip{margin:0;font-size:12px;line-height:1.7;max-width:420px}
.cf-menu{display:flex;flex-direction:column;gap:2px;padding:4px;border:0;border-radius:var(--dsw-radius-lg,16px);background:var(--dsw-specific-menu,rgba(252,253,254,.7));-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));box-shadow:var(--dsw-elevation-prominent,0 0 0 .5px rgba(0,0,0,.16),0 3px 8px rgba(0,0,0,.04),0 0 20px rgba(0,0,0,.05));z-index:2147483000;transform-origin:top left;animation:cf-pop 200ms var(--cf-ease) backwards}
@keyframes cf-pop{from{opacity:0;transform:scale(.96) translate3d(0,-3px,0)}to{opacity:1;transform:none}}
.cf-menu-item{display:flex;align-items:center;gap:8px;width:100%;min-height:40px;padding:8px 10px;border:0;border-radius:var(--dsw-radius-md,12px);background:transparent;color:var(--dsw-alias-label-primary,#111);font:inherit;font-size:14px;line-height:22px;text-align:left;cursor:pointer;white-space:nowrap;transition:background-color 100ms ease}
@media (hover:hover){.cf-menu-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06))}}
.cf-menu-item.is-danger{color:var(--dsw-alias-state-error-primary,#c0392b)}
@media (hover:hover){.cf-menu-item.is-danger:hover{background:var(--dsw-alias-interactive-bg-hover-danger,rgba(236,19,19,.05))}}
.cf-menu-icon{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;color:var(--dsw-alias-menu-icon,var(--dsw-alias-label-secondary,#6b6b6b))}
.cf-menu-icon svg{width:16px;height:16px}
.cf-menu-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
.cf-ctx{display:flex;flex-direction:column;gap:2px;padding:4px;border:0;border-radius:var(--dsw-radius-lg,16px);background:var(--dsw-specific-menu,rgba(252,253,254,.7));-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));box-shadow:var(--dsw-elevation-prominent,0 0 0 .5px rgba(0,0,0,.16),0 3px 8px rgba(0,0,0,.04),0 0 20px rgba(0,0,0,.05));z-index:2147483000;pointer-events:auto;transform-origin:top left;animation:cf-pop 200ms var(--cf-ease) backwards}
.cf-scrim{position:fixed;inset:0;z-index:2147483001;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.28);pointer-events:auto;animation:cf-fade 200ms var(--cf-ease) backwards}
/* The startup gate hides a restored transcript, so its veil is solid. */
.cf-scrim.is-opaque{background:var(--dsw-alias-bg-base,#fff)}
/* Covers the frame while a locked Session is being left for a fresh one. */
.cf-cover{position:fixed;inset:0;z-index:2147483100;background:var(--dsw-alias-bg-base,#fff);animation:cf-fade 80ms var(--cf-ease) backwards}
@keyframes cf-fade{from{opacity:0}to{opacity:1}}
.cf-dialog{width:min(460px,100%);max-height:min(82vh,720px);display:flex;flex-direction:column;border:0;border-radius:var(--dsw-radius-panel,28px);background:var(--dsw-alias-bg-base,#fff);box-shadow:var(--dsw-elevation-prominent,0 0 0 .5px rgba(0,0,0,.16),0 3px 8px rgba(0,0,0,.04),0 0 20px rgba(0,0,0,.05));overflow:hidden;animation:cf-sheet 300ms var(--cf-ease) backwards}
@keyframes cf-sheet{from{opacity:0;transform:translate3d(0,18px,0) scale(.985)}to{opacity:1;transform:none}}
.cf-dialog-head{flex:0 0 auto;display:flex;align-items:center;gap:12px;padding:24px 24px 0}
.cf-dialog-title{margin:0;flex:1 1 auto;font-size:19px;line-height:26px;font-weight:500;color:var(--dsw-alias-label-primary,#111)}
.cf-dialog-body{flex:1 1 auto;min-height:0;overflow:auto;padding:16px 24px 0;display:flex;flex-direction:column;gap:12px}
.cf-dialog-foot{flex:0 0 auto;display:flex;justify-content:flex-end;gap:8px;padding:20px 24px 24px}
.cf-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-secondary,#6b6b6b);cursor:pointer;transition:background-color 120ms ease,color 120ms ease}
@media (hover:hover){.cf-icon-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#111)}}
.cf-btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;height:36px;padding:0 16px;border:0.5px solid var(--dsw-alias-border-l4,rgba(0,0,0,.16));border-radius:var(--dsw-radius-md,12px);background:transparent;color:var(--dsw-alias-label-primary,#111);font:inherit;font-size:14px;line-height:22px;cursor:pointer;transition:background-color 120ms ease,border-color 120ms ease,opacity 120ms ease}
@media (hover:hover){.cf-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06))}}
.cf-btn.is-primary{border-color:transparent;background:var(--dsw-alias-button-primary-fill,#111);color:var(--dsw-alias-label-primary-foreground,#fff);font-weight:500}
@media (hover:hover){.cf-btn.is-primary:hover{opacity:.9}}
.cf-btn.is-danger{border-color:transparent;background:var(--dsw-alias-state-error-primary,#c0392b);color:var(--dsw-alias-label-primary-foreground,#fff)}
@media (hover:hover){.cf-btn.is-danger:hover{opacity:.9}}
.cf-btn:disabled{opacity:.45;cursor:default}
.cf-field{display:flex;flex-direction:column;gap:6px}
.cf-field-label{font-size:13px;line-height:18px;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.cf-input{appearance:none;width:100%;box-sizing:border-box;height:38px;padding:0 12px;border:0.5px solid var(--dsw-alias-border-l4,rgba(0,0,0,.16));border-radius:var(--dsw-radius-md,12px);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#111);font:inherit;font-size:14px;line-height:22px;transition:border-color 120ms ease,box-shadow 120ms ease}
.cf-input:focus,.cf-input:focus-visible{outline:0 !important;outline-offset:0;border-color:var(--dsw-alias-state-business-primary,#3778bd);box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary,#3778bd)}
.cf-input::placeholder{color:var(--dsw-alias-label-caption,#8a8a8a)}
.cf-hint{margin:0;font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.cf-detail-head{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:18px 16px 12px;width:100%;max-width:748px;margin:0 auto;box-sizing:border-box;border-bottom:0.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08))}
.cf-back{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;flex:0 0 auto;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#6b6b6b);cursor:pointer;transition:background .18s var(--cf-ease-out),color .18s var(--cf-ease-out),transform .12s var(--cf-ease-out)}
.cf-back:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#111)}
.cf-back:active{transform:scale(.94)}
.cf-back:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3778bd));outline-offset:1px}
.cf-detail-title{flex:1 1 auto;min-width:0;margin:0;font-size:15px;font-weight:600;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cf-detail-tools{display:flex;align-items:center;gap:4px;flex:0 0 auto}
.cf-detail-body{flex:1 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:16px 24px 40px;width:100%;max-width:748px;margin:0 auto;box-sizing:border-box}
.cf-detail-body.is-reveal{animation:cf-fade-in 320ms var(--cf-ease) backwards}
.cf-detail-gate{display:flex;align-items:center;justify-content:center;padding:24px}
.cf-gate{width:min(360px,100%)}
.cf-gate-card{display:flex;flex-direction:column;gap:10px;padding:22px 22px 18px;border-radius:var(--dsw-radius-lg,16px);background:var(--dsw-alias-bg-base,#fff);box-shadow:var(--dsw-elevation-panel,0 0 0 .5px rgba(0,0,0,.16),0 3px 8px rgba(0,0,0,.03),0 0 16px rgba(0,0,0,.02));animation:cf-fade-in 260ms var(--cf-ease) 240ms backwards}
@keyframes cf-fade-in{from{opacity:0}to{opacity:1}}
.cf-gate-icon{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;color:var(--dsw-alias-state-warn-primary,#b7791f);background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06))}
.cf-gate-title{margin:0;font-size:14px;font-weight:600;line-height:1.4}
.cf-gate-tip{margin:0;font-size:12px;line-height:1.7;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.cf-gate-actions{display:flex;justify-content:flex-end;margin-top:2px}
${MARKDOWN_CSS}
.cf-meta{margin:0;font-size:11.5px;color:var(--dsw-alias-label-secondary,#6b6b6b)}
.cf-plain{margin:0;padding:12px;border-radius:10px;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.08));font-family:inherit;font-size:12.5px;line-height:1.75;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-primary,#111)}
.cf-error{margin:0;font-size:12px;line-height:1.6;color:var(--dsw-alias-state-error-primary,#c0392b)}
.cf-delete-title{margin:0;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary,#111);word-break:break-word}
.cf-btn:focus-visible,.cf-icon-btn:focus-visible,.cf-menu-item:focus-visible,.cf-import:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3778bd));outline-offset:2px}
.cf-session-menu-item{display:flex;align-items:center;gap:8px;width:100%;min-height:32px;padding:6px 8px;border:0;border-radius:var(--dsw-radius-md,12px);background:transparent;color:var(--dsw-alias-label-primary,#111);font:inherit;font-size:14px;line-height:22px;text-align:left;cursor:pointer}
@media (hover:hover){.cf-session-menu-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06))}}
.cf-session-menu-icon{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;color:var(--dsw-alias-menu-icon,var(--dsw-alias-label-secondary,#6b6b6b))}
.cf-session-menu-icon svg{width:16px;height:16px}
.cf-lock-badge{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:0 0 auto;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
.cf-lock-badge svg{width:13px;height:13px}
.cf-lock-badge[data-unlocked='true']{opacity:.55}
.cf-hint-strong{margin:0;padding:8px 10px;border-radius:var(--dsw-radius-md,12px);background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary,#111);overflow-wrap:anywhere}
.cf-card-trash{cursor:pointer}
.cf-toast{position:fixed;left:50%;bottom:96px;transform:translate(-50%,0);z-index:2147483002;padding:8px 16px;border-radius:999px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary,#111);background:var(--dsw-specific-menu,rgba(252,253,254,.94));-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));backdrop-filter:var(--dsw-menu-backdrop-filter,blur(40px) saturate(150%));box-shadow:var(--dsw-elevation-prominent,0 0 0 .5px rgba(0,0,0,.16),0 3px 8px rgba(0,0,0,.04),0 0 20px rgba(0,0,0,.05));pointer-events:none;animation:cf-toast 320ms var(--cf-ease) backwards}
@keyframes cf-toast{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}
.cf-act-wrap{position:relative;display:inline-flex;align-items:center}
.cf-act{display:inline-flex;align-items:center;justify-content:center;width:calc(28px + var(--dsh-content-font-delta,0px));height:calc(28px + var(--dsh-content-font-delta,0px));padding:6px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-tertiary,#8a8a8a);cursor:pointer}
.cf-act svg{width:calc(17px + var(--dsh-content-font-delta,0px));height:calc(17px + var(--dsh-content-font-delta,0px))}
@media (hover:hover){.cf-act:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));color:var(--dsw-alias-label-secondary,#6b6b6b)}}
.cf-act:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3778bd));outline-offset:1px}
.cf-act.is-on{color:#e2a92c}
.cf-act.is-on svg{animation:cf-star-pop 360ms var(--cf-ease)}
@keyframes cf-star-pop{0%{transform:scale(.7)}55%{transform:scale(1.16)}100%{transform:scale(1)}}
.cf-act-flash{position:absolute;left:50%;bottom:100%;margin-bottom:4px;transform:translateX(-50%);padding:1px 6px;border-radius:999px;font-size:11px;line-height:1.5;white-space:nowrap;color:var(--dsw-alias-label-secondary,#6b6b6b);background:var(--dsw-specific-menu,rgba(252,253,254,.94));border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.1));animation:cf-pop 220ms var(--cf-ease) backwards}
@media (prefers-reduced-motion: reduce){
.cf-card,.cf-menu,.cf-ctx,.cf-dialog,.cf-scrim,.cf-toast,.cf-detail-head,.cf-detail-body,.cf-act.is-on svg,.cf-act-flash{animation:none}
.cf-pane,.cf-card,.cf-back{transition:none}
}
`

    /* -------------------------------------------------------------------- apply */

    function apply(ctx) {
      ctx.effect(() => {
        const tag = document.createElement('style')
        tag.setAttribute('data-dsh-chat-favorites', '1')
        tag.textContent = CSS
        document.head.append(tag)
        return () => {
          tag.remove()
        }
      }, 'dsh-chat-favorites: styles')

      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-chat-favorites: dictionaries')
      tr = ctx.locale.bind(NS)

      /* The layout owns "start a Session"; reaching it directly is why leaving a
         locked Session no longer depends on finding a button in the DOM. */
      try {
        const direct = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : undefined
        const viaCtx = typeof ctx.uiWorkspace === 'object' && ctx.uiWorkspace !== null ? ctx.uiWorkspace : undefined
        navigationApi = direct !== undefined && direct !== null ? direct : (viaCtx === undefined ? null : viaCtx)
      } catch (error) {
        navigationApi = null
      }
      if (navigationApi === null && typeof ctx.inject === 'function') {
        try {
          ctx.inject(['uiWorkspace'], (inner) => {
            const api = inner && typeof inner.get === 'function' ? inner.get('uiWorkspace') : undefined
            const value = api !== undefined && api !== null ? api : (inner ? inner.uiWorkspace : undefined)
            if (value !== undefined && value !== null) navigationApi = value
          })
        } catch (error) {
          navigationApi = null
        }
      }

      /* The recycle bin archives through the Workspace controller when the
         page exposes it; without it the bin still records what was removed. */
      try {
        const viaGet = typeof ctx.get === 'function' ? ctx.get('workspaces') : undefined
        const viaCtx = typeof ctx.workspaces === 'object' && ctx.workspaces !== null ? ctx.workspaces : undefined
        workspaceApi = viaGet !== undefined && viaGet !== null ? viaGet : (viaCtx === undefined ? null : viaCtx)
      } catch (error) {
        workspaceApi = null
      }
      /* The plugin does not hard-depend on the controller: when the service
         becomes reachable it is picked up here. */
      if (workspaceApi === null && typeof ctx.inject === 'function') {
        try {
          ctx.inject(['workspaces'], (inner) => {
            const api = inner && typeof inner.get === 'function' ? inner.get('workspaces') : undefined
            const direct = inner && inner.workspaces !== undefined ? inner.workspaces : undefined
            const next = api !== undefined && api !== null ? api : direct
            if (next !== undefined && next !== null) workspaceApi = next
          })
        } catch (error) {
          workspaceApi = null
        }
      }

      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_KEY }, FavoritesPanel))

      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_KEY,
        order: 20,
        label: () => fmt('panel.title'),
      }, PanelIcon))

      ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
        name: 'conversation.chat.assistant-actions',
        id: 'chat-favorites-star',
        order: 5,
      }, AssistantFavorite))

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'chat-favorites-selection',
        order: 60,
      }, SelectionCollector))

      ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
        name: 'sidebar.workspaces.session.menu.item',
        id: 'chat-favorites-session-lock',
        order: 40,
      }, SessionLockMenu))

      ctx.slots.inject('sidebar.session.row.leading', () => ctx.slots.register({
        name: 'sidebar.session.row.leading',
        id: 'chat-favorites-session-lock-mark',
        order: 5,
      }, SessionLockBadge))

      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: ARCHIVE_PANEL_KEY }, ArchivePanel))

      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: ARCHIVE_PANEL_KEY,
        order: 21,
        label: () => fmt('archive.title'),
      }, ArchiveIcon))

      ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
        name: 'conversation.session.header.actions',
        id: 'chat-favorites-session-probe',
        order: 1,
      }, SessionLockProbe))

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'chat-favorites-session-gate',
        order: 61,
      }, SessionLockGate))
    }

    return {
      inject: ['slots', 'locale'],
      apply,
    }
  },
})
