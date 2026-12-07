import assert from 'node:assert/strict';
import { test } from 'node:test';

async function saveNote(api, attempt) {
  let outcome;
  try {
    outcome = await api.write(attempt);
  } catch (error) {
    if (error.code !== 'TIMEOUT') throw error;
    return { status: 'unknown', attempt };
  }
  return interpretOutcome(api, attempt, outcome);
}

async function checkNoteSave(api, { attempt }) {
  let outcome;
  try {
    outcome = await api.check(attempt.key);
  } catch (error) {
    if (error.code !== 'UNAVAILABLE') throw error;
    return { status: 'unknown', attempt };
  }
  return interpretOutcome(api, attempt, outcome);
}

async function interpretOutcome(api, attempt, outcome) {
  switch (outcome.status) {
    case 'saved':
      return refreshNote(api, { ...outcome, noteId: attempt.noteId });
    case 'conflict':
      return { status: 'conflict', current: outcome.current, draft: attempt.body };
    case 'safe-to-retry':
    case 'unknown':
      return { status: outcome.status, attempt };
    default:
      throw new Error('Unexpected note write outcome');
  }
}

async function refreshNote(api, saved) {
  try {
    await api.read(saved.noteId);
    return { ...saved, refreshPending: false };
  } catch (error) {
    if (error.code !== 'UNAVAILABLE') throw error;
    return { ...saved, refreshPending: true };
  }
}

const draft = Object.freeze({ key: 'save-1', noteId: 'note-1', version: 1, body: 'My draft' });
const unavailable = () => Object.assign(new Error('Read unavailable'), { code: 'UNAVAILABLE' });
const timeout = () => Object.assign(new Error('Write timed out'), { code: 'TIMEOUT' });

test('confirmed save survives read failure and refresh only retries the read', async () => {
  const commits = new Map();
  let writeCalls = 0;
  let checkCalls = 0;
  let readCalls = 0;
  const api = {
    async write({ key }) {
      writeCalls++;
      commits.set(key, { status: 'saved', version: 2 });
      throw timeout();
    },
    async check(key) {
      if (++checkCalls === 1) throw unavailable();
      return commits.get(key);
    },
    async read(noteId) {
      assert.equal(noteId, draft.noteId);
      if (++readCalls === 1) throw unavailable();
    }
  };

  const pending = await saveNote(api, draft);
  assert.deepEqual(pending, { status: 'unknown', attempt: draft });
  assert.deepEqual(await checkNoteSave(api, pending), pending);
  const saved = await checkNoteSave(api, pending);
  assert.deepEqual(saved, { status: 'saved', noteId: draft.noteId, version: 2, refreshPending: true });
  assert.deepEqual(await refreshNote(api, saved), { ...saved, refreshPending: false });
  assert.equal(writeCalls, 1);
});

test('lookup must establish safe retry before the same attempt can be sent again', async () => {
  const writes = [];
  let confirmedSafe = false;
  const api = {
    async write(attempt) {
      writes.push(attempt);
      if (writes.length === 1) throw timeout();
      return { status: 'saved', version: 2 };
    },
    async check(key) {
      assert.equal(key, draft.key);
      return { status: confirmedSafe ? 'safe-to-retry' : 'unknown' };
    },
    async read() {}
  };

  const pending = await saveNote(api, draft);
  assert.deepEqual(await checkNoteSave(api, pending), pending);
  assert.deepEqual(writes, [draft]);
  confirmedSafe = true;
  const retryable = await checkNoteSave(api, pending);
  assert.equal(retryable.status, 'safe-to-retry');
  assert.deepEqual(writes, [draft]);
  assert.equal((await saveNote(api, retryable.attempt)).status, 'saved');
  assert.deepEqual(writes, [draft, draft]);
});

test('version conflict retains both the current value and the user draft', async () => {
  const current = { version: 2, body: 'Another editor' };
  const api = {
    async write() {
      return { status: 'conflict', current };
    }
  };

  assert.deepEqual(await saveNote(api, draft), { status: 'conflict', current, draft: draft.body });
});
