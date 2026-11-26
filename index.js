/**
 * Host half of the conversation-favorites bundle.
 *
 * The feature is rendered entirely by the browser half (`client.js`): the
 * sidebar entry, the board, the per-Turn star and the selection collector all
 * read the Session view the page already holds, and the board persists in the
 * page's own storage. This row exists so Plugin Manager can list, describe and
 * toggle the bundle like any other plugin.
 */
export function apply() {}
